# 方法来源

| sourceRef | 来源 | 使用范围 |
| --- | --- | --- |
| original-workflow | 作者使用 MiniMax Code 设计的 A 股收盘研究流程 | 独立编写多来源核对、正反论据与离线看板流程。未引入原始行情或账号资料。 |
| local-checks | 本包的 example.json、scripts/review.mjs 与 tests/review.test.mjs | 使用合成数据复核容差、数据分歧和输出文件保护。 |
