# 方法来源与边界

本包在 2026-12-12 依据 Kim_Service V1.22 的本地源码编写。下表路径相对仓库修订 `7322449`。方法、交付单、收货样例和练习均为本包的原创综合材料，沿用仓库 MIT 许可。来源路径供追溯，独立包无需读取其他目录。

| sourceRef | 已核对的依据 | 采用范围 | 不据此认定 |
| --- | --- | --- | --- |
| field-research | `agents/user-researcher/references/professional-method.md` | 观察一次真实经历，区分独立与受助完成 | 客户访谈已经发生或样本具有代表性 |
| product-decisions | `agents/product-architect/references/professional-method.md` | 将需求事实、备选方案、限制和决定串联 | 宿主拥有任意实施权限 |
| system-interfaces | `agents/systems-engineering-analyst/references/professional-method.md` | 从使用目标追到接口和验证依据 | 规格核对等于实际使用确认 |
| pipeline | `agents/data-pipeline-engineer/references/professional-method.md` | 业务键、迟到、重复、重放与结果核对 | 所有来源都使用相同版本语义 |
| reliability | `agents/reliability-engineer/references/professional-method.md` | 保护条件、试点范围和恢复观察 | 自行设定客户门槛或触发真实切换 |
| handoff | `agents/delivery-verifier/references/professional-method.md` | 用当前任务、产物和判定证据交接 | 自动签收或采纳 |
| case-ledger | `skills/customer-case-operations/method.json` | 区分产出、验证、收到与采纳 | 已触发业务通知或后台操作 |
| field-feedback | `skills/feedback-to-requirements/method.json` | 反馈回到原始版本，保留分歧和修订责任 | 自动合并意见或代客户定优先级 |
| incident | `skills/incident-postmortem/method.json` | 分开记录发现、止损、恢复与改进复验 | 时间相邻即可证明因果关系 |
| industry-map | `config/agent-taxonomy.json` | 练习沿用 11 个行业已有的角色标识 | 新设行业、执业资格或运行绑定 |
| field-example | 本包 `evals/professional-cases.json` 中的 `receipts-offline` 与 `examples/receipt-board.mjs` | 人工构造的六张派单、两组任务和只读示例实现 | 真实客户数据、客户现场成效或已部署 |

`field-delivery` 是可选的同任务证据来源。此方法不假设它已安装、已经运行或能替代客户确认。行业政策、审批条件及实际接口以当前任务可核实的资料为准。
