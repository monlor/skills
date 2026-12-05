---
name: arch-design
description: 把模块的技术设计做成可逐层钻取的单页架构图：总体业务流 → 业务泳道图 → 每个步骤的技术设计图（调用方、本模块接口、领域模型、数据表、适配层、外部接口及其交互数据），附设计目录（领域模型、接口、数据表、状态机）与数据流向读写矩阵。Use when 用户要求展示、梳理或可视化某个模块的技术架构设计、按业务流拆解设计细节、或把设计文档（design.md、spec.md、ADR、接口文档）转成可浏览的架构页。
---

# 架构设计钻取页

默认目录约定（`project-docs` 布局：源文件在 `docs/src/`，页面在 `docs/`）：

```text
docs/
├── index.html                          # project-docs 生成的文档总览
├── features/<feature>/
│   ├── spec.html                       # 需求 spec
│   ├── design.html                     # 本 skill 生成的架构页
│   └── issues.html                     # issue-design 生成的实施切片页
└── src/features/<feature>/
    ├── spec.mjs
    ├── design/                         # 本 skill 的 spec 与可拆分 .mjs 模块
    │   └── architecture.spec.mjs
    └── issues/
        └── issue-design.spec.mjs
```

产出一份 spec（内容）和由它生成的单文件 HTML。spec 和模块收在 `docs/src/features/<feature>/design/`，页面在 `docs/features/<feature>/design.html`，这样设计源码与可交付页面始终分开。不写 Markdown 设计文档。读者先看懂全部业务流程，再逐层挖到每个细节：

1. **总体业务流**：所有业务流程及其步骤索引，点击直达；分支与先后由泳道连线表达。
2. **业务泳道图**：一条流程按参与方分泳道；点击连线看步骤间交互数据。
3. **步骤技术设计**（页面底部展开）：设计图显示本步骤涉及的接口、领域模型、数据表、外部系统及其交互；点击元素看定义，点击连线看请求 / 响应字段；下方页签列出完整领域模型、接口、数据表、状态机。

内容分两部分：**设计目录**（catalog：参与方、领域模型、数据表、接口、状态机，各定义一次）和**页面**（步骤只引用目录项）。同一接口或表在所有步骤里保持一致，目录页自动列出“用于哪些步骤”。viewer 与校验脚本已写好，不改模板。

`<skill>` 指本 skill 所在目录。

## 步骤

1. **定范围与来源，识别交互缺口。** spec 入口放 `docs/src/features/<feature>/design/architecture.spec.mjs`，内容按目录与业务阶段拆到同级 `design/` 下的模块；HTML 默认输出 `docs/features/<feature>/design.html`。输出目录只由 spec 路径推断，`meta.source` 是文档出处，不改变目录。目标已存在时先看内容，读出 `meta.version` 与 `meta.changes`，不覆盖他人产物。读取设计文档（项目内优先读 `docs/src/` 的 `.mjs`：`features/<feature>/spec.mjs`、术语表、ADR）、Spec、接口附件、外部 API 文档和链接的 ADR；描述真实代码时按项目指令文件（AGENTS.md / CLAUDE.md）规定的检索方式核对源码。按 [内容模型](references/content-model.md) 的交互核对要求，对照本设计需要的数据与外部系统、内部其他模块提供的契约，第一阶段就记录字段、函数、接口与语义缺口，核实缺失标红、无法确认标黄；每项保留证据位置或未确认原因。完成标准：全部业务流程（含未开放能力）、参与方、接口、领域对象、数据表、状态机有出处；每条跨边界交互有核对结果或明确的待核实原因。

2. **建设计目录。** 按 [spec 格式](references/spec-format.md) 写 catalog。接口字段多时可派子 agent 按格式从文档抽取（每个外部系统或模块一个文件），抽取后核对 id 与字段数。完成标准：表有全部列与约束；接口有请求、响应与备注；领域对象有属性、行为与规则；缺失字段、函数及拟新增契约在备注区分，保留证据，不补猜测。

3. **写页面。** 按 [内容模型](references/content-model.md) 写全景三页和每条业务流。未开放能力留在所属流程的真实位置，使用 `off: true` 置灰并说明原因，不另设“未开放 / 后续能力”菜单或收纳页。每个步骤的 `design` 引用目录项并用 `links` 画出它们之间的交互；表引用写读写方式与本步骤字段，领域引用写调用的行为；交互缺口用结构化 `issues` 落在实际依赖的节点或连线上，直接显示红黄文字徽标、连线 / 箭头颜色；不只放在备注或单独缺口菜单中。灰色节点中的问题徽标仍保留红黄颜色。完成标准：目录全部落到具体业务步骤；未开放分支与缺口能在流程中定位，红黄混合问题保留两类数量及详情。

4. **更新设计版本，再构建并校验。** 新建写 `meta.version: 1` 和一条 `changes`。改已有设计时，在构建前把 `meta.version` 加 1，并把本次变更摘要插到 `meta.changes` 最前（字段见 [spec 格式](references/spec-format.md)）。内容未改、只重跑构建时版本保持不变。

   ```bash
   node <skill>/scripts/build.mjs <spec.mjs> [<out.html>]
   ```

   省略 `<out.html>` 时生成 `docs/features/<feature>/design.html`（spec 不在 `docs/src/` 下时为 feature 根目录）。构建成功后运行 `project-docs` 的 `build`，更新 `docs/index.html`；也可以直接用 `project-docs build` 一次构建全部页面。

   非零退出时按 `error` 行修正后重跑；`warn` 行逐条处理。完成标准：退出码 0 且无警告，或剩余警告已逐条说明理由。

5. **浏览器验证与交互复核。** 用本地 HTTP 服务打开 `<out.html>?check=1`（加不同查询参数避免缓存），等 `document.title` 变为 `CHECK OK` 或 `CHECK FAIL`，读取 `window.__archCheck.errors` 修正后回到步骤 4。再打开 `#/<页面>/<步骤>` 截图检查：设计图标签不压元素、点击连线出现字段表、页签内容完整、未开放步骤在流程内呈灰色且可查看设计，已确认缺失标红、待核实标黄，点击节点 / 连线能看到具体问题与依据。包含总览跳转节点、无 design 步骤、无字段或无 label 连线及灰色节点的检查；图例明确灰色、红色、黄色语义。沿最终 HTML 的跨边界连线，按内容模型逐条回查来源契约与第一阶段的缺口，补上绘图时新增或漏标的交互；改 spec 后重新构建并验证。完成标准：`__archCheck.ok === true`、截图检查通过，且每条跨边界交互已复核或明确标记待核实，发现的问题在节点或线上标记且证据可达；结构检查通过不代表契约齐备或业务可执行。viewer 唯一的外部依赖是从 jsDelivr 加载 Mermaid（版本固定在 `assets/viewer.html` 的 `MERMAID_URL`）；离线时泳道图、设计图、目录卡片仍可用，状态机与 ER 总图无法渲染，如实报告。

## 交付

报告 HTML 与 spec 的绝对路径、设计版本与本次变更摘要、页面 / 步骤 / 技术设计数、目录各类数量、构建与浏览器检查结果（通过、失败、未运行分开写），以及发现的来源文档冲突与交互缺口（区分已确认缺失与待核实，给出受影响步骤和待补契约）。HTML 头部注释写有更新命令；内容只改 spec，HTML 视为生成物。

最小示例：[`examples/order.spec.mjs`](examples/order.spec.mjs)。红黄标记示例：[`examples/interaction-gaps.spec.mjs`](examples/interaction-gaps.spec.mjs)；其契约问题均为演示假设，不代表真实服务结论。简写函数在 [`scripts/dsl.mjs`](scripts/dsl.mjs)，spec 可直接 `import` 它；内容多时把目录、各业务阶段拆成独立模块再在入口合并。

## 可视化回复

本 skill 的主产物是 `design.html`。主产物是持久文档，由 `project-docs` 汇总到 `docs/index.html`。除主产物外，给用户的每条回复（大纲确认、核对结论、交付报告）都用 `answer-me-with-html` skill 生成临时页面：调用 Skill 工具 "answer-me-with-html" 并按它执行，用 `-o "$HOME/.agent-html/$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")/$(date +%Y%m%d-%H%M%S)-<slug>.html"` 写到项目外，终端只回复核心结论与页面链接。不在项目里写 `.md` 文件。交付报告页用表格列出构建与浏览器检查结果（通过、失败、未运行），用 callout 列出红黄缺口，并链接主产物。需要用户确认时，每个问题用一个 `ask` 面板。

被其他 skill 调用时，由调用方负责回复。未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
