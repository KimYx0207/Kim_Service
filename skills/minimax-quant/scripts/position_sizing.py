#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""仓位测算：给定本金、风险预算、各项上限、止损价，算每个标的最多能买几手，并指出绑定约束。

纯算术，不联网、不读行情。费用与 A 股约束口径见 references/sizing-and-backtest.md。

关键点：佣金最低 5 元是**按订单**计，不是按手计。
所以 N 手的净亏 = (买入价−止损价)×100×N + 按 N 手总成交额算的买入费用 + 按 N 手总成交额算的卖出费用。
不能先算 1 手再乘 N（那会把最低佣金重复计 N 次，导致手数被低估）。

用法：
    python position_sizing.py --input sizing.json
    python position_sizing.py --json '{"capital":100000,...}'
    python position_sizing.py --self-test      # 用标准样例验证已知结论

输入 JSON：
{
  "capital": 100000,
  "risk_per_trade": 300,
  "limits": {"single": 0.10, "industry": 0.20, "total": 0.30},
  "fees": {"commission_rate": 0.00025, "commission_min": 5,
           "stamp_tax_sell": 0.0005, "transfer_fee": 0.00001},
  "lot_size": 100,
  "positions": [
    {"name": "贵州茅台", "code": "600519", "price": 1513.0, "stop": 1450.0,
     "industry": "白酒", "shares": 0}
  ]
}
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

DEFAULT_FEES = {
    "commission_rate": 0.00025,   # 佣金万 2.5，双向
    "commission_min": 5.0,        # 单笔最低 5 元（按订单计）
    "stamp_tax_sell": 0.0005,     # 印花税卖出单边 0.05%
    "transfer_fee": 0.00001,      # 过户费双向 0.001%
}
DEFAULT_LOT = 100
UNLIMITED = 10 ** 9


def buy_fees(amount: float, f: dict) -> float:
    """买入费用：佣金（含最低 5 元）+ 过户费。"""
    return max(f["commission_min"], amount * f["commission_rate"]) + amount * f["transfer_fee"]


def sell_fees(amount: float, f: dict) -> float:
    """卖出费用：佣金（含最低 5 元）+ 印花税（单边）+ 过户费。"""
    return (max(f["commission_min"], amount * f["commission_rate"])
            + amount * f["stamp_tax_sell"] + amount * f["transfer_fee"])


def loss_at(n: int, price: float, stop: float, lot: int, f: dict) -> float:
    """持有 n 手、到止损价平仓的净亏（含双向费用）。"""
    if n <= 0:
        return 0.0
    gross = (price - stop) * lot * n
    return gross + buy_fees(price * lot * n, f) + sell_fees(stop * lot * n, f)


def floor_lots(budget: float, per_lot_cost: float) -> int:
    """budget 里最多塞得下几手（per_lot_cost <= 0 表示该约束不设限）。"""
    if per_lot_cost <= 0:
        return UNLIMITED
    if budget <= 0:
        return 0
    return int(budget // per_lot_cost)


def analyze(cfg: dict) -> dict:
    fees = dict(DEFAULT_FEES)
    fees.update(cfg.get("fees") or {})
    lot = int(cfg.get("lot_size") or DEFAULT_LOT)
    capital = float(cfg["capital"])
    risk = float(cfg.get("risk_per_trade", 0))
    limits = dict(cfg.get("limits") or {})
    single_cap = float(limits.get("single", 1.0))
    industry_cap = float(limits.get("industry", 1.0))
    total_cap = float(limits.get("total", 1.0))

    positions = cfg.get("positions") or []

    # 行业已占用市值（用于行业上限约束）
    industry_used: dict[str, float] = {}
    for p in positions:
        shares = float(p.get("shares") or 0)
        if shares > 0:
            key = p.get("industry") or ""
            industry_used[key] = industry_used.get(key, 0.0) + shares * float(p["price"])

    prepared = []
    for p in positions:
        name = p.get("name") or p.get("code") or "?"
        price = float(p["price"])
        stop = float(p["stop"])
        industry = p.get("industry") or ""
        one_lot_cost = price * lot
        affordable = floor_lots(capital, one_lot_cost)   # 总本金能买几手
        loss_1 = loss_at(1, price, stop, lot, fees)

        constraints = []  # (名称, 允许手数, 说明)

        # 1) 单笔风险预算：按「n 手总费用」判定，不能线性外推
        if risk > 0:
            n = 0
            while n < affordable and loss_at(n + 1, price, stop, lot, fees) <= risk:
                n += 1
            constraints.append((
                "单笔风险预算", n,
                f"1 手止损净亏 {loss_1:,.2f} 元，预算 {risk:,.2f} 元（按整笔费用算）",
            ))
        else:
            constraints.append(("单笔风险预算", UNLIMITED, "未设风险预算"))

        # 2) 总本金
        constraints.append((
            "总本金", affordable,
            f"1 手 {one_lot_cost:,.2f} 元，本金 {capital:,.2f} 元",
        ))

        # 3) 单股上限
        single_amt = capital * single_cap
        constraints.append((
            "单股上限", floor_lots(single_amt, one_lot_cost),
            f"上限 {single_amt:,.2f} 元（{single_cap:.0%}），1 手占 "
            f"{(one_lot_cost / single_amt * 100 if single_amt else 0):,.0f}%",
        ))

        # 4) 行业上限
        used = industry_used.get(industry, 0.0)
        remain_ind = capital * industry_cap - used
        constraints.append((
            "行业上限", floor_lots(remain_ind, one_lot_cost),
            f"上限 {capital * industry_cap:,.2f} 元（{industry_cap:.0%}），"
            f"{industry or '未分类'}已占用 {used:,.2f} 元，剩余 {remain_ind:,.2f} 元",
        ))

        prepared.append({
            "name": name, "code": p.get("code", ""), "industry": industry,
            "price": price, "stop": stop, "one_lot_cost": one_lot_cost,
            "loss_1": loss_1, "constraints": constraints,
        })

    # 5) 总仓上限：按输入顺序分配剩余额度（输入顺序即优先级）
    remain_total = capital * total_cap
    for item in prepared:
        allowed = floor_lots(remain_total, item["one_lot_cost"])
        item["constraints"].append((
            "总仓上限", allowed,
            f"组合总仓上限 {capital * total_cap:,.2f} 元（{total_cap:.0%}），本标的可用额度 "
            f"{remain_total:,.2f} 元",
        ))
        item["total_cap_allowed"] = allowed

    results = []
    raw_loss_total = 0.0
    for item in prepared:
        constraints = item["constraints"]
        max_lots = min(c[1] for c in constraints)
        binding = [c[0] for c in constraints if c[1] == max_lots]

        lots = max(0, max_lots)
        price, stop, lot = item["price"], item["stop"], lot
        market_value = price * lot * lots
        pct_capital = (market_value / capital * 100) if capital else 0.0
        if lots > 0:
            buy_amount = price * lot * lots
            sell_amount = stop * lot * lots
            total_fee = buy_fees(buy_amount, fees) + sell_fees(sell_amount, fees)
            gross_pnl = (price - stop) * lot * lots
            net_loss = gross_pnl + total_fee
        else:
            total_fee = gross_pnl = net_loss = 0.0
        raw_loss_total += net_loss

        vetoes = []
        if lots == 0:
            for cname, climit, detail in constraints:
                if climit == 0:
                    vetoes.append(f"{cname}：{detail}")

        results.append({
            "name": item["name"], "code": item["code"], "industry": item["industry"],
            "price": price, "stop": stop,
            "lots": lots,
            "market_value": round(market_value, 2),
            "pct_capital": round(pct_capital, 2),
            "net_loss_at_stop": round(net_loss, 2),
            "gross_pnl_at_stop": round(gross_pnl, 2),
            "total_fee": round(total_fee, 2),
            "net_loss_per_lot": round(item["loss_1"], 2),
            "binding": binding,
            "constraints": [
                {"name": c[0], "max_lots": (c[1] if c[1] < UNLIMITED else None), "detail": c[2]}
                for c in constraints
            ],
            "vetoes": vetoes,
        })

    total_value = sum(r["market_value"] for r in results)
    return {
        "inputs": {
            "capital": capital, "risk_per_trade": risk,
            "limits": {"single": single_cap, "industry": industry_cap, "total": total_cap},
            "fees": fees, "lot_size": lot,
        },
        "positions": results,
        "portfolio": {
            "total_market_value": round(total_value, 2),
            "pct_capital": round(total_value / capital * 100, 2) if capital else 0.0,
            "total_net_loss_at_stop": round(raw_loss_total, 2),
            "total_cap_amount": round(capital * total_cap, 2),
            "within_total_cap": total_value <= capital * total_cap + 1e-6,
        },
    }


def to_markdown(res: dict) -> str:
    lines = []
    inp = res["inputs"]
    lines.append(f"# 仓位测算结论（本金 {inp['capital']:,.0f} 元，单笔风险 {inp['risk_per_trade']:,.0f} 元）")
    lines.append("")
    lines.append(f"费率假设：佣金 {inp['fees']['commission_rate']:.5f}（双向，单笔最低 {inp['fees']['commission_min']:.0f} 元）、"
                 f"印花税卖出单边 {inp['fees']['stamp_tax_sell']:.4f}、过户费双向 {inp['fees']['transfer_fee']:.5f}"
                 f" —— 假设值，实际以券商合同为准。")
    lines.append("")
    lines.append("| 标的 | 买入价 | 止损价 | 手数 | 市值(元) | 占本金 | 止损净亏(元) | 绑定约束 |")
    lines.append("|---|---|---|---|---|---|---|---|")
    for r in res["positions"]:
        lines.append(
            f"| {r['name']}{' ' + r['code'] if r['code'] else ''} | {r['price']:,.2f} | {r['stop']:,.2f} | "
            f"{r['lots']} | {r['market_value']:,.2f} | {r['pct_capital']:.2f}% | {r['net_loss_at_stop']:,.2f} | "
            f"{'、'.join(r['binding']) or '—'} |"
        )
    pf = res["portfolio"]
    lines.append("")
    lines.append(f"组合：合计市值 {pf['total_market_value']:,.2f} 元（{pf['pct_capital']:.2f}%），"
                 f"总仓上限 {pf['total_cap_amount']:,.2f} 元，"
                 f"{'在上限内' if pf['within_total_cap'] else '超上限'}；"
                 f"全部按止损计合计净亏 {pf['total_net_loss_at_stop']:,.2f} 元。")
    for r in res["positions"]:
        if r["vetoes"]:
            lines.append("")
            lines.append(f"**{r['name']}：0 手（{len(r['vetoes'])} 重否决）**")
            for v in r["vetoes"]:
                lines.append(f"- {v}")
    return "\n".join(lines)


SELF_TEST_CFG = {
    "capital": 100000,
    "risk_per_trade": 300,
    "limits": {"single": 0.10, "industry": 0.20, "total": 0.30},
    "fees": DEFAULT_FEES,
    "lot_size": 100,
    "positions": [
        {"name": "贵州茅台", "code": "600519", "price": 1513.0, "stop": 1450.0,
         "industry": "白酒", "shares": 0},
        {"name": "招商银行", "code": "600036", "price": 42.90, "stop": 41.40,
         "industry": "银行", "shares": 0},
        {"name": "大参林", "code": "603233", "price": 21.00, "stop": 20.06,
         "industry": "连锁药房", "shares": 0},
    ],
}


def self_test() -> int:
    """标准样例：10 万账户 / 单笔风险 300 元，期望 茅台 0 手、招行 1 手 4,290 元、大参林 3 手 6,300 元。"""
    res = analyze(SELF_TEST_CFG)
    by_name = {r["name"]: r for r in res["positions"]}
    expected = {
        # 茅台：0 手。5 条约束同时为 0（本金/单股上限/总仓上限/行业上限/风险预算）
        "贵州茅台": {"lots": 0, "vetoes": 5},
        # 招行：1 手 4,290 元，止损净亏 162.15 元；2 手 314.31 元超预算
        "招商银行": {"lots": 1, "market_value": 4290.0, "net_loss": 162.15, "per_lot": 162.15},
        # 大参林：3 手 6,300 元，止损净亏 295.13 元；4 手 390.18 元超预算
        "大参林": {"lots": 3, "market_value": 6300.0, "net_loss": 295.13, "per_lot": 105.04},
    }
    problems = []
    for name, exp in expected.items():
        r = by_name.get(name)
        if r is None:
            problems.append(f"{name}：结果缺失")
            continue
        if r["lots"] != exp["lots"]:
            problems.append(f"{name}：手数 {r['lots']} ≠ 期望 {exp['lots']}")
        if "market_value" in exp and abs(r["market_value"] - exp["market_value"]) > 0.01:
            problems.append(f"{name}：市值 {r['market_value']} ≠ 期望 {exp['market_value']}")
        if "net_loss" in exp and abs(r["net_loss_at_stop"] - exp["net_loss"]) > 0.01:
            problems.append(f"{name}：止损净亏 {r['net_loss_at_stop']} ≠ 期望 {exp['net_loss']}")
        if "per_lot" in exp and abs(r["net_loss_per_lot"] - exp["per_lot"]) > 0.01:
            problems.append(f"{name}：1 手净亏 {r['net_loss_per_lot']} ≠ 期望 {exp['per_lot']}")
        if "vetoes" in exp and len(r["vetoes"]) != exp["vetoes"]:
            problems.append(f"{name}：否决条数 {len(r['vetoes'])} ≠ 期望 {exp['vetoes']}")

    # 多 1 手必须超风险预算（线性外推会算错，这里逐笔验）
    for name, next_lots, exp_loss in (("招商银行", 2, 314.31), ("大参林", 4, 390.18)):
        price = by_name[name]["price"]
        stop = by_name[name]["stop"]
        got = loss_at(next_lots, price, stop, 100, DEFAULT_FEES)
        if abs(got - exp_loss) > 0.01:
            problems.append(f"{name} {next_lots} 手净亏 {got:.2f} ≠ 期望 {exp_loss}")
        if got <= 300:
            problems.append(f"{name} {next_lots} 手净亏 {got:.2f} 未超 300 元预算")

    print("[self-test] 标准样例（本金 10 万 / 单笔风险 300 元 / 单股 10% / 行业 20% / 总仓 30%）")
    print(to_markdown(res))
    print()
    if problems:
        for p in problems:
            print(f"[FAIL] {p}")
        print(f"[self-test] 判定：FAIL（{len(problems)} 项不符）")
        return 1
    print("[self-test] 判定：PASS（手数/市值/止损净亏/多重否决/下一档超预算 全部符合标准答案）")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="A 股仓位测算（纯算术）")
    parser.add_argument("--input", help="输入 JSON 文件路径")
    parser.add_argument("--json", help="输入 JSON 字符串")
    parser.add_argument("--out", help="把 Markdown 结论写到文件")
    parser.add_argument("--json-out", help="把完整结果 JSON 写到文件")
    parser.add_argument("--self-test", action="store_true", help="跑标准样例回归")
    args = parser.parse_args(argv)

    if args.self_test:
        return self_test()

    cfg = None
    if args.input:
        cfg = json.loads(Path(args.input).read_text(encoding="utf-8"))
    elif args.json:
        cfg = json.loads(args.json)
    if cfg is None:
        parser.error("需要 --input <file> 或 --json '<json>'（或 --self-test）")

    res = analyze(cfg)
    md = to_markdown(res)
    print(md)
    if args.out:
        Path(args.out).write_text(md + "\n", encoding="utf-8")
    if args.json_out:
        Path(args.json_out).write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    sys.exit(main())
