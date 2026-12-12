# MiniMax 量化

在已安装技能的客户端直接说“帮我做一轮 A 股收盘复盘”，也可以指定板块、个股、模拟约束或已有看板。只核对已有 JSON 记录时选用 `a-share-review`。缺少数据来源时说明缺口，不用样例冒充行情。

## 给运行客户端的说明

先看 [原版流程](SKILL.md)，按任务读取四份参考资料。仅用于 A 股研究与模拟。单次报价、港美股及实盘委托不在范围内。行情来自用户授权的资料或客户端已有的数据工具。包内提供回测口径，实际回放需要用户已有的引擎与历史数据。

原版中的机器环境、代理和文件交付示例仅适用于原客户端。遵守当前宿主授权和网络配置，使用客户端支持的本地文件链接。不要在公开目录启动服务。未经授权不覆盖历史看板，不对外发文件，不调用交易接口。

## 在技能目录验证

使用 Python 3.10 或更新版本的标准库。Windows 用 `python`，其他环境可用 `python3`。

```sh
python -B scripts/position_sizing.py --self-test
python -B tests/test_workflow.py
python -B tests/test_portfolio_check.py
```

测算前先按 [输入说明](scripts/position_sizing.py) 提供模拟本金、单笔风险上限、持仓、行业、唯一代码与价格。用 `python -B scripts/portfolio_check.py --input sizing.json` 复核。程序只读并打印 JSON。退出码 0 表示满足本轮输入限制，1 表示合并后超限，2 表示输入无效。逐个查看 `violations`，不要将各标的独立上限相加当作可执行组合。

原版自测价格和费用仅为样例假设。卖出费用及多手最低佣金以 [脚本](scripts/position_sizing.py) 的逐笔计算为准，勿将单手含费损失按手数直接相乘。组合检查会计入已持仓市值和新增买入费用。输入需包含所有原有持仓，否则剩余额度不可靠。

交付前运行 `python -B scripts/check_dashboard.py report.html --expect "已核对的正文数值"`，将参数换成实际文件和预期文本。另在断网的浏览器中确认正文、导航、样式和图表。静态检查不能证明数据真实、数值在可见正文中或外部资源均已排除。
