# 前端实现

按已确认接口和交互规格实现可测试的前端变更并交付可回滚补丁。

入口为 AGENT.md；capability.json 是能力与输入输出合同，method.json 记录按需工具槽、领域步骤和停止条件。

按 method.json 的步骤复用已有测试，保留受影响的集成和浏览器验证。通用工程方法由调用方按需加载，本包可独立使用。

默认 Read，只读声明不授予写入、测试或平台操作。宿主按当前任务授权绑定工具；没有绑定时交缺口与可完成材料。

复制整个目录即可独立检查：

```sh
node tests/contract.test.mjs
```

这些检查验证包设计与合成案例，不调用付费模型，不证明原生 Agent 加载或真实平台执行。当前 runtimeStatus 为 needs_probe。

调用方保留路由、资源互斥、授权和最终验收；专业角色仅交自己负责的产物。

专业装配：完整目录包含 `method.json`、[专业知识](references/professional-method.md)、[来源记录](PROVENANCE.md) 与[正反案例](evals/professional-cases.json)。只复制 AGENT.md 不会带入这些资料。案例尚未做专业效果评测，宿主仍负责工具权限和最终验收。
