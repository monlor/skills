---
name: dev
description: 开发者全流程：规划、设计、构建、交付、工程配置与会话交接，按意图路由到内置的 mode 执行。Use when 用户在软件项目里提开发相关任务：打磨想法或方案（grill）、术语与 ADR、调研、写 spec、拆 ticket / Issue、架构钻取页、大型模糊项目规划、issue triage、按 spec 或 ticket 实现、TDD、调试 bug 或性能回退、原型、深模块与架构改进、代码评审、提交代码（conventional commit）、写 PR 正文、复盘、handoff 交接、配置 pre-commit / git 防护 / TS 深模块、人工操作向导；或问开发流程下一步该做什么。
argument-hint: "[mode] [需求]"
---

# Dev

开发者的统一入口。每个 mode 是本目录下的一个子目录，说明写在 `<mode>/MODE.md`。你只做三件事：选 mode、读它的 `MODE.md`、照它执行。

本次参数：`$ARGUMENTS`。第一个词是下表里的 mode 名（如 `tdd`、`to-spec`）时直接用它，其余部分是需求；否则按意图选 mode，整段参数（为空时用用户最近一条消息）都是需求。

## 1. 选 mode

用户问“该用哪个 / 下一步做什么”时，按下面的主流程指出当前位置和下一步，不执行。

- **主流程**：`grill-with-docs` 打磨 → 需要看得见的答案时绕道 `prototype` → 跨多个会话的工作走 `to-spec` → `to-tickets` → `implement`（每张 ticket 清一次上下文）或 `implement-spec`（一次跑完）；单会话能做完就直接 `implement`。构建靠 `tdd`，收尾用 `code-review`，提 PR 用 `pr`，最后 `retro`。
- **入口**：别人提的 bug 或需求先 `triage`；东西坏了走 `diagnosing-bugs`；大型模糊项目先 `wayfinder`，地图清晰后接 `to-spec`。
- **维护**：有空时跑 `improve-codebase-architecture`，选中的改进点回到 `grill-with-docs`。
- **阶段之间**：默认继续；换目录、换 agent 或交给别人时用 `handoff`。

按阶段找，取最具体的一行。

| 阶段 | 用户在做什么 | mode |
|---|---|---|
| 规划 | 打磨想法或方案，在项目目录里，边问边记术语表与 ADR | `grill-with-docs` |
| 规划 | 打磨想法，但不在项目里 / 不想留文档 | `grill-me` |
| 规划 | 只要拷问本身 | `grilling` |
| 规划 | 术语含糊、记录 ADR、维护术语表 | `domain-modeling` |
| 规划 | 调研一个问题，产出带引用的调研页 | `research` |
| 规划 | 做不了决定，要给别人发问卷 | `to-questionnaire` |
| 规划 | 把工作流需求拷问成 spec（本工作区） | `loop-me` |
| 规划 | 跨多个会话的大型、方向不清的项目（范围清楚的功能不用） | `wayfinder` |
| 规划 | 处理别人提的 issue、bug 报告、外部 PR（`to-tickets` 产出的不 triage） | `triage` |
| 设计 | 把当前对话整理成 spec，并生成架构页 | `to-spec` |
| 设计 | 把 spec 拆成 ticket / Issue | `to-tickets` |
| 设计 | 只要模块的架构钻取页 | `arch-design` |
| 设计 | 只要基于架构页的 Issue 切片页 | `issue-design` |
| 设计 | 设计某个模块的接口、深模块、seam | `codebase-design` |
| 设计 | 找架构改进点，让代码更易于 agent 操作 | `improve-codebase-architecture` |
| 构建 | 先写测试再实现、red-green-refactor | `tdd` |
| 构建 | 实现一张 ticket 或一段明确的工作 | `implement` |
| 构建 | 按 spec 和全部 ticket 一次性实现（并行子 agent） | `implement-spec` |
| 构建 | 用一次性代码回答一个设计问题（状态模型、UI 长相） | `prototype` |
| 构建 | 东西坏了、报错、测试挂、变慢、偶发 flake | `diagnosing-bugs` |
| 构建 | 一个会话内用子 agent 推进长期目标 | `chief-of-staff` |
| 交付 | 按规范与 spec 评审一段改动 | `code-review` |
| 交付 | 按 Conventional Commits 暂存并提交改动 | `git-commit` |
| 交付 | 写 PR 正文 | `pr` |
| 交付 | 会话复盘，改进 agent 环境 | `retro` |
| 配置 | 配 pre-commit（Husky、lint-staged） | `setup-pre-commit` |
| 配置 | 阻止危险 git 命令的 Claude Code hook | `git-guardrails-claude-code` |
| 配置 | TS 仓库用 dependency-cruiser 划深模块 | `setup-ts-deep-modules` |
| 配置 | 测试里的 `as` 换成 shoehorn | `migrate-to-shoehorn` |
| 配置 | 课程练习目录脚手架 | `scaffold-exercises` |
| 配置 | 只有人能做的步骤：开基础设施、配凭据或 CI secret、点第三方后台 | `wizard` |
| 会话 | 把工作交给另一个 agent、目录或同事 | `handoff` |
| 会话 | 交给后台 agent 立即接着做 | `claude-handoff` |
| 会话 | 上一条回复没看懂，要重讲 | `wait-what` |

不在本 skill 的需求：幻灯片 / PPT / 展示页用 `visual-explainer`；写作与学习用 `write`；只写或重建持久文档用 `project-docs`；普通解释用 `answer-me-with-html`。

判断规则：

- 看用户要的**产出**，不看用词：要逐条结论的评审走 `code-review`，要给人看的评审页走 `visual-explainer`。
- 两行都像时选更具体的，回复里一句话说明为何没选另一个。
- 仍分不清且选错代价大（会写文件、发到 tracker、改 git 历史）时，问一个问题，最多 3 个候选；代价小就直接选。
- 一句话里有多个任务时按依赖串起来（如 `grill-with-docs` → `to-spec` → `to-tickets`），每段结束说明下一段，再继续。

## 2. 执行 mode

1. 读 `${CLAUDE_SKILL_DIR}/<mode>/MODE.md`（没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录），完整照它执行，不要只看摘要。
2. 在 `MODE.md` 里：
   - 相对路径、`<skill>` 和 `${CLAUDE_SKILL_DIR}` 都指 mode 目录 `${CLAUDE_SKILL_DIR}/<mode>`；
   - `$ARGUMENTS` 指需求部分；
   - frontmatter 只是元数据，`disable-model-invocation` 之类的字段不用理会。
3. mode 写着 “call the Skill tool with "dev" and args "X"” 时，直接读 `${CLAUDE_SKILL_DIR}/X/MODE.md` 并照做，不必再经过本文件；写着 `"write"` 的同理，调用 `write` skill（或读它目录下的 `X/MODE.md`）。交给子 agent 时，把 `MODE.md` 的绝对路径一并给它。
4. 文中的 `/dev X`、`/write X` 是用户可以直接输入的命令。
5. 不用远程 issue tracker，也没有配置步骤：mode 提到 issue tracker、issue、标签、评论、关闭时，按 [references/local-tracker.md](references/local-tracker.md) 落到 `docs/` 下的文件；读术语表和 ADR 按 [references/domain-docs.md](references/domain-docs.md)。

## 可视化回复

回复由所执行的 mode 负责（它们都通过 `answer-me-with-html` 出页面）。本文件自己只在两种情况下回复：

- 问用户选哪个 mode：用 `answer-me-with-html` 的 `ask` 面板，候选不超过 3 个，每个写一句“它会产出什么”。
- 串联多个 mode 时报进度：一行文字写“第 N 段，共 M 段：<mode>”。

Shape：`ask` 面板列候选 mode；串联时用 `flow` 画出整条路线，并用 `*` 标出当前段。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
