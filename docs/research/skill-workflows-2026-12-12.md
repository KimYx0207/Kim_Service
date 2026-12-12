# 从挑选技能到复核结果

本次对照官方文档，按用户完成一次任务的顺序筛选功能。沿用仓库里的组件清单、任务模板、安装计划和离线评测脚本。未引入外部运行服务或复制上游实现。

| 参考产品和具体操作 | 在 Kim Service 里碰到的问题 | 本轮采用的做法 |
| --- | --- | --- |
| [GitHub CLI 的技能预览](https://cli.github.com/manual/gh_skill_preview)能在安装前阅读入口文件和目录树 | 简介无法判断方法正文、依赖和样例是否齐全 | `preview` 展开本地组件的原文、相对路径、各任务权限与副作用，明确列出支持的离线样例命令 |
| [Vercel Skills 的 use](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)支持临时使用技能、输出提示词或指定客户端 | 只试一次也要先弄清安装目录，多用途技能容易选错动作 | `use` 复用中英文工作台模板。多任务时列出可选编号，过长的目标提示改用工作台附件。客户端需要自行取得源码和材料 |
| [Vercel Skills 的 check](https://github.com/vercel-labs/skills)通过来源记录检查更新 | 现有用户更需要先分清哪些文件丢失、哪些与源码不同 | `verify-install` 按安装计划检查目标文件，分别列出缺失和改动。保留额外文件，不会推断是谁改的，也不会自动覆盖 |
| [LangSmith 的实验对比](https://docs.langchain.com/langsmith/compare-experiment-results)以一组结果为基准定位改善和退步 | 总分看不出关键题退步，两次都答错也可能错在不同字段 | `agent-evaluation` 对照同一数据集，区分答对、补回应答和新增漏答，并列出每项检查的变化。可测的超预算不会被其他缺失数据掩盖 |
| [MCP Inspector 命令行](https://github.com/modelcontextprotocol/inspector/blob/main/clients/cli/README.md)将列出工具和调用工具分开 | 用户预览工具时无需启动第三方程序 | 预览只读取声明，展示所需输入、权限和影响。另用 `mcp-contract-auditor` 离线核对两份工具清单 |
| [Claude Code 钩子指南](https://code.claude.com/docs/en/hooks-guide)将事件配置与客户端检查分开 | 文件已复制不能证明钩子已生效 | 从组件声明读取触发事件，并标明注册状态未经验证。安装检查只报告文件差异 |

## 取舍与复核

当前仓库未记录每个已安装文件原先对应的版本。若需要区分上游更新和用户本地改动，需要在安装时保留来源版本及文件摘要，再比较原版、本地和新版。在此之前，发现差异只提示用户检查，不建议直接覆盖。

自动检查见[预览与免安装使用](../../scripts/skill-discovery.test.mjs)、[安装核对](../../scripts/verify-install.test.mjs)和[逐题对比](../../skills/agent-evaluation/tests/helper.test.mjs)。真实客户端能否加载、模型效果和业务结果需要分别验收。
