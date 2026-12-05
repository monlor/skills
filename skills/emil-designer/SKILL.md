---
name: emil-designer
description: Emil Kowalski 的界面设计工程：动画、交互细节、移动端手感、组件库选择、极端数据压测与 Swift，按意图路由到内置的 mode 执行。Use when 用户要做或评审 UI 动画（缓动、时长、弹簧、手势、抽屉、toast）、动画掉帧、找该加动效的地方、审计整个代码库的动效、让网页在手机上像原生、用最坏数据压测组件、挑前端库、用 Sonner、给同一个 UI 出多个方案对比、写现代 Swift、或想知道某个动效叫什么。
argument-hint: "[mode] [需求]"
---

# Emil Designer

界面设计工程的统一入口，内容来自 Emil Kowalski 的 skill 集合。每个 mode 是本目录下的一个子目录，说明写在 `<mode>/MODE.md`。你只做三件事：选 mode、读它的 `MODE.md`、照它执行。

本次参数：`$ARGUMENTS`。第一个词是下表里的 mode 名（如 `animate`、`review-animations`）时直接用它，其余部分是需求；否则按意图选 mode，整段参数（为空时用用户最近一条消息）都是需求。

## 1. 选 mode

取最具体的一行。拿不准是“做”还是“评”时，用户在写新东西选 `animate`，在看已有的代码选 `review-animations`。

| 用户在做什么 | mode |
|---|---|
| 做界面时要一份总的设计与动效判断（默认入口，也用于评审 UI 代码） | `emil-design-eng` |
| 从零做一个动画：该不该动、缓动、时长、属性、打断、退出 | `animate` |
| 同上，但在 React Native / Expo（手势、sheet、触感、转场） | `animate-expo` |
| 严格评审已有动画代码，输出 Before / After / Why 表 | `review-animations` |
| 审计整个代码库的动效，产出分级发现和可交给别的 agent 执行的计划 | `improve-animations` |
| 找哪些地方该加动效，同时说明哪些不该动（只读） | `find-animation-opportunities` |
| 动画掉帧、卡顿，或在选 CSS / WAAPI / JS、`will-change` | `animation-performance` |
| 只会描述效果，想知道它的准确名字，好去提示 AI 或设计师 | `animation-vocabulary` |
| Apple 式手势、弹簧、动量、可打断转场、材质与字体 | `apple-design` |
| 网页在手机上像网站而不像 App：粘性 hover、100vh、输入框缩放、安全区 | `mobile-native` |
| 用长名字、空列表、超大数字等最坏数据压测组件，出 Demo / Worst case 开关 | `break-ui` |
| 同一个 UI 做几个真正不同的版本，用切换器现场比较 | `prototype` |
| 选前端库（数字、OTP、图表、命令菜单、虚拟列表、拖拽、toast 等） | `pick-ui-library` |
| 使用或排查 Sonner（toast 不显示、样式丢失、被遮挡） | `ask-sonner` |
| 写、评审、迁移现代 Swift（值类型、Swift 6 并发、Swift Testing） | `write-swift` |

`prototype` 和 `pick-ui-library` 只在用户明确要求时才用，不要自己触发。开发流程里的原型（要看得见的答案、状态逻辑）用 `dev` 的 `prototype`，这里的 `prototype` 只管 UI 外观与手感的多版本对比。

## 2. 执行 mode

读 `${CLAUDE_SKILL_DIR}/<mode>/MODE.md`（没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录），完整照它执行。在 `MODE.md` 里：

- 相对路径（`RECIPES.md`、`AUDIT.md`、`PICKER.md` 等）都指 mode 目录；
- `$ARGUMENTS` 指需求部分；
- 正文里提到别的 mode（“use `animate`”、“invoke `pick-ui-library`”、“the `review-animations` bar”）指本目录的同名 mode：call the Skill tool with "emil-designer" and args "<mode>"，或直接读同目录的 `<mode>/MODE.md`；
- `/emil-designer <mode>` 是用户可直接输入的命令；
- 各 mode 开头的 “Initial Response” 只在没有具体问题时用，照原文回一句。

多个 mode 常常接力：`find-animation-opportunities` 或 `improve-animations` 找出问题，`animate` 实现，`animation-performance` 修掉帧，`review-animations` 收尾。

## 可视化回复

回复由所执行的 mode 负责（通过 `answer-me-with-html` 出页面）。本文件只在问用户选哪个 mode 时回复：用 `answer-me-with-html` 的 `ask` 面板，候选不超过 3 个。

Shape：`ask` 面板列候选 mode，每个写一句它会产出什么。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
