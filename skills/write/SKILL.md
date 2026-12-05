---
name: write
description: 写作与学习：从搜集碎片、排节拍到成文，写给 agent 读的文档（skill、AGENTS.md、CLAUDE.md），以及多次会话学习一个新概念，按意图路由到内置的 mode 执行。Use when 用户要写文章、整理素材、打磨段落、写或改 skill / AGENTS.md / CLAUDE.md，或想系统学习一个概念。
argument-hint: "[mode] [需求]"
---

# Write

写作与学习的统一入口。每个 mode 是本目录下的一个子目录，说明写在 `<mode>/MODE.md`。

本次参数：`$ARGUMENTS`。第一个词是下表里的 mode 名时直接用它，其余部分是需求；否则按意图选 mode。

## 1. 选 mode

| 用户在做什么 | mode |
|---|---|
| 还没结构，先挖素材、搜集碎片 | `writing-fragments` |
| 有素材，要排成一串节拍，每个术语先立住再用 | `writing-beats` |
| 有素材或节拍，要逐段写成文章 | `writing-shape` |
| 写或改 skill、AGENTS.md、CLAUDE.md 等给 agent 读的文档 | `writing-for-agents` |
| 学一个新概念（多次会话，当前目录做工作区） | `teach` |

写作三段按所处阶段选一个；用户只说“帮我写篇文章”且没有素材时从 `writing-fragments` 开始。幻灯片 / PPT 用 `visual-explainer`，开发相关的规划与文档用 `dev`。

## 2. 执行 mode

读 `${CLAUDE_SKILL_DIR}/<mode>/MODE.md`（没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录），完整照它执行。在 `MODE.md` 里：

- 相对路径和 `${CLAUDE_SKILL_DIR}` 都指 mode 目录；
- `$ARGUMENTS` 指需求部分；
- “call the Skill tool with "write" and args "X"” 等于读同目录的 `X/MODE.md`；
- `/write X` 是用户可直接输入的命令。

## 可视化回复

回复由所执行的 mode 负责（通过 `answer-me-with-html` 出页面）。本文件只在问用户选哪个 mode 时回复：用 `answer-me-with-html` 的 `ask` 面板，候选不超过 3 个。

Shape：`ask` 面板列候选 mode，每个写一句它会产出什么。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
