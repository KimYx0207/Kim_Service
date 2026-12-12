# 工程质量检查

用一句具体需求开始，例如“只读检查这次保存逻辑的改动，重点看切换草稿时旧请求能否覆盖新内容”。提供改动、项目约定和已有测试。检查结果应说明受影响的行为、问题依据、最小修复办法和仍需实测的步骤。

在 Kim_Service 仓库根目录执行 `node bin/kim-service.mjs use --goal "工程质量检查"` 可以生成任务说明。独立使用时复制整个技能目录，让当前工具读取 [技能入口](SKILL.md) 和[工程检查方法](references/engineering-checks.md)。具体操作遵守项目授权。

[方法说明](method.json)把输入、判断规则和验收条件对应起来。[两份交付评审样例](evals/professional-cases.json)分别演示如何检查迟到的保存回执，以及为什么要拒绝与批准记录不一致的归档。参考资料见[来源说明](PROVENANCE.md)。

## 离线检查

在本技能目录运行以下命令。需要 Node.js 20 或更新版本，仅使用内置模块。

```sh
node --test tests/contract.test.mjs
node evals/run.mjs
```

第一条检查文件、独立复制和评测逻辑。第二条检查[公开案例](evals/engineering-quality.cases.json)能否读取。未提供响应时，`semanticEvaluation` 为 `not_run`。

已有实际响应时，在本地准备 UTF-8 编码的 `responses.json`，顶层包含两个数组。

- `sourceFiles` 记录实际读取的 `SKILL.md` 和 `references/engineering-checks.md`。每份文件各列一次，`path` 使用上述相对路径，`sha256` 为原始文件字节的 SHA-256 小写十六进制摘要。
- `responses` 每个案例一项，顺序不限。填写案例 `id`、所选处理方式 `routing`、各项判断 `decisions` 和理由 `rationale`。字段名与选项见案例文件。

运行 `node evals/run.mjs --responses responses.json`。若答项不符，按 `results` 中的案例和 `mismatches` 定位分歧。文件无效或答项不符时退出码为 1。

脚本不调用模型，也不运行待审项目。即使 `decisionAgreement` 为 `pass`，仍要独立审阅回答和实际补丁。文件摘要只能核对版本，无法证明模型读过、遵守了规则或改善了产品。
