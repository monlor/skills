---
name: project-docs
description: 维护项目的可视化文档：结构化的持久文档源文件是 docs/src/ 下的 .mjs，构建成 docs/ 下的单页 HTML；叙述型文档（ADR、调研、不做的事）直接写成 docs/ 下的 am 页，不需要 .mjs；并生成可纵观全部文档的 docs/index.html；临时页面（计划、评审、诊断、提问轮次、handoff）统一放 ~/.agent-html/<project>/。项目里不写 Markdown 文档。Use when 任何 skill 要写或改项目文档（术语表、ADR、spec、架构设计、Issue、调研、编码规范、路线图等），要更新或查看文档总览，要判断一份产出放项目里还是放临时目录，或要清理临时页面。
---

# 项目文档：万物 HTML

项目里的文档有两种写法：结构化文档写 `.mjs` 源文件再构建成 `.html`；叙述型文档直接写成 `.html`（`answer-me-with-html` 页），不需要 `.mjs`。不写 `.md` 文档。

`<skill>` 指本 skill 所在目录。

## 0. 选写法：要不要 .mjs

判断标准：agent 要不要反复读写其中的字段。

| 写法 | 适用 | 文档 |
|---|---|---|
| `.mjs` 源文件 + 构建 | 有结构化数据，会被查询或改写 | `glossary`、`standards`、`map`、`spec`、`design`、`issues`、`workflow`、`questionnaire`、`report`（分诊，状态会变） |
| 直接写 am 页到 `docs/` | 写一次、很少再改的叙述 | `adr`、`research`、`out-of-scope`、`note`、`learning-record` |

两种写法的文档都进 `docs/index.html`。`.mjs` 是源文件，HTML 是生成物，不手改；手写 am 页自带源草稿，用 `am patch` 改单个面板。

## 1. 先分：持久还是临时

| 产出 | 判断 | 位置 |
|---|---|---|
| **持久** | 代表项目当前的事实或决定，以后的会话、同事或 agent 还要再读：术语表、ADR、spec、架构设计、Issue、调研结论、编码规范、路线图、不做的事 | 源文件 `docs/src/<id>.mjs`，页面 `docs/<id>.html`，汇总到 `docs/index.html` |
| **临时** | 只服务当前会话或一次决定：计划、方案对比、提问轮次、代码评审、诊断过程、handoff、retro 报告、PR 讲解、大纲确认、进度汇报 | `~/.agent-html/<project>/<时间>-<slug>.html`，不进项目 |

拿不准时按“下个月还会有人打开它吗”判断：会，就持久。临时页面里形成的结论要落到持久文档：计划定下的决定写 ADR 或 spec，评审发现的规范写进编码规范。

## 2. 持久文档的布局

```text
docs/
├── index.html                    # 总览：全部文档的入口，生成物
├── glossary.html                 # 或 glossary/<context>.html（多上下文）
├── adr/0001-<slug>.html          # 叙述型：手写 am 页，没有 .mjs
├── standards.html                # 编码规范
├── agents/<topic>.html           # 可选：本项目给 agent 的额外约定
├── triage/NNNN-<slug>.html       # 分诊队列：外来的 bug 报告与需求
├── features/<feature>/
│   ├── spec.html                 # 需求 spec
│   ├── design.html               # arch-design 架构钻取页
│   └── issues.html               # issue-design 实施切片页（本地 tracker 就是它）
├── research/<slug>.html          # 叙述型：手写 am 页
├── maps/<effort>.html            # wayfinder 路线图
├── out-of-scope/<concept>.html   # 叙述型：手写 am 页
├── <其他手写 html>               # 如 teach 的课程页，总览自动收录
└── src/                          # 全部 .mjs 源文件，路径与页面一一对应
    ├── glossary.mjs
    └── features/<feature>/
        ├── spec.mjs
        ├── design/architecture.spec.mjs    # arch-design spec，可拆多个模块
        └── issues/issue-design.spec.mjs    # issue-design spec
```

文档 id 是源文件相对 `docs/src/` 去掉 `.mjs` 的路径，例如 `adr/0001-event-sourcing`、`features/checkout/spec`。

## 3. 写源文件

一般文档的 `.mjs` 默认导出一个对象：结构化元信息加 `answer-me-with-html` 草稿正文。各类型的路径、必填字段和 `data` 结构见 [源文件格式](references/source-format.md)，写之前先读。

```js
export default {
  kind: "adr",                       // 类型，决定总览分组与自动面板
  title: "订单使用事件溯源",
  summary: "写模型改为事件溯源，读模型异步投影",   // 总览中的一句话
  status: "accepted",                // 可选，类型自带取值
  date: "2026-10-14",
  links: ["glossary", "features/checkout/design"], // 相关文档 id，页面自动生成链接
  data: {},                          // 可选，类型专属的结构化数据（术语、来源、规则、决策票）
  body: `## 背景
...
## 决定
...`,                                // am 草稿正文：从 ## 面板开始，不写 frontmatter
};
```

- `body` 用 `answer-me-with-html` 的组件写（`flow`、`sequence`、`er`、`tree`、表格、`callout`）；语法按该 skill 的格式说明，`am help <组件>` 查看。
- 架构设计与 Issue 不用这个格式：按 `arch-design`、`issue-design` 各自的 spec 格式写到上面布局里的位置，构建交给本 skill。
- 被其他源文件 `import` 的辅助模块不导出 `kind`，不会单独成页。
- 读文档时读 `.mjs`：术语查 `docs/src/glossary.mjs` 的 `data.terms`，规范查 `docs/src/standards.mjs` 的 `data.rules`，不去解析 HTML。叙述型文档（ADR 等）没有 `.mjs`，直接读 `docs/adr/*.html` 里内嵌的源草稿（`#am-source`）。

### 叙述型文档：直接写 am 页

ADR、调研、不做的事、笔记不写 `.mjs`，用 `answer-me-with-html` 渲染到 `docs/` 下对应路径：

```bash
node <answer-me-with-html>/scripts/am.mjs render --no-open - -o docs/adr/0001-<slug>.html <<'AM_EOF'
---
title: 订单使用事件溯源
subtitle: 写模型改为事件溯源，读模型异步投影   # 总览中的一句话
kind: adr                                       # 必填：类型，决定总览分组与校验
status: accepted
date: 2026-10-14
links: glossary, features/checkout/design       # 可选：相关文档 id，逗号分隔
---
## 背景
...
AM_EOF
```

- 路径与 `status` 取值和 `.mjs` 文档相同：ADR 放 `docs/adr/NNNN-<slug>.html`，研究放 `docs/research/<slug>.html`，其余见 [源文件格式](references/source-format.md)。
- `kind`、`title`、`subtitle`、`status`、`date`、`links` 由 `build` / `check` 读取并校验；`data` 里的结构化字段在手写页里不可用，来源写成正文里的表格。
- `glossary`、`standards`、`map` 带结构化数据，写成手写页会报错。
- 没有“过期”概念：改文档就是重新渲染或 `am patch`，再运行 `build` 刷新总览。

## 4. 构建与校验

```bash
node <skill>/scripts/docs.mjs build      # 构建有改动的页面并重写 docs/index.html；--force 全部重建
node <skill>/scripts/docs.mjs check      # 只校验：源有错误或页面过期时退出 1，适合放进 CI 或 pre-commit
```

- 构建依赖同级安装的 `answer-me-with-html`、`arch-design`、`issue-design`（也可用 `AM_BIN`、`ARCH_DESIGN_BUILD`、`ISSUE_DESIGN_BUILD` 指定脚本路径）。
- 每次改完源文件都运行 `build`，再把源文件和页面一起提交。审阅改动看 `.mjs` 的 diff，HTML diff 不用细看。手写 am 页没有源文件，它的 HTML 就是提交物。
- `error` 逐条修正后重跑；`warn` 逐条处理或说明理由。完成标准：`check` 退出码 0。
- 构建脚本自身的测试：`node --test <skill>/scripts/test-docs.mjs`。
- 校验会拒绝 `docs/` 下的 `.md` 文件：迁移旧 Markdown 时，把内容写进对应 `.mjs`，构建成功后删除原文件。

## 5. 临时页面

临时页面直接用 `answer-me-with-html` 渲染到临时目录：

```bash
node <answer-me-with-html>/scripts/am.mjs render - -o "$(node <skill>/scripts/docs.mjs tmp <slug>)" <<'AM_EOF'
...
AM_EOF
```

没有本 skill 时用等价路径：`"$HOME/.agent-html/$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")/$(date +%Y%m%d-%H%M%S)-<slug>.html"`。`AGENT_HTML_HOME` 可改根目录。

- `node <skill>/scripts/docs.mjs tmp-list` 列出本项目的临时页面；handoff 或下一个会话可以从这里找到上一轮的计划。
- `node <skill>/scripts/docs.mjs tmp-clean --days 30 --dry-run` 预览清理；用户同意后去掉 `--dry-run`。

## 6. 例外

以下文件由工具或平台规定格式，继续用 Markdown，但不承载设计内容，只放指向 `docs/` 的链接：`AGENTS.md` / `CLAUDE.md`（agent 指令）、包或仓库的 `README.md`、课程脚手架要求的 `readme.md`、PR 正文。

## 7. 交付

报告改动的源文件与页面路径、`build` / `check` 结果（通过、失败、未运行分开写）以及处理过的警告。

## 可视化回复

给用户的每条回复都用 `answer-me-with-html` skill 生成临时页面（按第 5 节放到临时目录），终端只回复核心结论与页面链接。持久文档本身就是页面，回复页只放改动摘要和链接，不重复内容。

Shape：用 `tree` 标出新增（`+`）与修改（`~`）的文档，用表格列出构建与校验结果，附 `docs/index.html` 链接。

被其他 skill 调用时，由调用方负责回复。未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
