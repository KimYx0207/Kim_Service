[中文](./README.md) | [English](./README_EN.md)

<div align="center">

# HookPrompt

**把随口说出的需求，自动整理成可执行、可验收的专业提示词**

[![GitHub stars](https://img.shields.io/github/stars/KimYx0207/Kim_Service?style=social)](https://github.com/KimYx0207/Kim_Service)
[![GitHub forks](https://img.shields.io/github/forks/KimYx0207/Kim_Service?style=social)](https://github.com/KimYx0207/Kim_Service)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/KimYx0207/Kim_Service)
[![Runtime](https://img.shields.io/badge/runtime-Claude%20Code%20%7C%20Codex-111827)](https://github.com/KimYx0207/Kim_Service)
[![Language](https://img.shields.io/badge/language-JavaScript-orange.svg)](https://github.com/KimYx0207/Kim_Service)

</div>

## 简介

HookPrompt 是一个面向 Claude Code、Codex 等 Agent 工具的 `UserPromptSubmit` Hook。它会在用户输入进入模型前，把自然语言请求整理成更适合执行的结构化任务简报。

它重点解决三类问题：

- 用户只说了模糊需求，Agent 不知道真实目标和验收标准。
- 用户反馈很短，例如“这个不行”“报错了”“帮我看看”，但其实需要诊断或修复。
- 任务需要清晰边界、成功标准和验证计划，否则容易变成“看起来执行了，但没有真的完成”。

HookPrompt 默认在后台整理任务，前台最多一句简短理解，必要约束最多补充三个短点，随后立即执行；需求已清楚或用户要求直接结果时，可以省略前言。

用户明确要优化、改写、生成或展示提示词时，完整、可复制的提示词就是交付物，不能用摘要代替。短确认沿用当前会话已定的目标、范围和决策，不重新输出长篇任务改写。

后台仍使用 role-first、outcome-contract、tagged structure、success criteria 和 verification plan。需要原来的三段式展示时，可显式切换完整模式。

## 工作方式

```mermaid
flowchart LR
    A["用户输入"] --> B["UserPromptSubmit Hook"]
    B --> C{"是否需要优化？"}
    C -->|否| D["返回空结果，原输入继续"]
    C -->|是| E["生成结构化任务简报"]
    E --> F["通过 additionalContext 注入模型上下文"]
    F --> G["Agent 按优化后的任务执行"]
```

HookPrompt 不会替代模型执行任务。它做的是在任务开始前把意图、边界、输出格式和验证标准说清楚。

## 核心能力

| 能力 | 说明 |
|---|---|
| 结构化优化 | 后台整理任务，前台最多简短理解后立即执行；提示词交付按需完整输出 |
| 结果契约 | 明确 goal、scope、success criteria、verification plan 和 stop conditions |
| 智能过滤 | 跳过纯确认、普通内置命令等无需优化的输入 |
| 短诊断触发 | 对“这个不行”“报错了”“帮我看看”等短输入仍会触发优化 |
| Prompt 级治理入口 | `/meta-theory ...` 等治理类入口会继续进入优化流程 |
| Claude Code 支持 | 提供 `.claude/hooks/user-prompt-submit.js` 和配置示例 |
| Codex 支持 | 提供 `.codex/hooks/user-prompt-submit.js` 和 `hooks.json` |
| 跨平台 | Node.js 版本可在 Windows、macOS、Linux 使用；Bash 版本适合 macOS/Linux |

## 输入过滤规则

| 输入类型 | 是否优化 |
|---|---|
| Claude Code 内置命令，例如 `/clear`、`/help`、`/commit` | 不优化 |
| Prompt 级治理入口，例如 `/meta-theory ...` | 优化 |
| 短诊断 / 修复意图，例如“这个不行”“报错了”“帮我看看” | 优化 |
| 无任务含义的短输入 | 不优化 |
| 简单回复，例如“好的”“继续”“ok” | 不优化 |
| 正常需求描述 | 优化 |

提交事件优先读取字符串 `prompt`。只有缺少该字段时，才读取 `messages` 的最后一条用户消息。末条必须来自用户，内容可以是字符串，也可以是含 `text` 或 `input_text` 文本块的数组。工具结果、附件和历史消息不进入补充上下文。空请求、非提交事件或无法提取用户文字时返回 `{}`，宿主可继续处理原输入。

## 快速开始

### 1. 本项目内验证

在 `hooks/hookprompt` 组件目录运行：

```bash
node test-hook.js
```

测试脚本验证短输入过滤、默认简洁与显式完整模式、无效模式回退、提示词交付契约、Codex 输入提取和隐私日志。存在原生 Bash 时，也实际运行 Bash 委派入口。

入口同时覆盖 CommonJS 与 ESM 项目。`.claude/hooks/user-prompt-submit.js` 是兼容入口，必须与相邻 `user-prompt-submit.cjs` 实现一起复制；组件根 `package.json` 只保护完整组件中的本地工具，不需要复制到目标项目或共享 hooks 目录，也不要覆盖目标项目的包类型。

### 2. 复制到 Claude Code 项目

把 `.claude` 目录复制到目标项目根目录：

```bash
cp -r .claude /your/project/root/
```

Windows PowerShell：

```powershell
Copy-Item -Recurse .claude D:\YourProject\
```

目标项目中的 `.claude/settings.json` 应使用 `UserPromptSubmit`：

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": [".claude/hooks/user-prompt-submit.js"]
          }
        ]
      }
    ]
  }
}
```

### 3. 复制到 Codex 项目

将 `.codex` 适配器与它依赖的 `.claude` 实现、模板一起放在目标项目根目录；已有配置应合并，不要覆盖：

```bash
cp -r .codex .claude /your/project/root/
```

Codex 入口委派给相邻 `.claude/hooks/user-prompt-submit.cjs`，由共享实现提取标准输入 JSON 的 `prompt` 字段，并通过 `hookSpecificOutput.additionalContext` 返回模型可见上下文。只复制 `.codex` 或漏掉 `.cjs` 不能组成完整安装。Codex 始终读取标准输入；Claude 入口保留已有的命令行参数输入方式。

## 全局安装

### Claude Code

Windows PowerShell：

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude\hooks" | Out-Null
Copy-Item -Force .claude\hooks\user-prompt-submit.js "$env:USERPROFILE\.claude\hooks\user-prompt-submit.js"
Copy-Item -Force .claude\hooks\user-prompt-submit.cjs "$env:USERPROFILE\.claude\hooks\user-prompt-submit.cjs"
Copy-Item -Force .claude\prompt-optimizer-meta.md "$env:USERPROFILE\.claude\prompt-optimizer-meta.md"
```

macOS / Linux：

```bash
mkdir -p ~/.claude/hooks
cp .claude/hooks/user-prompt-submit.js .claude/hooks/user-prompt-submit.cjs ~/.claude/hooks/
cp .claude/hooks/user-prompt-submit.sh ~/.claude/hooks/
cp .claude/prompt-optimizer-meta.md ~/.claude/
chmod +x ~/.claude/hooks/*.sh
```

然后在 `~/.claude/settings.json` 中配置绝对路径更稳：

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["C:/Users/your-name/.claude/hooks/user-prompt-submit.js"]
          }
        ]
      }
    ]
  }
}
```

### Codex

把 `.codex/hooks/user-prompt-submit.js` 复制到你的 Codex hook 目录，同时按上面的 Claude Code 步骤保留相邻 `.claude` 下的 `.js`、`.cjs` 和模板，并在对应 `hooks.json` 中合并配置 `UserPromptSubmit`。项目级使用时，同样需要两套目录中的这些文件。

## 配置选项

### 前台展示与后台长度

两个开关相互独立：

| 配置 | 行为 |
|---|---|
| 未设置或 `HOOKPROMPT_DISPLAY_MODE=summary` | 最多简短理解后立即执行，不复述原始输入或扩写完整提示词；用户要提示词时完整交付 |
| `HOOKPROMPT_DISPLAY_MODE=full` | 恢复原始输入、优化后的理解、优化后的完整提示词三段式，只在首条可见回复展示一次 |
| `HOOKPROMPT_COMPACT_CONTEXT=1` | 仅缩短后台注入，不附加共享方法模板；前台仍按所选展示模式输出 |

空值和未知显示模式回到默认 `summary`。完整模式不改变纯确认、普通命令和内部消息的跳过规则；两个开关都不修改宿主审批、权限或治理阶段。

在启动宿主的环境中显式恢复完整展示（PowerShell）：

```powershell
$env:HOOKPROMPT_DISPLAY_MODE = "full"
```

macOS / Linux 可在启动宿主前设置：

```bash
export HOOKPROMPT_DISPLAY_MODE=full
```

取消该环境变量或设为 `summary` 即恢复简洁模式。`HOOKPROMPT_COMPACT_CONTEXT=1` 仍可与任一展示模式组合。

### 自定义优化规则

编辑 `.claude/prompt-optimizer-meta.md` 可以调整：

- 任务角色判断方式
- 目标、范围和验收标准字段
- 输出格式
- 高风险操作的暂停条件
- 示例和自查清单

## 文件结构

```text
HookPrompt/
├── .claude/
│   ├── hooks/
│   │   ├── user-prompt-submit.js
│   │   ├── user-prompt-submit.cjs
│   │   └── user-prompt-submit.sh
│   ├── prompt-optimizer-meta.md
│   ├── settings.json
│   ├── settings.json.example-windows
│   └── settings.json.example-unix
├── .codex/
│   ├── hooks/
│   │   └── user-prompt-submit.js
│   └── hooks.json
├── docs/
│   └── images/
│       ├── contact-qr.png
│       ├── wechat-pay.jpg
│       └── alipay.jpg
├── CHANGELOG.md
├── LICENSE
├── README.md
├── README_EN.md
├── package.json
└── test-hook.js
```

## 测试

运行：

```bash
node test-hook.js
```

建议在修改 Hook 逻辑、过滤规则、Codex 适配或提示词模板后都运行一次。测试会隔离调用环境中的 HookPrompt 模式和 debug 开关，避免影响默认行为用例。

测试通过只代表本地脚本行为符合预期；真实工具内是否展示优化结果，还需要在 Claude Code 或 Codex 会话中实际触发一次确认。

## 故障排查

### Hook 没有执行

优先检查：

1. `settings.json` 的键名必须是 `UserPromptSubmit`，不是 `user-prompt-submit`。
2. `hooks` 值必须是数组结构。
3. 命令里必须包含 `type: "command"`。
4. 本机必须能运行 `node -v`。
5. 修改配置后需要重启 Claude Code 或重新打开相关会话。

### Windows 找不到脚本

Windows 下建议使用绝对路径，并使用 `/` 或转义后的 `\\`：

```json
"args": ["C:/Users/your-name/.claude/hooks/user-prompt-submit.js"]
```

### 返回 `{}` 不代表安装失败

HookPrompt 会主动跳过“测试”“测试输入”“好的”等没有明确任务含义的短文本，此时返回 `{}` 是正常行为。不要用这些词做正向验收，也不要因此删除 Hook 或降级 Node.js。

Windows PowerShell 可以用课程中的真实任务句测试：

```powershell
'{"hook_event_name":"UserPromptSubmit","prompt":"帮我整理一下这批报价"}' |
  node "$env:USERPROFILE\.claude\hooks\user-prompt-submit.js"
```

输出中出现 `hookSpecificOutput` 和 `additionalContext`，说明脚本与输入协议正常。然后完全退出并重新打开 Claude Code，再输入同一句话验证真实 `UserPromptSubmit` 触发。Claude 入口仍支持 `node user-prompt-submit.js "测试"` 这一位置参数兼容方式；它只检查 argv 输入路径。上面的标准输入 JSON 更接近真实宿主事件，Codex 入口始终使用标准输入。

### 没有显示优化过程

可能原因：

- 输入被识别为纯确认或普通命令。
- Hook 返回了空对象 `{}`，表示主动跳过。
- 工具侧没有把 `additionalContext` 展示为可见回复。

可以用更明确的任务输入测试，例如：

```text
帮我做一个登录功能，要求有测试和错误处理
```

### 查看日志

默认不创建任何日志。只有排查 Hook 本身的问题时，才显式启用仅包含事件名和长度的临时调试日志；日志不会记录原始输入、用户输入、派生提示词或异常正文。

Windows：

```powershell
$env:HOOKPROMPT_DEBUG = "1"
# 触发一次 Hook 后查看：
Get-Content "$env:TEMP\hookprompt-debug\hook-prompt-optimizer.log"
```

macOS / Linux：

```bash
HOOKPROMPT_DEBUG=1 claude
# 触发一次 Hook 后查看：
cat "${TMPDIR:-/tmp}/hookprompt-debug/hook-prompt-optimizer.log"
```

调试日志每 64 KiB 轮转一次，最多保留 3 个归档、7 天。日志目录必须位于临时目录内，不能是符号链接或目录联接。活动日志或归档存在硬链接时跳过日志操作，不影响请求本身。排查结束后取消 `HOOKPROMPT_DEBUG` 即可停止记录。

## 变更记录

版本历史已迁移到 [CHANGELOG.md](./CHANGELOG.md)。

## 联系方式

<p align="center">
  <img src="docs/images/contact-qr.png" width="720" alt="联系二维码">
</p>

GitHub <a href="https://github.com/KimYx0207">KimYx0207</a> |
X <a href="https://x.com/KimYx0207">@KimYx0207</a> |
官网 <a href="https://www.aiking.dev/">aiking.dev</a> |
微信公众号：<strong>老金带你玩AI</strong>

飞书知识库：
<a href="https://my.feishu.cn/wiki/OhQ8wqntFihcI1kWVDlcNdpznFf">长期更新入口</a>

### 请老金喝杯咖啡

如果 HookPrompt 对你有帮助，欢迎请我喝杯咖啡，算是对持续维护的支持。

<table align="center">
<tr><th>微信支付</th><th>支付宝</th></tr>
<tr>
<td align="center"><img src="docs/images/wechat-pay.jpg" width="260" alt="微信收款码"></td>
<td align="center"><img src="docs/images/alipay.jpg" width="260" alt="支付宝收款码"></td>
</tr>
</table>

## 贡献

欢迎提交 Issue 或 PR。修改时请优先保持三条边界：

1. 不把“提示词写长”当成质量目标。
2. 不把命令通过当成用户目标完成。
3. 不把联系方式、二维码、付款码写成外部不可控链接。

## License

MIT License. See [LICENSE](./LICENSE).
