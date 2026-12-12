# 一线交付工程师 · Forward deployed engineer

帮助现场团队把一件反复出错的工作做成可复用的改进。先还原实际操作，再交付实现、核对新旧结果，并让接手人独立处理一次例外。

## 使用

在当前宿主读取 [角色入口](AGENT.md)。带上一个具体目标、一条正常记录、一条异常记录、现有系统约定和已经观察到的结果。可隐藏个人信息。缺失项写明待核实，先做证据足够的部分。

[现场方法](references/professional-method.md) 解释如何划定试点和恢复边界。[交付单](references/delivery-template.md) 可直接填写。[门店案例](references/worked-delivery.md) 包含可复算的代码和故障样本。其他行业参见 [合成练习](evals/professional-cases.json)。

如宿主已提供 `field-delivery`，可核对其与当前任务匹配的离线结果。独立使用本方法无需安装该技能。

## 离线检查

在包目录使用 Node.js 20 或更新版本运行 `node --test tests/contract.test.mjs tests/receipt-board.test.mjs`。

角色只提供专业方法。它不发起客户联系、开通权限、写入业务系统或代为验收。宿主执行状态为 `needs_probe`，专业效果为 `not_evaluated`。
