---
name: taste
description: 反 AI 味的前端美学：Taste Skill 全家桶，按意图路由到内置的 mode。做网站 / 落地页 / 应用界面时的艺术指导（抽方向、写文案、真实浏览器检测）、既有项目重设计、柔和高级 / 极简编辑 / 粗野主义等风格、先出设计图再写代码、移动端界面概念图、品牌板、防止输出被截断。Use when 用户要做有设计感、不千篇一律的前端页面，或说 taste、anti-slop、去 AI 味、高级感、redesign、brand kit、Stitch DESIGN.md。
argument-hint: "[mode] [需求]"
---

# Taste

反 AI 味前端设计的统一入口，来自 [leonxlnx/taste-skill](https://github.com/leonxlnx/taste-skill)。每个 mode 是本目录下的一个子目录，说明写在 `<mode>/MODE.md`。你只做三件事：选 mode、读它的 `MODE.md`、照它执行。

本次参数：`$ARGUMENTS`。第一个词是下表里的 mode 名时直接用它，其余部分是需求；否则按意图选 mode，整段参数（为空时用用户最近一条消息）都是需求。

## 1. 选 mode

不确定时默认 `taste-skill`（上游当前的默认版本，带检测脚本，需要 Node 22+ 和 Chrome）。

| 用户在做什么 | mode |
|---|---|
| 从零做网站 / 落地页，要艺术指导、真实内容、检测通过 | `taste-skill` |
| 升级已有项目：审计现有设计，修掉 AI 通病 | `redesign-skill` |
| 高级工作室质感：字体、留白、柔和阴影、顺滑动效 | `soft-skill` |
| 干净的编辑风（Notion / Linear 式），单色、扁平 bento | `minimalist-skill` |
| 粗野主义：瑞士排版加终端美学，极端字号对比（Beta） | `brutalist-skill` |
| Awwwards 级布局加 GSAP 动效，随机化版式 | `gpt-tasteskill` |
| 先生成设计图，分析后再照图写代码 | `image-to-code-skill` |
| 只要网站设计参考图，不写代码 | `imagegen-frontend-web` |
| 只要移动端界面概念图与流程，不写代码 | `imagegen-frontend-mobile` |
| 只要品牌板：logo 概念、色板、字体、样机，不写代码 | `brandkit` |
| 给 Google Stitch 生成 `DESIGN.md` 设计规则 | `stitch-skill` |
| 输出被截断、满是占位注释，要求完整输出 | `output-skill` |

判断规则：

- 一句话里有多个任务时，先定风格再定落地：风格类 mode（`soft-skill`、`minimalist-skill`、`brutalist-skill`）可以叠在 `taste-skill` 或 `redesign-skill` 之前读，用它们的规则约束视觉。
- 两行都像时选更具体的，回复里一句话说明为何没选另一个。
- 仍分不清且选错代价大（会生成图片、重写大量文件）时，问一个问题，最多 3 个候选。

不在本 skill 的需求：Emil Kowalski 式动画与交互手感用 `emil-designer`；带命令的设计评审、打磨、体检用 `impeccable`；一次性展示页、幻灯片用 `visual-explainer`。

## 2. 执行 mode

1. 读 `${CLAUDE_SKILL_DIR}/<mode>/MODE.md`（没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录），完整照它执行，不要只看摘要。
2. 在 `MODE.md` 里：
   - 相对路径、`<skill>` 和 `${CLAUDE_SKILL_DIR}` 都指 mode 目录 `${CLAUDE_SKILL_DIR}/<mode>`（例如 `taste-skill` 的 `scripts/draw.mjs`、`library/`）；
   - `$ARGUMENTS` 指需求部分；
   - frontmatter 里的 `name` 是上游名字，只是元数据。
3. 交给子 agent 时，把 `MODE.md` 的绝对路径一并给它。
4. 文中的 `/taste X` 是用户可以直接输入的命令。

## 可视化回复

回复由所执行的 mode 负责（它们都通过 `answer-me-with-html` 出页面）。本文件自己只在问用户选哪个 mode 时回复：用 `answer-me-with-html` 的 `ask` 面板，候选不超过 3 个，每个写一句“它会产出什么”。

Shape：`ask` 面板列候选 mode。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
