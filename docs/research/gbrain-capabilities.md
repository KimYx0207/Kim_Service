# GBrain 功能基线与独立实现验收

核对日期为 2026-12-12。以 [官方正式版 v0.60.837.0](https://github.com/garrytan/gbrain/releases/tag/v0.60.837.0) 为比较对象，[标签](https://api.github.com/repos/garrytan/gbrain/git/ref/tags/v0.60.837.0) 指向 `cc7f24d8acd465db2f9c13864e6f833ca2c54684`，与 [VERSION](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/VERSION) 一致。上游使用 [MIT 许可](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/LICENSE)。[v0.60.838.0](https://github.com/garrytan/gbrain/releases/tag/v0.60.838.0) 在核对时为预发布，不并入本次基线。

**当前保留原项目与用户安装。** 本文是接口盘点和待验证条件。仅阅读上游公开契约、清单与源码，未运行 GBrain，未接触真实记忆库，未执行安装、迁移或卸载。下列验收要求是独立实现需要证明的行为，不能据此认定已有替代品。

## 如何读清单

[机器可读清单](gbrain-inventory.json) 共 494 条，按 `kind + id` 区分，不能把两个入口计作两个独立功能。

| 范围 | 实际统计 | 取数依据 |
| --- | --- | --- |
| 命令行 | 279 个命令或已登记的子命令。上游另统计 798 个参数、4 个明确登记的 JSON 字段、580 个配置键与 1003 个错误登记项 | [命令表](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/CLI_REFERENCE.md) 中 Commands and flags 小节，逐行取命令，去掉 `gbrain ` 前缀。功能组由本文整理，留空的参数栏不代表没有其他参数 |
| MCP 工具 | 32 组 199 个目录条目，其中 35 个标记为入门集合，12 个带额外发布开关 | [工具表](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md) 各节的工具名与原分组。MCP 是客户端发现和调用工具的协议。发布开关、身份和范围继续限制实际可见及可调用的集合 |
| 契约补充 | 16 个，仅计 `mcp-contract-only` | [公开兼容清单](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/contracts/public-surface.json) 的 `mcp-tool` 有 212 个名称和 1010 个参数登记。与工具表交集为 196，另有 16 个只列入兼容清单 |

对照 199、212 和 231 三个数字时，独立解析 [固定版本操作清单](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/operation-manifest.generated.ts) 中的 231 个操作，并与两张表逐名做集合差。排除 32 条 `localOnly` 得工具表的 199 条，排除 19 条 `cliOnly` 得兼容清单的 212 条，命令行名称则与兼容清单完全相同。下表说明为什么不能用工具总数做上线依据。

| 本地限定 | 命令行限定 | 数量 | 判定 |
| --- | --- | --- | --- |
| 否 | 否 | 196 | 两表均有。仍应按客户端、凭据、来源、成员、工具范围和开关核对 |
| 是 | 否 | 16 | 仅兼容清单登记。涉及历史流水回填、代码分析与缓存、实体身份绑定与解绑、文件清单和上传及地址、同步、观点重建与移除。不能承诺远端可调用 |
| 否 | 是 | 3 | 仅工具表登记，`purge_fact`、`list_page_purges`、`unpurge_page`。按命令行要求验收，不给远端客户端开放 |
| 是 | 是 | 16 | 两表均不计入。包括页面清理、技能保留和提案导入、文件注册及校验、存储登记与更新、来源检查、最近会话、连接器状态与同步、抽取复核、向量迁移和家庭记录替换。由本地命令路径单独验收，不再重复计入 JSON |

复查新版本时先解析固定提交的两张表，比较新增、移除、改名和同名不同入口。继续核对 [命令分发](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/cli/main.ts)、[操作注册](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/operations.ts) 与 [服务入口](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/mcp/server.ts)。清单只存名称、类型和分组。参数、权限、输出、失败类型或副作用变化需要单独比较，数量相等无法证明兼容。

## 知识从保存到撤回

| 任务 | 上游能力与入口 | Kim Service 现状 | 独立验收要求 |
| --- | --- | --- | --- |
| 存储和恢复 | [PGLite 与 PostgreSQL](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/ENGINES.md) 支持本地嵌入和独立数据库。[数据权威来源](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/architecture/system-of-record.md) 区分 Markdown 与文件头信息、可重建索引和仅保存在数据库中的状态 | [三层记忆](../../skills/memory-3layer/SKILL.md) 通过本地文件存放主题事实、每日记录和确认过的长期知识 | 独立恢复文件与数据库，逐项检查内容、历史修订、写入回执和撤回记录。只有文件备份时应列明遗漏，不得报完整恢复 |
| 带依据地记录与修正 | [七个记忆动作](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/protocol/MEMORY_VERBS_v1.md) 中 `remember` 记录来源、可见性、有效期和请求标识，`forget` 针对指定事实。另有 `correct`、`confirm_memory` 和 `purge_fact` | [记录入口](../../skills/memory-3layer/scripts/record_memory.py) 只接收明确记录，支持去重和复核。状态变更及长期提升有确认边界 | 同一请求重发不产生第二项，事实被纠正后仍能按权限追查来源。撤回后重建索引、重启和跨端重试都不应使旧事实重新可见。另测受权清除 |
| 检索与交接 | `recall` 按问题或实体找材料，`entity` 获取实体资料，`synthesize` 汇总证据，`context_pack` 组装预算内上下文，`delta` 读取游标之后的变化。[检索设计](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/architecture/RETRIEVAL.md) 结合文本、向量、链接和重排 | [检索评测](../../skills/retrieval-evaluation/SKILL.md) 比较已有检索结果，[证据包](../../skills/evidence-pack/SKILL.md) 按来源和预算取回材料。两者没有提供跨客户端在线搜索服务 | 同名不同实体、无结果、无向量模型、来源撤销和分页重试均需覆盖。核实引用能回到原文，预算和权限在汇总前生效，游标不重复也不漏项 |
| 接入与权限 | [客户端架构](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/architecture/thin-client.md) 区分本机引擎和远端接入。[工具表](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md) 按读、写、管理、来源管理、代理任务和共享技能角色限制操作 | [MCP 契约审计](../../tools/mcp-contract-auditor/README.md) 离线比对工具快照，[本地 CLI 桥](../../tools/claudecode-codex-gemini/README.md) 的服务对象另有边界 | 测试只读、可写、管理和无授权身份。检查 `whoami`、工具发现、直接调用、实际可见结果和写入回执的一致性。撤销权限后旧会话和旧游标不能继续读私有内容 |

## 端到端能力与验收场景

下列行为按用户任务组织。代码格式中的名字是上游接口标识，验收列用于制定测试，不要求独立实现复制其内部架构。对外兼容时需要另测命令参数、标准输出、错误码、数据格式和宿主协议。

### 1. 初始化、导入和持久化

| 路径 | 需要保留的行为 | 最小验收场景 |
| --- | --- | --- |
| 引擎和迁移 | `init`、`engine`、`migrate`、`apply-migrations`、`db-repair`。本地 PGLite 适合单进程，PostgreSQL 支持连接池、多写入者与行级访问控制。Rust 引擎处于实验状态，不能承诺数据库操作等价。[引擎矩阵](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/ENGINES.md) | 空库初始化，第二进程争锁，升级中断和恢复，历史写入存在时拒绝有损降级。文件、索引、数据库、凭据和恢复材料分开核对 |
| 来源管理 | `sources` 管理本地目录、远端克隆、归档和恢复，`sources_status` 区分路径缺失和地址变化。硬删除会影响来源下的页面、片段及向量。托管工作区有独立的写入所有者。[来源同步](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/live-sync.md) 与 [Git 来源](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/git-canonical.md) | 两个来源写入相同页面名，切换和归档不串读。路径变更、目录链接、非托管副本、未提交冲突或待处理写入不得触发未授权覆盖或清理 |
| 页面和文件 | `capture`、`import` 可接入单文件或目录，文档转换和向量化可以分开。保留原件、来源、标题、标签、时间线、正文和文件头。附件上传、签名访问、校验与归档存储卡分开处理。[页面结构](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/page-anatomy.md) 与 [文件操作](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/files.ts) | 使用含中文、空格、同名附件、损坏文档和重复内容的样本。只导入选择范围，坏文件有逐项结果，可重复导入不重复构建。附件签名过期、归档丢失或哈希错误不能默报可用 |
| 外部历史和主动集成 | `transcripts ingest` 接收会话导出，`connectors` 对 ChatGPT 和 Claude 的历史做增量同步。会议、语音、邮件、日历、Google 和 Apple 集成有各自的宿主、权限及连接条件。[历史连接器](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/chat-connectors.md) 与 [集成方法](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/GBRAIN_SKILLPACK.md) | 用合成导出和受控替身测试断页、缺口回填、跨日、撤销授权、分段和去重。真实服务需另做明确授权的联通验收。不能把配方文档算作已连接服务 |
| 本地会话归档 | 未显式设置时，个人库可自动按本地日历日脱敏归档，团队或未知库默认不启用，远程调用和轻客户端不能读取主机上的会话文件。配置向量服务后可能向供应商发送归档文本。[归档约定](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/conversation-archive.md) | 在个人、团队、未知和远程身份间切换，验证开关、预览、停用、历史回填和脱敏。**独立实现默认不读取任何真实聊天**，只有授权的路径和提供商才能处理数据。该差异需明确告知用户 |
| 写入和版本 | `put_page`、`edit_page`、`append_page`、`put_pages`、分段上传和取消。更新需匹配 `expected_revision` 或明确选择强制覆盖。以身份及 `request_id` 认领写入。历史、恢复和冲突查询独立于后台 Git、向量任务。[持久化约束](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/architecture/system-of-record.md) | 两个写入者基于同一旧版本提交，只有一个版本能生效。断线重发相同意图返回原回执，换内容不得复用身份。测试缺片、中断、取消、冲突、回退及历史对比。验证页面已落盘但向量未完成时的分项状态 |
| 同步、导出和灾难恢复 | `sync` 处理增量变化，`export` 输出到新位置。文件与数据库分开恢复，恢复后重建索引、检查撤回凭据、历史、附件、授权与回执。[备份检查](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/operations/backup-check.md) | 建立小型基准库，新增、重命名、撤回并修改文件后导出。恢复到隔离库逐条比对，模拟旧 Git 快照和延迟向量任务。仅远端提交一致或健康检查通过不足以证明能恢复 |

### 2. 事实、观点、图谱与检索

1. **事实和规则分开处理。** `remember` 允许按来源、实体、有效起点、有效期、可见性和替代关系记录事实。单次纠错可用 `replaces`，只有用户明确表示长期规则才进入 `correct`。待确认的共享事实与私人事实分开。按 [记忆协议](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/protocol/MEMORY_VERBS_v1.md) 与 [纠正规则](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/correct.ts)，用“改一个数字”和“以后一直按某规则”两个样本验证没有越权升级。覆盖未知来源、过期、跨成员同名、批量部分失败、冲突、确认和撤回。
2. **撤回与删除分开。** `forget` / `forget_fact` 先让数据库中的撤回记录生效，文件镜像可稍后补写。旧版本、备份、原件或带删除线的历史可能仍存在。[撤回约定](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/architecture/system-of-record.md) 要求检查直接读取、检索、摘要、增量、图谱和重建后的结果。另测页面软删除、恢复、保留政策及明确授权的物理清除，不将停止召回解释成所有副本消失。
3. **提取、复核和归因。** `extract_facts`、`extract_entities`、`extraction-review`、`learned`、`learned_keep` 和 `learned_undo` 贯通候选、审核与反悔。自动回写有未配置、关闭、重要事实、全面采集等区别，归档开关还需独立核对。[回写机制](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/ambient-writeback.md) 说明未设置与明确关闭的区别。测试剪贴引文、秘密、工具输出和助手猜测均不能自动变为用户确认的事实，关闭后没有额外采集。
4. **观点和预测保留说话人。** `takes_add`、`takes_update`、`takes_supersede`、`takes_resolve` 与校准、计分和冲突发现以持有者、时间、置信和出处为依据。[观点与事实的区别](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/takes-vs-facts.md) 及 [冲突解释](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/contradictions.md) 对应三类反例。同一人改口、不同人观点相反、不同统计期数字不一致，不能都当作同时成立的矛盾。未到期预测不计入已兑现结果。
5. **实体和关系。** 维护别名、身份绑定、标签、正反向链接、缺页和孤立页、类型约束及时间线。保留 `schema` 模式包校验和版本切换、`ontology` 维度与冲突、`chronicle` 的按日、上次和历史同期查询。用同名不同人、循环链接、失效边、来源缺失、跨时区和历史截面测试归并、拆分与多跳查询，权限不足时不能通过相邻边得知私有实体。[操作注册](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/operations.ts) 与 [历史和维度实现](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/chronicle.ts)
6. **查询与证据交付。** `search` 做低成本混合检索，`search_exact` 查字面命中，`query` 面向概念和主题，`search_by_image` 支持图片查询。文本匹配、向量召回、按名次融合、图谱扩展和可选重排分别测。命中后支持片段、相邻窗口、章节或整页，并能复取证据、核对有许可的数字主张。上游此版本暂时禁用语义结果缓存，配置项存在不能当作缓存命中。[检索模式](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/search-modes.md) 与 [证据返回](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/evidence-delivery.md)
7. **上下文和主动提示。** 对同一条材料比较 `context_pack`、`delta`、`watch` 和 `volunteer_context`。检查来源筛选、预算、重叠证据合并、相关性不足时不提示、游标延期、撤销权限、历史过期和会话去重。查询结论与出处绑定，无模型时保留可用的文本查询，不能输出虚构的综合结论。[记忆动作与延迟边界](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/protocol/MEMORY_VERBS_v1.md)

### 3. 客户端、权限与技能分发

| 边界 | 行为与验证 |
| --- | --- |
| 传输和身份 | `serve` 使用标准输入输出，`serve --http` 可供远端身份接入。轻客户端只配置远端连接，把请求送到目标服务，本地引擎限定命令应明确拒绝。分别验证握手、连接中断、只读凭据、轮换、撤销、错误库标识和分离的本地状态。远端不可达时不允许悄悄打开空库。[接入指引](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/hosted-harness-access.md) |
| 展示与授权 | `verbs`、`core`、`starter`、`full` 是不同工具展示范围。`request_tools` 可查询参数或请求展示更多工具，`tools/list_changed` 是刷新通知。测试仅显示部分工具、客户端未即时刷新、直接调用未展示的工具、只读身份请求写操作、权限变更后旧会话重试。扩大展示范围始终受授权上限约束。[MCP 运维说明](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/operations/mcp-surface-runbook.md) |
| 作用范围 | 一般读写、管理员、`sources_admin`、`agent` 权限分别测。来源增删、后台代理执行和用户身份绑定不能由普通读写权限推导。保留 `mcp.publish_advisor`、`mcp.publish_skills`、`mcp.publish_memory_settings`、`mcp.publish_wakeshift` 四类发布开关。关闭后分别测目录和直接调用。[工具范围清单](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md) |
| 个人与团队数据 | 按来源、读者、页面、事实和成员身份筛选。私有页面在默认远端读取中应与不存在的页面不可区分。统计、关联、版本、摘要、代码搜索和错误正文都不得泄露受限标识。用不同成员重放相同请求并检查结果总数。密码或令牌原文取回另受显式授权和标记可见性约束，测试只用合成值。[访问标记](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/access-designations.md) 与 [秘密读取约束](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/secrets.ts) |
| 个人事实与共享提案 | `memory_write` 要求已核实的受服务人及幂等键，`memory_recall` 仅读对应授权内容，`memory_propose` 是共享变更提议。`memory_conversation_mode` 和系统级设置作用范围不同。测试两名用户各自保存同一句话、否决提案、不持久化会话指令和拒绝无权更改全库设置。[操作清单](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/operation-manifest.generated.ts) |
| 技能查找 | `skills index`、`skills resolve`、固定选择、候选、版本、差异、撤销、停用、保存目录和共享库组成独立链路。Claude Code 与 Codex 有提示提交和会话启动入口。其他宿主按实际适配单独验收。测试空目录、过期索引、同名不同源、无匹配、超预算、忽略受限技能及卸载后保留自定义钩子。[技能解析](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/skill-resolver.md) |
| 技能分发 | 读取指定版本与资产、提交新版本、批准共享策略、加入退出和同步回执分别受控。编辑者不能自行扩大公布范围。发布者的策略变更需校验版本。成员不能代他人确认。未知状态不能用空目录覆盖本地内容。校验过期保留策略、回退、精确版本及资产只读返回。[共享技能权限](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md#skills) |
| 本地代码分析 | 符号定义、引用、调用方、被调用方、影响面、数据流和遍历缓存需单独验收。该版本限制远端代码图操作，远端普通片段检索可用也不能推导出代码图可用。[临时代码访问限制](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/operations/mcp-surface-runbook.md#temporary-code-inspection-availability) |

### 4. 任务、成本与日常使用

- **后台工作。** `jobs` 覆盖提交、查询、等待、进度、取消、暂停、恢复、重试、重放和消息。远程普通提交限定 `sync`、`import`、`lint`、`lint-fix` 并受来源和队列限制。代理任务另有工具列表和预算。模拟提交回执丢失时先查已有任务，不能假定重复提交安全。验证普通成员甲无法操作成员乙的任务。[任务接口](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/jobs.ts)
- **定时维护。** `autopilot` 与一次性 `dream` 串联检查、反向链接、抽取、同步、向量和综合步骤。区分后台进程、定时器和宿主额外推理。检查时区、跨日、锁冲突、部分完成后继续、模型不可用和费用上限。Wakeshift 的任务、写入回执和定时通知需独立同意，验证退出、取消和重复通知处理。[周期约定](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/cron-schedule.md) 与 [通知操作](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/wakeshift.ts)
- **行动账本。** 规则支持允许、询问、拒绝。`policy_check` 仅判断，`policy_reserve` 处理并发预算占用。使用两笔同时申请最后一份额度的合成请求，分别验证过期、释放、结算和按 `request_id` 查账。金额按币种分组，用户确认、估算与凭证分开。记录发送或支付动作不代表底层已发生实际交易。[规则](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/policy.ts) 与 [行动记录](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/src/core/ops/ledger.ts)
- **个人和团队事项。** 截止日、生日、续期、账单、待回复和未闭环事项支持新增、完成、静音与恢复。固定问题可查新鲜度、阻塞原因和下一步，建议任务由用户决定是否采用。用夏令时、团队隔离、旧提醒撤回、重复状态提交和没有足够证据的自动建议做反例。[生活事项与未完成任务](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md#household)
- **分析与创作。** 覆盖找专家、异常、趋势、显著性、时间线、跨页综合、启发式创意、观点校准和带证据的数字核查。检索结果、推测和有出处的答案需明显区分。出版资料及可分享页面另测脱敏、授权和预览，禁止把私有来源带入公开产物。[工具目录](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TOOL_CATALOG.md#insights) 与 [命令入口](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/CLI_REFERENCE.md)
- **支出和模型。** 向量、重排、抽取、综合及批量工作分别检查供应商、模型、可用性、发送内容和计费上限。无交互且未授权时不得发起付费请求，`--json` 不代表同意。已入队的任务也应重新核验授权。用量、价格估计、覆盖缺口和可复核记录分开报告。[费用控制](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/operations/spend-controls.md) 与 [用量账本](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/guides/usage-ledger.md)

### 5. 操作回执与验收证据

[操作协议](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/protocol/AGENT_OPERATOR_v1.md) 区分错误、提示、功能受限和需要用户作决定。普通 `--json` 命令的标准输出只保留机器可读结果，逐行 JSON 导出按各自契约验收。错误消息与日志中的命令示例一律不能自行获得执行权限。

| 退出码 | 必须观察到的状态 |
| --- | --- |
| 0、1、2、3 | 成功、失败、参数错误、等待确认分别测试。`mcp expose`、`google` 仍存在以 2 表示待确认的历史行为 |
| 10、11 | 写入已接收但未完成时按原回执查询。预算中止时只恢复剩余工作 |
| 12、13、14、15 | 指定开关下无匹配、宿主待验证、旧凭据或订阅待清理、历史时间点没有有效版本，分别给出原因 |
| 16、17、18 | 宿主版本不足、健康检查发现需处理的问题、关键检查未获得新结果。未知不能计为健康 |
| 75、124、130 | 迁移锁占用、超时和中断。确认原任务、副作用和可恢复位置后再决定是否重试 |

## Kim Service 可复用的部分和缺口

| 本仓入口 | 可以复用 | 仍需独立证明 |
| --- | --- | --- |
| [三层记忆](../../skills/memory-3layer/SKILL.md) | 受控记录、按预算加载有效事实、旧目录非破坏迁移、人工长期提升、Claude Code 和 Codex 的适配方法 | 多来源关系、时间版本、权限化查询、跨进程回执、数据库撤回、远端并发与备份恢复 |
| [证据包](../../skills/evidence-pack/SKILL.md) 和 [知识架构评估](../../skills/knowledge-architecture-evaluation/SKILL.md) | 保留材料哈希、按需翻取原文、比较架构与反例 | 增量采集、持续同步、文件归档、图片和代码检索、图谱与会话凭据 |
| [检索评测](../../skills/retrieval-evaluation/SKILL.md) 和 [智能体评测](../../skills/agent-evaluation/SKILL.md) | 同一批材料比较召回、排序、缺失、成本和回归 | 上游行为实测、跨引擎和客户端一致性、引擎降级、授权变更、延迟与开销 |
| [技能创建与复核](../../skills/meta-skill-creator/SKILL.md)、[安装核对](../../src/application/install.mjs) | 管理包边界、发现和检查文件是否一致 | 常驻的技能匹配服务、共享版本、角色批准、成员同步和实际客户端激活 |
| [MCP 清单审计](../../tools/mcp-contract-auditor/README.md) 和 [事件回执](../../hooks/evidence-receipt/README.md) | 比较许可工具与接口变化、记录事件证据 | 会话鉴权、工具端强制限制、队列、成本占用、持久写入与中断恢复 |

### 独立对照如何判定

1. 在授权的隔离环境固定版本和样本，至少包含两个来源、两名成员、同名实体、一条已撤回事实、一项冲突更新、一份私有附件和一个中断任务。使用相同输入分别运行原版和独立实现。未经批准不连接真实账户或付费模型。
2. 每个 `kind + id` 至少记录调用条件、输入摘要、实际输出、授权结果、预期与实际副作用、执行前后状态、恢复证据和差异。以 [官方测试层次](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/TESTING.md) 和 [评测说明](https://github.com/garrytan/gbrain/blob/cc7f24d8acd465db2f9c13864e6f833ca2c54684/docs/eval-bench.md) 为方法参考，区分本地模拟、双引擎实测和真实客户端验收。
3. 无权调用的测试应观察到明确拒绝且无越界读写。无服务、无费用授权、无法复现或未执行均保留原状态。抽样结果、方法文档或命令名称相同不能代替功能对照。
4. 未覆盖行为、数据迁移差异、授权扩大、不可回滚写入或旧数据恢复失败任一项存在时，继续保留现有项目。即便通过本表，也需单独评估并取得移除授权。
