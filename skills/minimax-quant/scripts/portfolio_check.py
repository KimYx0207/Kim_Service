"""Check independent MiniMax trial sizes against one shared, simulated account."""

import argparse
import json
import sys
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

if __name__ == "__main__":
    sys.dont_write_bytecode = True

import position_sizing as sizing  # noqa: E402

# The original engine scans up to affordable lots per row, one lot at a time.
MAX_LOT_CHECKS = 1_000_000
MAX_SAFE_INTEGER = 2**53 - 1


def number(value, label: str, maximum=MAX_SAFE_INTEGER, *, integer=False):
    if (
        type(value) not in (int, float)
        or (integer and type(value) is not int)
        or not 0 <= value <= maximum
    ):
        raise ValueError(f"{label} 必须为 0 到 {maximum} 之间的有限{'整数' if integer else '数'}")
    return value


def validate(cfg: dict) -> None:
    if not isinstance(cfg, dict) or not isinstance(cfg.get("positions"), list) or not cfg["positions"]:
        raise ValueError("请提供非空的 positions 列表")
    capital = number(cfg.get("capital"), "capital")
    risk = number(cfg.get("risk_per_trade"), "risk_per_trade")
    lot = number(cfg.get("lot_size", sizing.DEFAULT_LOT), "lot_size", integer=True)
    if not capital or not risk or not lot:
        raise ValueError("capital、risk_per_trade、lot_size 必须大于 0")
    groups = {"fees": sizing.DEFAULT_FEES.keys(), "limits": {"single", "industry", "total"}}
    for group, names in groups.items():
        supplied = cfg.get(group, {})
        if not isinstance(supplied, dict) or supplied.keys() - names:
            raise ValueError(f"{group} 必须是仅含已知字段的对象")
        for key, value in supplied.items():
            number(value, f"{group}.{key}", MAX_SAFE_INTEGER if key == "commission_min" else 1)

    seen = set()
    remaining = MAX_LOT_CHECKS
    for pos in cfg["positions"]:
        if not isinstance(pos, dict):
            raise ValueError("positions 中的每项必须是对象")
        code = pos.get("code")
        if not isinstance(code, str) or not code.strip() or code.strip().casefold() in seen:
            raise ValueError("请为每项提供唯一的非空字符串 code")
        seen.add(code.strip().casefold())
        industry = pos.get("industry", "")
        if not isinstance(industry, str) or industry != industry.strip():
            raise ValueError("industry 必须是首尾不含空白的字符串")
        number(pos.get("shares", 0), "shares", integer=True)
        price = number(pos.get("price"), "price")
        stop = number(pos.get("stop"), "stop")
        if not 0 < stop < price:
            raise ValueError("需要满足 0 < stop < price")
        if capital / (price * lot) >= remaining + 1:
            raise ValueError(f"试算规模超过 {MAX_LOT_CHECKS} 手，请核对本金、价格和交易单位")
        remaining -= sizing.floor_lots(capital, price * lot)


def check(cfg: dict) -> dict:
    validate(cfg)
    result = sizing.analyze(cfg)
    inputs = result["inputs"]
    capital = Decimal(str(inputs["capital"]))
    fees = {k: Decimal(str(v)) for k, v in inputs["fees"].items()}
    caps = {k: capital * Decimal(str(v)) for k, v in inputs["limits"].items()}
    caps["capital"] = capital
    violations = []
    lots = {}
    industries: defaultdict[str, Decimal] = defaultdict(Decimal)
    purchase_fees = Decimal(0)

    def compare(limit, value, subject=""):
        if value > caps[limit]:
            violations.append(
                {"limit": limit, "subject": subject, "used": float(value), "allowed": float(caps[limit])}
            )

    for pos, sized in zip(cfg["positions"], result["positions"], strict=True):
        price = Decimal(str(pos["price"]))
        added = sized["lots"] * inputs["lot_size"]
        value = price * (pos.get("shares", 0) + added)
        if added:
            purchase_fees += Decimal(sizing.buy_fees(price * added, fees))
        lots[pos["code"]] = sized["lots"]
        compare("single", value, pos["code"])
        industries[sized["industry"]] += value
    for industry, amount in industries.items():
        compare("industry", amount, industry or "未分类")
    total = sum(industries.values())
    compare("total", total)
    compare("capital", total + purchase_fees)
    return {
        "simulation_only": True,
        "individual_lots": lots,
        "market_value": float(total),
        "cash_required": float(total + purchase_fees),
        "within_limits": not violations,
        "violations": violations,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="仅作模拟复核，独立试算手数不能直接作为组合委托。")
    parser.add_argument("--input", type=Path, required=True)
    try:
        result = check(json.loads(parser.parse_args().input.read_text(encoding="utf-8-sig")))
    except (ValueError, OSError) as exc:
        print(json.dumps({"error": str(exc)}), file=sys.stderr)
        return 2
    print(json.dumps(result, allow_nan=False))
    return 0 if result["within_limits"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
