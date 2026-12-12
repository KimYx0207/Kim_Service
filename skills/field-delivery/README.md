# 客户项目交付核验

先从一句需求开始。下面的命令在本目录运行，需要 Node.js 20 或更新版本。全部使用本机文件和标准输入，不联网、不调用模型。

在技能目录执行 `node scripts/guide.mjs > 行业交付速查.html`，用浏览器打开文件即可离线选择行业与流程、保存走查提纲，或打印当前参考和核对步骤。文件中仅含通用示例。

已知道具体需求时，可把原话直接交给清单工具。

```sh
node scripts/brief.mjs "门店扫码收货经常重复入账，希望接通现有库存系统"
node scripts/brief.mjs --list
node scripts/brief.mjs "给医院建一个耗材库存系统"
node scripts/brief.mjs "改期通知没送到前台，需要核对两份记录" --industry hospitality
```

行业决定应找谁复核、哪些操作需要授权。具体要走查什么，按需求里的流程选择。例如，医院做耗材库存时，先核对入库、领用和退回，检查断网重试会不会重复扣账。只需连接已有库存系统时，仍从原业务流程走查。

跨行业时用 `--industry` 指定本次走查的行业。未收录的行业可填原名，交由现场负责人确认。若同时涉及库存和审批，先分别确认每条流程的失败样例，再核对交接处。

## 在 Kim_Service 源码里找这个技能

在 Kim_Service 根目录执行 `node bin/kim-service.mjs use --goal "帮我核对试点结果"` 可以先生成任务说明。也可以用「现场交付核验」或「FDE 交付核验」查找。描述具体项目时，执行 `node bin/kim-service.mjs use field-delivery --goal "核对门店扫码重传后的重复入账率"`。这些命令只起草请求，实际核验需要按下文提供记录。

## 从 Codex 项目入口使用

已有本地 Kim_Service 源码时，先在 Kim_Service 根目录运行以下命令。把 `$project` 换成已有的项目目录。安装只针对这个项目，遇到现有文件冲突先核对差异。

```powershell
$project = Resolve-Path '../客户项目'
node bin/kim-service.mjs install forward-deployed-engineer field-delivery --scope project --target codex --dir $project
node bin/kim-service.mjs verify-install forward-deployed-engineer field-delivery --scope project --target codex --dir $project
```

回到客户项目根目录后，直接用已安装的技能。将场景换成脱敏描述。客户业务数据通过标准输入传递，不要放在命令行中。

```powershell
node .agents/skills/field-delivery/scripts/brief.mjs "仓库退货后库存没有恢复"
node .agents/skills/field-delivery/scripts/report.mjs --example | Set-Content -Encoding utf8 -Path ./pilot-demo.html
```

注册角色只提供交付方法。离线报告核对你给出的材料，系统接入、执行和验收仍由获授权的人员完成。

## 试跑一笔收货

```sh
node scripts/run.mjs --example
node scripts/report.mjs --example > pilot.html
node scripts/report.mjs --example --en > pilot-en.html
node scripts/report.mjs --example --summary > handover.txt
```

打开 `pilot.html` 核对合成案例。每单耗时从 8 分钟降到 4 分钟，库存台账却有重复记录。重复入账率超过约定上限，收货员使用率只有 5 份样本，约定至少 10 份。先对账，再判断能否扩大试点。

## 换成自己的项目

1. 复制[方案](examples/plan.json)，填写组织、工作、版本、行业、目标和环境。接口和指标没定时可先删掉两组定义。通过标准输入交给 `node scripts/run.mjs --input-json -`，保存结果里的 `result.planSha256`。
2. 按[试点样例](examples/input.json)提交观察记录。把同批次的源端与接收端数据映射到共同字段后分别放进 `sourceRows` 和 `rows`。使用脱敏业务编号。发生撤回、拆分或单位换算时，先与业务人员确认映射规则。不要传密钥、客户原始记录或个人身份信息。
3. 重新运行。按提示核实差异，修改后保留旧证据再复验。报告不含逐行样本和个人评语，仍含组织与任务标识、系统名称、指标和汇总数据，分享前请核对授权范围。

跨阶段交接时，展开核对单里的「交接摘要」并复制，或加上 `--summary` 导出文本。摘要保留暂停原因、待核对阶段和方案、输入两份指纹。它不含客户编号、接口名称、个人评语或样本行。负责人仍要在原环境核对来源和版本。请勿用摘要代替客户决定。

精确金额优先统一为分等最小单位的安全整数。超出范围的对账字段，先约定固定格式并使用字符串。命令行会拒绝读入后数值发生变化的数字。直接调用 `run(input)` 时，调用方要在把原始文字转为数字之前核对精度。

PowerShell 7 可用以下方式生成中文核对单。其他终端可将 UTF-8 JSON 作为标准输入传给同一命令。

```powershell
Get-Content -Raw -Encoding utf8 examples/input.json | node scripts/report.mjs --input-json - > pilot.html
Get-Content -Raw -Encoding utf8 examples/input.json | node scripts/report.mjs --input-json - --summary > handover.txt
```

[操作步骤](SKILL.md) · [计算规则](references/method.md) · [输入约定](schemas/input.schema.json) · [方法来源](PROVENANCE.md)

For a local pilot review, use `node scripts/report.mjs --input-json - --en` with a UTF-8 JSON plan and observations on stdin. The report separates reconciliation defects, missing evidence, outcome, quality and adoption. The customer retains the deployment and acceptance decision.
