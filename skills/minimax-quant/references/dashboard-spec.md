# 看板落地与校验规范

看板是这个工作流的主交付物：**单文件、离线可看、外链 0、图表原生手写**。每轮追加而不是重写。

## 1. 结构约定

```
header（标题 + 数据日期 + 生成时间 + 行情源 + 媒体口径）
nav（粘性导航，锚点与 section 一一对应）
.wrap
  section#xxx（12~15 个，按研究顺序排）
    h2 / .lead（一句话结论）
    .verdict（结论块：大字结论 + 支撑段落）
    .kpis（关键数字卡）
    .card / .two（.side.bull / .side.bear）
    .tblwrap > table（表格）
    .chartbox > svg（图表）
footer（数据日期 + 来源 + 口径说明）
<script>（原生 JS，图表绘制 + 导航高亮 + resize 重绘）
```

- 样式复用既有类名，不新增一套；新增 class 要同时给出样式。
- 表格一律包在 `.tblwrap`（`overflow-x:auto`），列多时靠横向滚动而不是压缩。
- 每个 `section` 必须有 `id`，且 `id` 在 nav 里有一个同名锚点。

## 2. 追加一节的同步清单（漏一项就会留下不一致）

1. 新 `<section id="...">`，含 `h2`、`.lead`、结论块、表格。
2. `nav` 增加同名锚点（`href="#id"`），顺序与 section 顺序一致。
3. header 的 `.sub` 追加本轮主题；`.meta` 更新生成时间与新增的行情源。
4. 来源区追加本轮来源条目（接口名 + 口径 + 窗口 + 样本量）。
5. 页脚口径说明追加本轮的新假设项（如费率假设）。
6. 「分析记录」区追加一条，**最新在上**，写清：本轮新增了什么 + 当前判定。
7. 若是新一节，还要确认滚动高亮脚本能命中（`section` 的 `scroll-margin-top` 与粘性导航高度对齐）。

## 3. 确定性校验（结构层）

```powershell
$f = '<看板绝对路径>'
$c = Get-Content $f -Raw -Encoding UTF8
# 标签配平
foreach($p in @(@('div','</div>'),@('section','</section>'),@('table','</table>'),@('tr','</tr>'),@('td','</td>'),@('th','</th>'),@('li','</li>'),@('p','</p>'))){
  $a=([regex]::Matches($c,'<'+$p[0]+'[\s>]')).Count; $b=([regex]::Matches($c,$p[1])).Count
  "{0,-8} {1} / {2}" -f $p[0],$a,$b
}
# 外链必须为 0
"link=" + ([regex]::Matches($c,'<link')).Count + " script_src=" + ([regex]::Matches($c,'<script[^>]+src')).Count
# 导航锚点必须全部命中
$navs=([regex]::Match($c,'<nav>[\s\S]*?</nav>')).Value
foreach($m in [regex]::Matches($navs,'href="#([^"]+)"')){ $id=$m.Groups[1].Value; "$id -> " + $(if($c -match ('id="{0}"' -f [regex]::Escape($id))){'OK'}else{'缺失!'}) }
```

也可以直接跑包内脚本：

```powershell
python scripts/check_dashboard.py '<看板绝对路径>'
```

脚本会额外核对：外链为 0、导航锚点全命中、标签配平、section 数量、以及关键数字是否在正文出现（可选 `--expect`）。

## 4. 渲染校验（运行层，别用肉眼代替）

`file://` 页无法执行 `page.evaluate`；起本地服务再验：

```powershell
python -m http.server 8778 --bind 127.0.0.1   # 工作目录设为看板所在目录
```

浏览器里必须逐项确认：

| 检查 | 通过标准 |
|---|---|
| 控制台 | 0 条 warn / 0 条 error |
| 图表容器 | 每个容器只有 1 个 `svg`（幂等重绘的标志） |
| 图例 | 项数与初绘一致（点击可显隐） |
| 导航 | 每个锚点都能滚到对应 section |
| 缩放 | 容器宽度变化时 viewBox 同步变化，**不触发整页重载** |
| 重绘幂等 | 连续调用重绘 3 次，容器内 `svg` 数量与子元素数不变 |

## 5. 闪白/重载死循环的修法（真实踩过）

- 症状：窄面板里滚动条出现/消失触发 `resize`，`resize` 里 `location.reload()` → 无限重载 → 浏览器来不及渲染 → 一直闪白。
- 修法：
  1. **删掉 `location.reload()`**，改成幂等重绘：重绘前清空容器 `innerHTML`，再画。
  2. 图表抽成可重复调用的函数（`drawIdx` / `drawTurn` / `drawSenti` / …），resize 事件只调函数。
  3. resize 判定用容器 `clientWidth`，变化 ≥2px 才重绘，防抖 ~160ms。
  4. 连续抖动 >10 次熔断（`drawN>10` 直接 return），2 秒后重置计数。
- 验证方式：起本地服务 → 真实浏览器连续 resize 30 次 → `window.__alive` 仍在（零重载）、容器 viewBox 同步、svg 数量不变。

## 6. 图表写法约定

- 原生 SVG，`viewBox` + `width:100%` + `preserveAspectRatio`，这样不用 JS 也能自适应。
- 静态图表（一次性数据）直接生成 SVG 字符串嵌进 HTML，不必走 JS 绘制；需要交互（hover 提示、图例点击）的才用 JS。
- 坐标轴、网格、末端标注、图例（`.legend` + `.dot`）齐全；图例颜色与线色一致。
- 数据点密集时用 `polyline`，不要逐点画 `circle`（130 个点级别仍然流畅）。

## 7. 交付

```html
<deliver-assets>
<media type="file" src="D:\...\A股研究看板.html" caption="看板标题" />
</deliver-assets>
```

正文里同时写清文件绝对路径、这一轮加了什么、以及**未验证项**（例如费率是假设值、某些数据不可得）。
