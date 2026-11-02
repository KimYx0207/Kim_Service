# 工程质量共同方法

按任务影响复用工程判断，不替代专业Agent、项目规范、工具授权或最终接受。入口是 [SKILL.md](SKILL.md)，详细方法唯一位于 [references/engineering-checks.md](references/engineering-checks.md)。复制整个目录才能保留评测与许可；只复制其他Agent不会自动携带本包。

只需Node内置模块，无依赖安装：

```sh
node --test tests/contract.test.mjs
node evals/run.mjs
node evals/run.mjs --responses <actual-response-file.json>
```

前两条验证包结构／独立复制closure和案例可读性；未提供实际响应时语义评测明确not_run。第三条消费显式提供的评测响应，核案例ID、入口／reference原始SHA、路由和决策答项，输出逐项机械一致性。它不判正文语义，不调用模型、不运行项目代码、不证明模型遵守或产品效果；响应正文及实际补丁仍交独审。

响应使用本地eval格式：`sourceFiles`列实际读过的`SKILL.md`及`references/engineering-checks.md`的`path`／`sha256`；`responses`逐项含`id`、`routing`、`decisions`和解释`rationale`。可见rubric位于 [案例文件](evals/engineering-quality.cases.json)，不是业务API或新增公共schema。

本包只提供方法；宿主实际选择、读入并下发才算应用。未全局安装，原生加载／跨宿主表现待实测；无clean-session对照，不声称优于基线。已有角色方法与本包冲突时报告给调用方，不假定全部Agent已接入。
