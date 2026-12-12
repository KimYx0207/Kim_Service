# gstack 功能基线与独立验收

**当前决定是保留现有 gstack 与 GBrain。** Kim Service 已有一部分相近的专业方法，尚无证据表明可以完整替代浏览器、设备桥、跨宿主防护、发布控制或记忆同步。下文的验收用例用于设计独立实现，均未据此认定已有功能等价。此轮只读取文件与公开仓库，无安装、卸载、升级或上游脚本执行。

## 版本与计数

| 取样 | 固定来源 | 技能入口（含根） | 浏览器主命令 | 可比总项 |
|---|---|---:|---:|---:|
| 本机 Codex、Claude 两份源码 | [1.69.0.0](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33) · [本机清单](gstack-inventory.json) | 54 | 76 | 130 |
| 官方发布快照 | [1.110.3.0](https://github.com/garrytan/gstack/releases/tag/v1.110.3.0) · [固定目录](https://github.com/garrytan/gstack/tree/be20e6f4fc329c3b0be59cb9243e42aad029c3fc) · [上游清单](gstack-upstream-inventory.json) | 66 | 81 | 147 |

- 本机另一个共享技能目录 `.agents` 的来源是 [1.58.5.0](https://github.com/garrytan/gstack/tree/11de390be1be6849eb9a15f91ff4922dd16c589a)。其一级子技能目录名与本机基线相同，内容与运行行为可能不同。三处均有源码，均未找到各自的 `browse/dist` 和 `make-pdf/dist`。其他位置可能存在可执行程序，未验证宿主实际选中的版本。
- 取项目 [VERSION](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/VERSION)，不以包版本或单个技能版本代替。机器清单读取提交中的根 `SKILL.md` 和一级子目录 `SKILL.md`，对照声明名、发布文档和[官方技能包](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/packs/skill-packs.json)。只统计存在正式文件的入口。模板、宿主投影、示例、测试夹具、别名、选项和内部辅助程序单独核查。
- 浏览器按 [本机注册表](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/browse/src/commands.ts) 与 [上游注册表](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/browse/src/commands.ts) 的读、写和控制三组取并集，以功能分组。上游提交的注册表文件对象为 `8dc427ca6947580e288fdf266667479ae73765b0`。不执行注册表。原有三组分别有 19、28、29 个名称，新版写入组增加 5 个。注册表的分组不能充当权限检查。
- 每份清单以 `kind + id` 唯一标识，`scrape` 同时是技能和浏览器命令。两份按原名合并共 150 个标识。发布入口改名对应同一工作流，不能据此计为新增功能。入口数量无法反映验收通过率。
- [新版 README](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/README.md) 的默认安装为 10 个核心技能和升级入口，其余按包选择。[技能指南](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/docs/skills.md) 的概述数字与实际文件树存在差异。目录清单用于核对源码覆盖，不能推导已安装、已加载或已执行。

### 与正式文件分开计数的入口

- [connect-chrome](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/connect-chrome) 是 `open-gstack-browser` 的链接。本机三处 Windows 检出均为保存目标名的普通文件，未证明宿主能按别名调用。应在支持和不支持符号链接的环境分别验证。
- 旧版的 [claude 模板](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/claude/SKILL.md.tmpl) 和新版的 [claude-code 模板](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/claude-code/SKILL.md.tmpl) 供其他宿主生成第二意见入口。要分别验证审查、质疑、咨询、客户端缺失和禁止递归调用。旧版 [Codex 适配器](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/hosts/codex.ts) 会跳过本宿主包装器。
- [OpenClaw 投影](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/openclaw/skills) 中的产品评审、问题排查、需求访谈与复盘为宿主专用副本。[浏览器样例](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/browser-skills) 用于检查网页流程的发现与复用。两者均不能作为额外的一级技能计算。
- 浏览器别名 `setcontent`、`set-content`、`setContent` 均转到 `load-html`。兼容验证须比较三种写法的结果、路径限制和错误行为。

## 本机 54 个技能逐项核对

入口链接指向固定版本。可复用项来自本仓库 [组件清单](../../generated/capabilities.json)、[技能](../../skills)、[专业角色](../../agents) 和 [CLI](../../bin/kim-service.mjs)。组件名称表示有相关方法或工具，仍须补齐表中行为并通过实测。凡涉及外部模型、发送数据、写入项目、付费或操作远端，均须遵守当前授权。测试优先使用隔离环境和合成材料。

### 入口与维护

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`gstack`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/SKILL.md) | 梳理任务意图，提示最相关的入口与前置条件。 | find-skill | 同一请求命中多个入口时能解释选择。缺工具时列出缺口，不自动安装。 |
| [`gstack-upgrade`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/gstack-upgrade/SKILL.md) | 分辨用户级和项目内版本，检查升级、重建与重连。 | 安装 CLI | 模拟本地改动、下载中断、混合版本，验证失败可回滚且用户内容不被覆盖。 |

### 产品与评审计划

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`office-hours`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/office-hours/SKILL.md) | 区分创业假设和已有产品改造，追问目标用户、现有替代方案、证据和最小试验。 | kim-decision、feedback-to-requirements | 两类任务分别输出设计草案、待验证假设和下一步试验。证据缺失时保留未知。 |
| [`spec`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/spec/SKILL.md) | 从模糊需求提取动机、场景和约束，查重、脱敏，拟定可验收的工作项。 | requirements-traceability | 重复问题可复用。模拟隐私材料、权限不足，验证草稿保留且不会擅自发工单或启动实施。 |
| [`autoplan`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/autoplan/SKILL.md) | 按适用性串联产品、体验、开发者和工程评审，记录自动决策和分歧。 | agent-teams-playbook、kim-decision | 纯命令行项目应跳过无关界面评审。某步未完成时保留状态，恢复后不重复已确认选择。 |
| [`plan-ceo-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/plan-ceo-review/SKILL.md) | 重新检验目标与价值，呈现扩大、维持或缩小范围的代价。 | kim-decision | 用有反证的需求验证能推翻前提，解释保留与舍弃内容。 |
| [`plan-eng-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/plan-eng-review/SKILL.md) | 复核架构、接口、数据流、故障模式、性能和测试计划。 | technology-option-evaluation、api-contract-review | 输入跨模块改造，得到依赖关系、关键失败路径、对应测试及回滚条件。 |
| [`plan-design-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/plan-design-review/SKILL.md) | 在实施前走查布局、层级、空态、异常、设备适配与可访问性。 | interaction-designer、accessibility-audit | 把每个修改定位到具体页面和状态。没有视觉界面时给出不适用理由。 |
| [`plan-devex-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/plan-devex-review/SKILL.md) | 按开发者角色预演安装、首次运行、失败恢复与版本迁移。 | api-contract-review、sop-runbook | 对缺少先决条件的接口方案给出可复现的阻塞和可执行的改写。 |
| [`plan-tune`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/plan-tune/SKILL.md) | 在用户同意后记录提问偏好、适用范围和历史，不替用户授权。 | 局部可参考 memory-3layer | 验证拒绝记录、查看、撤回与不同项目隔离。降低提问频率不能跳过受保护操作。 |

### 设计与开发者体验

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`design-consultation`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/design-consultation/SKILL.md) | 从产品背景、参考和偏好形成色彩、字体、间距、布局、动效规范。 | design-system-designer | 交付可复用规范与样例，验证已有规则保留、冲突可见，外部调研按授权进行。 |
| [`design-shotgun`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/design-shotgun/SKILL.md) | 围绕相同内容生成多个方向，提供并排比较、结构化反馈和迭代。 | brand-visual-designer、interaction-designer | 验证长文本和移动端效果，记录反馈如何改变下一轮，未选方案可回看。 |
| [`design-html`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/design-html/SKILL.md) | 将选定方案转换为适合现有框架的 HTML 和样式，预览并收集修正。 | frontend-engineer | 启动实际预览，改变屏宽和文字量，检查布局、字体回退与交互。 |
| [`design-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/design-review/SKILL.md) | 对可运行界面做视觉检查、排序、授权修复和前后对照。 | interaction-designer、accessibility-audit | 同一路径同一视口提供修复前后证据，明确未覆盖状态，不把静态稿当运行验证。 |
| [`devex-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/devex-review/SKILL.md) | 在干净环境走通真实上手、接口调用、错误恢复与升级路径。 | api-contract-review、test-automation-engineer | 记录首次成功前的步骤与耗时，指出文档和实际行为差异，复验修订。 |

### 工程质量与评测

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/review/SKILL.md) | 对照目标分支审查真实差异，复核上下文、测试和已有评审意见。 | api-contract-review、application-security-reviewer | 同一差异中识别新增问题和原有问题，附文件、触发条件与可验证证据。 |
| [`investigate`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/investigate/SKILL.md) | 固定复现条件，逐一排除假设，最小修改后验证原因。 | incident-postmortem、reliability-engineer | 同一输入修前失败、修后通过，另有反例证明相邻行为保留。 |
| [`cso`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/cso/SKILL.md) | 对授权材料评估威胁、权限边界、敏感数据处理和修复证据。 | application-security-reviewer | 只用无敏感数据的合成材料。区分确认项、假设和未检查范围，报告脱敏。 |
| [`health`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/health/SKILL.md) | 识别项目已有检查工具，汇总类型、风格、测试和无用代码趋势。 | 测试与组件校验脚本 | 同一仓库比较两个版本，未安装工具和无法运行的项目不得计为通过。 |
| [`codex`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/codex/SKILL.md) | 在非 Codex 宿主请求独立审查、质疑方案或只读咨询。 | agent-teams-playbook | 区分客户端缺失、未登录、超时与有效回执。未授权时不向其他模型发送内容。 |
| [`benchmark-models`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/benchmark-models/SKILL.md) | 用相同任务对比不同模型，可选独立评审、保存结果和用量。 | agent-evaluation | 冻结数据集、输入与评分规则，逐题比较。离线回放不能冒充真实模型执行。 |

### 浏览器与网页验收

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`browse`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/browse/SKILL.md) | 复用浏览器进程和会话，读取快照、执行交互、收集证据，支持人工接手。 | test-automation-engineer 仅提供方法 | 用受控测试站点实测跨命令状态、标签隔离与中断恢复。逐条命令另见下表。 |
| [`open-gstack-browser`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/open-gstack-browser/SKILL.md) | 启动可见浏览器和侧栏，检查连接状态、用户控制权与会话。 | 缺专用运行组件 | 验证启动、聚焦、接手、断开和重新连接。侧栏加载失败要明确披露。 |
| [`pair-agent`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/pair-agent/SKILL.md) | 为本地或远端助手建立经授权、限范围、可撤销的浏览器协作会话。 | 缺会话授权与连接管理 | 用隔离环境检查超范围拒绝、到期与撤销，日志不含凭据，未经授权不开远程通道。 |
| [`setup-browser-cookies`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/setup-browser-cookies/SKILL.md) | 为指定测试域使用已授权的登录状态，区分复用现有会话与独立会话。 | 缺受控会话适配 | 仅用合成测试身份。取消后无导入，域之间隔离，任何回执与截图都不显示敏感值。 |
| [`qa`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/qa/SKILL.md) | 按变更或指定范围执行浏览器质量检查，支持快速、全面与基线回归，修复后复测。 | test-automation-engineer、accessibility-audit | 用含已知故障的测试站验证能复现、定位、授权修复并再次运行原路径。 |
| [`qa-only`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/qa-only/SKILL.md) | 沿相同任务路径采集证据并提出回归建议，保持仅报告模式。 | test-automation-engineer | 比较运行前后工作区，确认源代码未修改。报告区分确实失败、通过与无法测试。 |
| [`benchmark`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/benchmark/SKILL.md) | 按路由和设备建立页面性能基线，比较同条件下的加载与交互指标。 | reliability-engineer、metric-contract | 固定版本、数据和设备，多次采样。缺测、单次抖动和可复现退化分别呈现。 |
| [`scrape`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/scrape/SKILL.md) | 从获准访问的网页提取结构化记录，优先复用已验证流程。 | 缺网页数据提取运行组件 | 检查分页、重复数据、缺字段和空结果。遇到需提交变更的步骤停止。 |
| [`skillify`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/skillify/SKILL.md) | 把已验证的网页读取过程整理成有输入和约束的复用技能。 | meta-skill-creator | 对第二份样本回放，失败不发布，检查生成内容不含私有数据和登录状态。 |

### iOS 真机

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`ios-qa`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ios-qa/SKILL.md) | 在支持的 Apple 环境连接测试设备，生成仅调试版可用的状态桥，结合画面走查关键任务。 | mobile-app-engineer 仅提供方法 | 真机记录设备和构建版本，复验断连恢复、授权取消及发行构建无调试接口。 |
| [`ios-design-review`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ios-design-review/SKILL.md) | 在设备上检查文字缩放、安全区域、状态反馈、主题和点触目标。 | interaction-designer、accessibility-audit | 按实际屏幕和系统设置给出视图定位及图证，模拟器与真机结果分列。 |
| [`ios-fix`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ios-fix/SKILL.md) | 在真机重现故障，定位原因，修复后再次执行原始路径并补测试。 | mobile-app-engineer、test-automation-engineer | 验证真实设备上的修前失败和修后通过。无法连接时不能宣称已修复。 |
| [`ios-sync`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ios-sync/SKILL.md) | 比较调试桥和模板版本，只重建受管理的生成部分。 | 缺设备桥版本管理 | 二次同步无多余差异，手工修改有冲突提示，重建后能连通。 |
| [`ios-clean`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ios-clean/SKILL.md) | 清点、移除受管理的调试桥接入并复查构建。 | 缺设备桥移除工具 | 临时项目验证恢复原状、保留用户修改、重复清理幂等及中断可恢复。 |

### 发布与运行观察

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`setup-deploy`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/setup-deploy/SKILL.md) | 识别部署平台、环境地址和核验命令，形成可审阅的部署配置。 | sop-runbook、reliability-engineer | 环境不明确时停止，预演不发版，配置中没有密钥正文。 |
| [`landing-report`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/landing-report/SKILL.md) | 只读汇总并行分支、待合并请求、版本占用与排队情况。 | 缺跨工作区队列 | 两分支争用同一版本时显示冲突、来源和状态，不修改远端。 |
| [`ship`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/ship/SKILL.md) | 同步目标分支、测试、评审、版本与日志、提交、推送和创建合并请求。 | delivery-verifier、项目发布脚本 | 在测试仓验证冲突、未通过检查、远端拒绝以及中断重试。已有请求不重复创建。 |
| [`land-and-deploy`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/land-and-deploy/SKILL.md) | 根据确认过的合并请求等待检查，执行获准的合并与部署，再核验实际版本。 | reliability-engineer、delivery-verifier | 分辨已合并、部署中、部署失败和线上已验证。丢失回执时先查真实状态。 |
| [`canary`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/canary/SKILL.md) | 发布后按时间窗观察页面异常、可用性和性能变化。 | reliability-engineer、metric-contract | 注入一次异常与持续异常，分别触发记录和升级处理。缺样本时状态未知，不自动回滚。 |
| [`retro`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/retro/SKILL.md) | 按时间与仓库范围回看提交、交付节奏、协作和改进点。 | incident-postmortem、metric-contract | 核对时区、合并提交、机器人和重复统计。说明数据缺失，避免把提交量当成果质量。 |

### 文档交付

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`document-generate`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/document-generate/SKILL.md) | 依据代码、示例和现有接口补齐教程、操作指引、参考和原理说明。 | sop-runbook、api-contract-review | 从干净目录按说明走一次最短路径，验证参数、失败示例和链接。 |
| [`document-release`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/document-release/SKILL.md) | 从发布差异找出被影响的使用指南、参数和升级说明。 | requirements-traceability、sop-runbook | 删除或改名的选项能定位到旧用法，修改局限于被影响文档。 |
| [`diagram`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/diagram/SKILL.md) | 从描述或图源生成可编辑图稿和矢量、位图预览。 | visual-explainer | 验证图源可解析、图稿能再编辑、预览能打开，检查中文字体及连线遮挡。 |
| [`make-pdf`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/make-pdf/SKILL.md) | 按版式将 Markdown、目录、图表和页码生成为 PDF。 | 缺独立排版与渲染组件 | 核对中文、长表、多页代码、书签和跨页图。缺字体或渲染器应给出明确失败。 |

### 上下文与知识

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`context-save`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/context-save/SKILL.md) | 把分支、工作状态、决定和未完成任务保存为可续接的项目记录。 | memory-3layer | 多分支同时保存，能区分项目和版本，不记录凭据和无关内容。 |
| [`context-restore`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/context-restore/SKILL.md) | 按项目与会话选择记录，恢复未完成工作并核对当前状态。 | memory-3layer | 记录过期、分支切换、同名项目时先提示差异，不自动重放历史命令。 |
| [`learn`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/learn/SKILL.md) | 管理项目经验，支持检索、人工补充、筛选、导出与清理。 | memory-3layer | 验证项目隔离、过期信息更正、去重、导出脱敏与授权删除。 |
| [`setup-gbrain`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/setup-gbrain/SKILL.md) | 选择本地或远端存储，设置来源信任边界、初始化和工具连接。 | memory-3layer 仅提供方法 | 在独立环境逐层核对安装、存储、接入和首轮检索。拒绝授权时不写入或上传。 |
| [`sync-gbrain`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/sync-gbrain/SKILL.md) | 刷新指定代码来源与索引，验证查找和关联状态。 | 缺对应同步引擎 | 两个仓库指向不同来源，验证新增、更新、删除、重复运行、断点续传和错源保护。 |

### 操作边界

| 入口 | 预期行为 | Kim Service 可复用项或缺口 | 最小验收与失败边界 |
|---|---|---|---|
| [`careful`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/careful/SKILL.md) | 在危险操作前警告或阻止，允许项目追加限制。 | 缺通用执行前拦截 | 使用不会真正执行的命令样本，核对普通操作、需确认和禁止三类判定，记录宿主是否实际支持。 |
| [`freeze`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/freeze/SKILL.md) | 将当前会话允许编辑的文件限制在选定目录内。 | 缺宿主级写入限制 | 测试同名前缀、相对路径、符号链接及跨盘路径。明确哪些宿主操作能拦截。 |
| [`guard`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/guard/SKILL.md) | 将危险操作保护和写入范围限制组合启用。 | 缺组合策略 | 分别触发两种限制与叠加情形，部分启用时清楚告知缺少哪一项。 |
| [`unfreeze`](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/unfreeze/SKILL.md) | 仅解除当前会话的目录限制。 | 缺会话策略管理 | 验证不会取消危险操作保护、不会影响其他会话，重复解除不报假成功。 |

## 浏览器命令与运行环境

[浏览器操作与会话说明](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/BROWSER.md) 和[正式命令注册表](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/browse/src/commands.ts) 描述了命令层。独立实现需有实际浏览器驱动、进程管理、会话隔离与持久化。仅能生成测试计划或调用外部浏览器时，应分别记录方法覆盖与运行依赖。

| 类别 | 本机基线主命令 | 要验证的行为与反例 |
|---|---|---|
| 页面读取（7） | `text`、`html`、`links`、`forms`、`accessibility`、`media`、`data` | 获取正文、结构、链接、表单、无障碍树、媒体和嵌入数据。用多语言、空集合、懒加载与隐藏内容验证字段来源。网页文字应按不可信数据处理。 |
| 页面检查（14） | `js`、`eval`、`css`、`attrs`、`console`、`network`、`cookies`、`storage`、`perf`、`dialog`、`is`、`inspect`、`ux-audit`、`cdp` | 检查样式、属性、元素状态、性能和事件。对脚本求值和调试协议单独做权限判断。验证切换页面后不混入上页事件，错误信息与会话数据脱敏。 |
| 导航（6） | `goto`、`back`、`forward`、`reload`、`load-html`、`url` | 处理地址、历史、重载和获准的本地页面。核对重定向终点、失效地址、加载超时与文件范围限制，不能只看请求是否发出。 |
| 交互（19） | `click`、`fill`、`select`、`hover`、`type`、`press`、`scroll`、`wait`、`viewport`、`cookie`、`cookie-import`、`cookie-import-browser`、`header`、`useragent`、`upload`、`dialog-accept`、`dialog-dismiss`、`style`、`cleanup` | 覆盖鼠标、键盘、表单、滚动、等待、尺寸、会话设置、文件选择、对话框和临时样式。验证失焦、禁用、遮挡、元素消失、超时和恢复。用合成身份检查不同站点的会话隔离。 |
| 视觉输出（5） | `prettyscreenshot`、`screenshot`、`pdf`、`responsive`、`diff` | 采集原图、美化预览、页面 PDF、多视口和差异图。区分原始证据与加工结果，验证完整页面、动态内容和同尺寸对照，失败时不复用旧图。 |
| 导出（3） | `download`、`scrape`、`archive` | 验证下载文件、结构化抽取和离线归档。检查文件类型、重复文件名、目录范围、失败残片和分页完整性，不能以空文件表示成功。 |
| 标签页（5） | `tabs`、`tab`、`tab-each`、`newtab`、`closetab` | 多页并行读取、创建、切换、逐页处理和关闭。验证关错页保护、焦点恢复和旧标签标识失效。 |
| 浏览器会话（10） | `status`、`stop`、`restart`、`handoff`、`resume`、`connect`、`disconnect`、`focus`、`state`、`memory` | 检查进程状态、连接、重启、内存、状态保存和人工接手。验证用户接管后自动操作暂停、断连可恢复、不同工作区互不继承身份。 |
| 控制与扩展（6） | `chain`、`inbox`、`watch`、`frame`、`domain-skill`、`skill` | 覆盖批量命令、收件与监听、内嵌框架、站点规则和可复用网页技能。验证中途失败能定位步骤，事件范围隔离，取消监听后无残留，拒绝不受信任的扩展。 |
| 快照（1） | `snapshot` | 生成可交互元素和引用。测试页面刷新、同名控件、跨框架、遮挡及引用失效，失效后重新定位，禁止误点。 |

新版另有 `device`、`tap`、`swipe`、`pinch`、`touch`。应验证设备参数与触控状态、轻触目标、滑动方向、缩放、复合触摸和恢复桌面环境。浏览器设备模拟与 iOS 真机验收分开记录。

### 独立运行仍需覆盖的能力

| 实际依赖面 | 验证方法 |
|---|---|
| [浏览器进程](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/browse/src) 与[侧栏扩展](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/extension) | 分别跑无界面与有界面模式，验证启动、连通、取消、过期授权、页面接管、截图、下载及关闭。证明退出后不留下无主服务。 |
| [技能模板和宿主适配](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/hosts) | 在选定宿主分别测安装、入口发现、命令映射、更新和卸载。核对用户自建同名文件、软链接、旧模板和缺运行依赖，安装完成不能充当宿主运行证据。 |
| [证据、版本与日志工具](https://github.com/garrytan/gstack/tree/ad8400543cd9ce8d07641362db48d44a95417e33/bin) | 记录来源提交、命令、退出状态、输出摘要和时间。更改源码、工具参数或环境后，旧通过记录必须失效。验证日志脱敏、统计选择、保留期与关闭行为。 |
| [网页技能运行机制](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/BROWSER.md#browser-skills-runtime) | 用测试网站验证匹配、受限读取、提取、保存、重放和失败降级。站点改版不能把错误字段静默计为有效结果。 |
| [知识连接](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/USING_GBRAIN_WITH_GSTACK.md) | 独立验证源标识、授权、导入、增量索引、代码检索、跨项目隔离和离线恢复。两项 gstack 技能只覆盖接入与同步，GBrain 的所有能力须另行验收。 |
| [发布前证据](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/bin/gstack-evidence) 与[校验](https://github.com/garrytan/gstack/blob/ad8400543cd9ce8d07641362db48d44a95417e33/bin/gstack-verify-gate) | 在隔离仓库测试缺回执、过期回执、冲突分支、失败后重试。严格区分本地测试、远端持续集成、部署回执和用户可访问结果。 |

## 上游 1.110.3.0 相对本机的变化

[正式文件树](https://github.com/garrytan/gstack/tree/be20e6f4fc329c3b0be59cb9243e42aad029c3fc) 相对本机新增 14 个子目录入口、移走 2 个。另有一个发布入口改名，目录仍为 [ship](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/ship/SKILL.md)，对用户显示为 `gstack-ship`。迁移时应测试旧名能否无歧义地指向同一操作，不能把一次请求执行两次。根据[上游移除记录](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/docs/cut-skills.md)，`investigate` 和 `cso` 已从该版移走。本机仍使用旧版能力，独立实现的验收范围仍应保留这两项。

| 新入口 | 行为、边界与可观察结果 |
|---|---|
| [`build-check`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/build-check/SKILL.md) | 按仓库真实入口运行检查，区分原有与新失败。保留失败命令、修正与重测结果，未经授权不推送。 |
| [`ci-audit`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/ci-audit/SKILL.md) | 分析流水线等待、关键路径、重复执行和计费记录。分别核对排队时间、运行时间和实际账单，缺账单不估作实付。 |
| [`deslop-shared-libs`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/deslop-shared-libs/SKILL.md) | 从近期改动找值得抽取的共享代码，逐项给出复用证据和维护代价。默认仅提建议，验证无工作区变动。 |
| [`digital-twin`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/digital-twin/SKILL.md) | 通过本地替身验证接口、异步通知、身份回调和后台任务。核对契约漂移、重放幂等与错误重试，并明确未触达真实服务。 |
| [`eval-plan`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/eval-plan/SKILL.md) | 在评测前登记对照组、预算和停止条件。先用无需模型费用的替身预演，再经授权小样本试跑，超预算前停止。 |
| [`port`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/port/SKILL.md) | 为迁移划分可审查的小批次，逐批比较新旧行为，检查目标分支漂移。用已知差异验证对照测试确实能失败。 |
| [`test-audit`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/test-audit/SKILL.md) | 识别重复、只盯内部实现或无法发现真实退步的测试。先报告，只有获准的批次可调整，保留等效覆盖证据。 |
| [`write-skill`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/write-skill/SKILL.md) | 完善技能触发、限制、正文分层与命令一致性。比较修改前后相同用例的命中、误触发和上下文开销。 |
| [`design-motion`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/design-motion/SKILL.md) | 从已批准界面制作动效并导出。复验时间线、尺寸、播放、减弱动态效果支持和素材授权。 |
| [`design-taste`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/design-taste/SKILL.md) | 从获准的界面或截图归纳可测量设计特征。素材不充分时标注推测，验证反馈可修订。 |
| [`modernize`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/modernize/SKILL.md) | 对照当前基础分支评估老旧合并请求，区分已实现、仍需要和已过时的部分。验证保留有效修改并重新测试。 |
| [`captain`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/captain/SKILL.md) | 协调多个任务及依赖，验证工作方回执后再整合。用相互冲突的修改和中断测试责任边界及恢复。 |
| [`runaway-stopper`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/runaway-stopper/SKILL.md) | 识别长期无进展或超预算的任务并提示处置。用模拟计费和进度验证，防止误停正常长任务或越权终止。 |
| [`ubicloud`](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/ubicloud/SKILL.md) | 在临时远端运行环境执行构建或评测。需批准费用、出站范围与资源生命周期，验证失败清理、产物回收和费用上限。 |

新版的 [QA](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/qa/SKILL.md) 还覆盖接口、命令行、后台任务和回调，需逐类复验正常、异常、超时和重复请求。[浏览器入口](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/browse/SKILL.md) 对已有浏览器与自带浏览器分流，接入失败时要报告实际使用的后端。[技能包清单](https://github.com/garrytan/gstack/blob/be20e6f4fc329c3b0be59cb9243e42aad029c3fc/packs/skill-packs.json) 将核心和可选能力分开。需验证升级保留用户选择、拒绝新增权限时现有能力仍可使用。

## 如何判定可以独立交付

1. 在临时环境用同一批合成输入记录参考行为，明确输出格式、可见副作用、权限边界、恢复方式和失败条件。不能从说明文字直接推断运行效果。
2. 在没有原项目目录、命令、缓存和后台服务的干净环境重复任务。每条记录绑定参考版本、入口类型和名称、实现位置、环境、输入摘要和实际证据。未测试、环境不支持、部分通过和通过分别列出。
3. 对照每项的正例和反例。跨客户端、浏览器、真机、交付与同步必须有相应端到端结果，至少覆盖取消、超时、权限不足、重复执行和恢复。外部替身验证与真实服务验证分开报告。
4. 在用户同意迁移之前保留原有项目、配置、数据和独立安装。任何接入变更都需要独立的兼容性与恢复验证，功能清单本身不触发移除。
