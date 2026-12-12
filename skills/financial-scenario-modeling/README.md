# 财务情景与压力分析

把不确定经营条件变成可调整情景，定位现金缺口与改变结论的关键假设。

## 使用

让当前宿主读取 `SKILL.md`，带上本次任务资料；完整方法与案例随目录提供。

在本目录运行 `node scripts/run.mjs --example` 试算合成数据。查看 [输入样例](examples/input.json) 和 [计算口径](SKILL.md#离线复算)，再运行 `node scripts/run.mjs my-input.json` 复算自己的数据。

## 你会得到

- `scenarioInputs`：情景输入。
- `cashTimeline`：日期现金轨迹。
- `sensitivity`：敏感性计算。
- `options`：行动选项。

## 检查

运行 `node tests/contract.test.mjs` 检查包完整性；当前任务按 `method.json` 的领域标准验收。

## 联系与支持

<p align="center">
  <img src="../../docs/images/contact-qr.png" alt="老金联系方式" width="720">
</p>

<table align="center">
  <tr>
    <th align="center">微信收款码</th>
    <th align="center">支付宝收款码</th>
  </tr>
  <tr>
    <td align="center"><img src="../../docs/images/wechat-pay.jpg" alt="微信收款码" width="260"></td>
    <td align="center"><img src="../../docs/images/alipay.jpg" alt="支付宝收款码" width="260"></td>
  </tr>
</table>

如果这个能力包帮到了你，欢迎 Star、分享，或者请老金喝杯咖啡。图片统一维护在仓库公共目录；单独复制本包不影响方法运行，联系与支持可访问 [Kim Service](https://github.com/KimYx0207/Kim_Service#联系与支持)。
