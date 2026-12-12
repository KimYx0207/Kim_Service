#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""看板结构确定性校验：标签配平 / 自包含 / 导航锚点 / id 唯一 / 关键数字在正文。

用法：
    python check_dashboard.py <看板.html>
    python check_dashboard.py <看板.html> --expect "151,300" --expect "0 手"
    python check_dashboard.py <看板.html> --self-test     # 额外跑一份人为破坏的副本，必须报 FAIL

退出码：0 = 全部通过（可能有 WARN）；1 = 有 FAIL。
纯静态检查，不联网、不打开浏览器。
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

PAIRED = [
    ("div", "</div>"), ("section", "</section>"), ("table", "</table>"),
    ("tr", "</tr>"), ("td", "</td>"), ("th", "</th>"),
    ("li", "</li>"), ("p", "</p>"), ("h2", "</h2>"), ("h3", "</h3>"),
    ("span", "</span>"), ("svg", "</svg>"), ("tbody", "</tbody>"), ("thead", "</thead>"),
]

# 会被浏览器当成外部资源加载的标签：出现 http(s)/协议相对地址即破坏离线自包含
RESOURCE_RE = re.compile(
    r"<(link|script|img|iframe|source|video|audio|embed|object)\b[^>]*?\b(?:href|src)\s*=\s*[\"']([^\"']+)[\"']",
    re.I,
)
SECTION_OPEN_RE = re.compile(r"<section\b([^>]*)>", re.I)
ID_ATTR_RE = re.compile(r"\bid\s*=\s*[\"']([^\"']+)[\"']", re.I)
NAV_ANCHOR_RE = re.compile(r"href\s*=\s*[\"']#([^\"']+)[\"']", re.I)
RELOAD_RE = re.compile(r"location\s*\.\s*reload\s*\(", re.I)


def strip_comments(html: str) -> str:
    """去掉 HTML/JS 注释，避免把"讲旧写法为什么错"的注释判成违规。"""
    out = re.sub(r"<!--[\s\S]*?-->", "", html)
    out = re.sub(r"/\*[\s\S]*?\*/", "", out)
    out = re.sub(r"(?m)(?<![:\"'\w])//[^\n]*$", "", out)
    return out


class Report:
    def __init__(self) -> None:
        self.rows: list[tuple[str, str, str]] = []

    def add(self, status: str, name: str, detail: str = "") -> None:
        self.rows.append((status, name, detail))

    @property
    def failed(self) -> int:
        return sum(1 for s, _, _ in self.rows if s == "FAIL")

    @property
    def warned(self) -> int:
        return sum(1 for s, _, _ in self.rows if s == "WARN")

    def render(self) -> str:
        width = max((len(n) for _, n, _ in self.rows), default=10)
        lines = []
        for status, name, detail in self.rows:
            detail = detail.replace("\n", " ")
            lines.append(f"[{status:4}] {name.ljust(width)}  {detail}".rstrip())
        lines.append("")
        lines.append(f"结论：{self.failed} 个 FAIL，{self.warned} 个 WARN")
        return "\n".join(lines)


def check(html: str, expects: list[str], allow_reload: bool) -> Report:
    rep = Report()

    # 1. 标签配平
    unbalanced = []
    for tag, close in PAIRED:
        opens = len(re.findall(r"<" + tag + r"(?=[\s>])", html, re.I))
        closes = len(re.findall(re.escape(close), html, re.I))
        if opens != closes:
            unbalanced.append(f"{tag} {opens}/{closes}")
    if unbalanced:
        rep.add("FAIL", "标签配平", "; ".join(unbalanced))
    else:
        rep.add("PASS", "标签配平", f"{len(PAIRED)} 类标签全部配平")

    # 2. 自包含：外部资源引用必须为 0
    external = []
    for m in RESOURCE_RE.finditer(html):
        url = m.group(2).strip()
        if url.startswith(("http://", "https://", "//")):
            external.append(f"{m.group(1)}->{url}")
    if external:
        rep.add("FAIL", "离线自包含", f"{len(external)} 个外部资源引用：" + "; ".join(external[:5]))
    else:
        rep.add("PASS", "离线自包含", "外部资源引用 0（link/script[src]/img/iframe 等）")

    # 3. 内联脚本（自包含必须内联，不能外链）
    ext_script = len(re.findall(r"<script\b[^>]*\bsrc\s*=", html, re.I))
    if ext_script:
        rep.add("FAIL", "脚本内联", f"{ext_script} 个 script 带 src")
    else:
        rep.add("PASS", "脚本内联", "script 全部内联")

    # 4. id 唯一性
    ids = ID_ATTR_RE.findall(html)
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        rep.add("FAIL", "id 唯一", "重复 id：" + ", ".join(dup[:10]))
    else:
        rep.add("PASS", "id 唯一", f"{len(ids)} 个 id，无重复")

    # 5. section 都有 id
    sections = SECTION_OPEN_RE.findall(html)
    no_id = [i + 1 for i, attrs in enumerate(sections) if not ID_ATTR_RE.search(attrs)]
    if no_id:
        rep.add("FAIL", "section 带 id", f"第 {no_id} 个 section 缺 id")
    else:
        rep.add("PASS", "section 带 id", f"{len(sections)} 个 section 均有 id")

    # 6. 导航锚点全命中
    nav_match = re.search(r"<nav\b[^>]*>(.*?)</nav>", html, re.I | re.S)
    anchors = NAV_ANCHOR_RE.findall(nav_match.group(1)) if nav_match else []
    missing = [a for a in anchors if f'id="{a}"' not in html and f"id='{a}'" not in html]
    if missing:
        rep.add("FAIL", "导航锚点命中", f"{len(missing)}/{len(anchors)} 个锚点无对应 id：" + ", ".join(missing[:8]))
    else:
        rep.add("PASS", "导航锚点命中", f"{len(anchors)} 个锚点全部命中")

    # 7. 每个 section 都能从 nav 到达
    section_ids = []
    for attrs in sections:
        m = ID_ATTR_RE.search(attrs)
        if m:
            section_ids.append(m.group(1))
    orphan = [s for s in section_ids if s not in anchors]
    if orphan:
        rep.add("FAIL", "导航覆盖 section", f"未被导航覆盖：" + ", ".join(orphan[:8]))
    else:
        rep.add("PASS", "导航覆盖 section", f"{len(section_ids)} 个 section 全部在导航中")

    # 8. 重绘幂等：禁止 location.reload（闪白死循环根因）；注释里提到不算
    reloads = len(RELOAD_RE.findall(strip_comments(html)))
    if reloads and not allow_reload:
        rep.add("FAIL", "无整页重载", f"出现 {reloads} 处 location.reload（规范要求 0，用幂等重绘代替）")
    elif reloads:
        rep.add("WARN", "无整页重载", f"出现 {reloads} 处 location.reload（已 --allow-reload 放行）")
    else:
        rep.add("PASS", "无整页重载", "未出现 location.reload")

    # 9. 关键数字必须出现在正文
    if expects:
        missing_vals = [e for e in expects if e not in html]
        if missing_vals:
            rep.add("FAIL", "关键数字在正文", "未找到：" + " | ".join(missing_vals[:8]))
        else:
            rep.add("PASS", "关键数字在正文", f"{len(expects)} 项全部出现")
    else:
        rep.add("WARN", "关键数字在正文", "未指定 --expect，跳过")

    return rep


def self_test(path: Path) -> int:
    """对合格看板跑一次，再制造一个破坏副本跑一次，两次结论必须相反。"""
    original = path.read_text(encoding="utf-8")
    print(f"[self-test] 原始文件：{path}")
    rep_ok = check(original, [], allow_reload=False)
    print(rep_ok.render())

    broken = original.replace("</div>", "", 1)
    rep_bad = check(broken, [], allow_reload=False)
    print("[self-test] 人为破坏副本（删掉一个 </div>）：")
    print(rep_bad.render())

    ok = rep_ok.failed == 0 and rep_bad.failed > 0
    print(f"[self-test] 判定：{'PASS' if ok else 'FAIL'}（原文件 0 FAIL 且破坏副本 >0 FAIL）")
    return 0 if ok else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="看板结构确定性校验")
    parser.add_argument("html", help="看板 HTML 路径")
    parser.add_argument("--expect", action="append", default=[], help="必须出现在正文中的字符串，可重复")
    parser.add_argument("--allow-reload", action="store_true", help="放行 location.reload（不推荐）")
    parser.add_argument("--self-test", action="store_true", help="额外跑破坏副本自检")
    args = parser.parse_args(argv)

    path = Path(args.html)
    if not path.is_file():
        print(f"[FAIL] 文件不存在：{path}", file=sys.stderr)
        return 1

    html = path.read_text(encoding="utf-8", errors="replace")
    print(f"看板：{path}")
    print(f"大小：{path.stat().st_size:,} 字节")
    print()
    rep = check(html, args.expect, args.allow_reload)
    print(rep.render())

    code = 1 if rep.failed else 0
    if args.self_test:
        print()
        code = code or self_test(path)
    return code


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    sys.exit(main())
