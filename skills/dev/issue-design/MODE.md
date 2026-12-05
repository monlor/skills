---
name: issue-design
description: 基于 arch-design 已生成的架构设计，把一个功能拆成后续可逐张实现的 to-tickets 式纵向切片 Issue，并做成可逐层查看的单页：总览顺序与依赖、全部 Issue 完整正文、每张 Issue 的切片设计图（引用架构目录，标出新增 / 修改 / 复用的接口、领域模型、数据表及红黄契约缺口）、当前可认领的 Issue；拆分后自动核对设计覆盖与本地代码，先列大纲经用户确认再生成；可选写出每张 Issue 的 markdown。Use when 用户要求拆 issue、做 issue 设计、整理实施切片、看任务依赖，或把已有 issues 做成可浏览的页。必须先有 arch-design 的架构 spec；没有时先让用户执行 arch-design。不用于架构泳道与技术设计本身（那是 arch-design）。
---

# Issue 设计页

**前置条件：arch-design 的设计结果。** Issue 的设计图只引用架构目录中的接口、领域模型、数据表和步骤，本 skill 不自行定义它们。找不到架构 spec 时停止，提示用户先执行 arch-design 生成设计，不产出纯文本 Issue；构建脚本同样拒绝。

默认目录约定（`project-docs` 布局）：

```text
docs/
├── features/<feature>/
│   ├── design.html                     # arch-design 生成的架构页
│   └── issues.html                     # 本 skill 生成的 Issue 页；本地 tracker 就是它
└── src/features/<feature>/
    ├── design/
    │   └── architecture.spec.mjs
    └── issues/
        └── issue-design.spec.mjs       # 本 skill 的 spec（唯一事实来源）
```

产出一份 spec 和由它生成的单文件 HTML，不写 Markdown 文件。每张 Issue 的 Markdown 正文只嵌在页面里，供复制到远程 tracker（GitHub、GitLab）。读者按层看：

1. **总览**：按阶段的顺序链 + 依赖看板；点击 Issue 在底部展开完整正文。
2. **全部 Issue**：按编号列出每张 Issue 的完整内容，可整体复制到远程 tracker。
3. **核对**：架构步骤覆盖表，以及自有元素的交付与代码现状表。
4. **单张 Issue**：to-tickets 模板（要构建什么、Blocked by、Status、验收复选框）+ **切片设计图**：沿用 arch-design 的分层画布，元素引用架构目录并标 `新增 / 修改 / 复用`，连线显示交互字段，架构里的红黄缺口一并带入；页签给出接口、领域模型、数据表定义和 Markdown。

viewer 与校验脚本已写好，不改模板。`<skill>` 指本 skill 所在目录。

## 步骤

1. **确认架构设计已存在。** 找到 arch-design 的架构 spec（默认 `docs/src/features/<feature>/design/architecture.spec.mjs`，也可以在别处，由 `meta.design` 指定）和同级的 `design.html`。都不存在时停止，告诉用户先执行 arch-design；只有 spec 没有 HTML，或 HTML 版本落后时，提示用户用 arch-design 重新构建。架构缺少本次 Issue 需要的接口、表或步骤时，同样先回 arch-design 补设计，再继续。完成标准：架构 spec 能读取，`design.html` 的版本与 spec 一致。

2. **定范围与来源。** 读 feature spec（`docs/src/features/<feature>/spec.mjs`）、架构 spec、链接的 ADR（`docs/adr/`）和远程 tracker 上已有的 issue。按项目指令文件（AGENTS.md / CLAUDE.md）的方式核对相关代码与可复用能力。列出要交付的业务行为和挡住它们的未决决定。目标 spec 已存在时先读，读出 `meta.version` 与 `meta.changes`。完成标准：每个来源 Issue 有对应切片，或写明不收录的原因；未决决定不写成切片。

3. **拆分并写草稿 spec。** 按 [内容模型](references/content-model.md) 的拆分原则，把架构中的业务流程拆成 Issue：**一张 Issue 是一个能独立实现、能独立验证的功能**，通常覆盖一条业务流程或其中一段完整分支，不按步骤、接口、表或技术层拆细；单独完成后无法验证的部分并入第一个使用它的功能。标出阻塞边；宽重构按 expand–contract 排序。按 [spec 格式](references/spec-format.md) 直接写 `docs/src/features/<feature>/issues/issue-design.spec.mjs` 作为草稿：`meta.design` 写架构 spec 相对本文件的路径（放在默认位置时可省略）；每张 Issue 用 `arch` 指向它覆盖的架构步骤，`design.fromArch: true` 合成设计图，用 `New / Mod` 标出本 Issue 新建或修改的元素，用 `omit` 去掉带入但不涉及的元素；架构步骤未覆盖的部分手写 `design.elements / links`。契约缺口用结构化 `issues` 落在元素或连线上。本阶段只用 `--check` / `--outline`，不生成 HTML。完成标准：每张 Issue 都有设计图且至少一个 `new` / `modify` 元素；每条验收带 `check`。

4. **自动核对设计与代码，再修正拆分。** 两项都做完才能进入下一步：
   - **设计核对**：`node <skill>/scripts/build.mjs <spec.mjs> --outline` 自动检查：每个开放的架构步骤是否被 Issue 覆盖；每个自有元素（领域模型、数据表、本模块与适配层接口）是否有 Issue 交付；同一元素是否被多张 Issue 新增；用到别的 Issue 新增的元素时，是否在 `blockedBy` 里依赖它。核对会自动忽略两类范围：调整标灰（步骤 `off: true` 或整页 `status`）不要求覆盖；只出现在标灰步骤里，且步骤标题、说明或该元素目录的 `desc` / `notes` 写明「本期不实现 / 本期不做 / 本期不调用 / 本期禁用 / 本期不开放 / 未开放」的自有元素，不要求交付。除此之外本期不做的步骤或元素写进 `exclude` 并说明原因，不留空白。
   - **代码核对**：按项目指令文件（AGENTS.md / CLAUDE.md）规定的检索方式，逐个核对 Issue 涉及的自有元素在本地代码中的现状（Codebase Memory 图谱优先，覆盖不足时回退源码检索；元素多时可按模块派子 agent，交给它元素清单与已知的图谱状态）。结果写进 `review.code`：`exists` / `partial` / `absent` 加证据位置或检索范围；检索无结果只说明没找到，`evidence` 写清检索了哪些范围。然后按结果修正：代码已存在的改为 `modify` 或 `use`；代码缺失又没有 Issue 交付的，补 Issue 或写进 `exclude`。

   完成标准：`--outline` 退出码 0；没有未覆盖的开放步骤；每个警告都已修正，或写进 `exclude` 并说明原因。

5. **列出大纲，等用户确认。** 把 `--outline` 的输出（编号、标题、Blocked by、要构建什么、覆盖的架构步骤、新增 / 修改的元素，以及核对结论与未决决定）交给用户，问三件事：每张是否能独立实现、独立验证，粒度是否过细（需要合并）或过粗（需要拆开）；阻塞边是否只包含真正的前置；未覆盖或排除的部分是否合理。用户确认前不进入步骤 6，不生成 `issues.html`。用户要求调整时，改 spec 后回到步骤 4 重新核对，再给出新大纲。完成标准：用户明确确认当前大纲。

6. **更新版本，构建。** 新建写 `meta.version: 1` 和一条 `changes`；改已有 spec 时版本 +1 并把摘要插到 `changes` 最前；只重跑构建时不变。

   ```bash
   node <skill>/scripts/build.mjs <spec.mjs> [<out.html>]
   ```

   省略 `<out.html>` 时生成 `docs/features/<feature>/issues.html`。构建成功后运行 `project-docs` 的 `build` 更新 `docs/index.html`。Issue 状态、验收勾选和评论都改 spec 再重建，不另写文件。非零退出按 `error` 修正；`warn` 逐条处理。完成标准：退出码 0 且无警告，或剩余警告已逐条说明理由。

7. **浏览器核对。** 用本地 HTTP 打开 `<out.html>?check=1`（换查询参数避开缓存），等 `document.title` 变为 `CHECK OK` 或 `CHECK FAIL`，失败读 `window.__issueCheck.errors` 改 spec 后回到步骤 6。再截图检查 `#/all`、一张 `#/s/<id>`、`#/ready` 与 `#/review`：设计图元素不重叠、新增 / 修改 / 复用可分辨、红黄缺口可点开看依据、连线可看字段、架构链接指向 `design.html` 的正确步骤。完成标准：`__issueCheck.ok === true` 且截图检查通过；结构检查通过不代表契约齐备。

## 交付

报告 spec、HTML 的绝对路径，版本与本次变更摘要，Issue 数、决定数、可认领数和下一张 Frontier，设计覆盖与代码核对的结论（排除项及原因），构建与浏览器检查结果（通过、失败、未运行分开写），warn 的处理，以及各 Issue 上仍未闭合的红黄契约缺口。内容只改 spec。

最小示例：[`examples/slices.spec.mjs`](examples/slices.spec.mjs)（引用 [`examples/architecture.spec.mjs`](examples/architecture.spec.mjs)）。简写函数在 [`scripts/dsl.mjs`](scripts/dsl.mjs)。测试：`node --test <skill>/scripts/test-build.mjs`。

## 可视化回复

本 skill 的主产物是 `issues.html`。主产物是持久文档，由 `project-docs` 汇总到 `docs/index.html`。除主产物外，给用户的每条回复（大纲确认、核对结论、交付报告）都用 `answer-me-with-html` skill 生成临时页面：调用 Skill 工具 "answer-me-with-html" 并按它执行，用 `-o "$HOME/.agent-html/$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")/$(date +%Y%m%d-%H%M%S)-<slug>.html"` 写到项目外，终端只回复核心结论与页面链接。不在项目里写 `.md` 文件。交付报告页用表格列出构建与浏览器检查结果（通过、失败、未运行），用 callout 列出红黄缺口，并链接主产物。需要用户确认时，每个问题用一个 `ask` 面板。

被其他 skill 调用时，由调用方负责回复。未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
