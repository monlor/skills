# spec 格式

spec 为 `.mjs`（`export default`）或同结构 `.json`。`.mjs` 可拆模块再合并，并可 `import` [`scripts/dsl.mjs`](../scripts/dsl.mjs)：`a/d/t/p` 生成引用，`New/Mod/Use` 生成带 `change` 的元素，`L` 生成连线。示例见 [`examples/slices.spec.mjs`](../examples/slices.spec.mjs)。

## 顶层

```js
export default {
  meta: {
    title: "通知偏好", feature: "notify-pref", source: "docs/src/features/notify-pref/spec.mjs",
    design: "../design/architecture.spec.mjs",   // arch-design 的架构 spec，相对本文件；省略时查找 <feature>/design/architecture.spec.mjs
    version: 2,                                   // 新建为 1，每次改 spec +1
    changes: [{ version: 2, summary: "拆出摘要邮件" }, { version: 1, summary: "初稿" }], // 新的在前
  },
  decisions: [Decision],
  slices: [Slice],
  exclude: [{ target: "payout/p13", reason: "下期交付" }, { target: "api:wallet.createPooling", reason: "已由 Payment 承接" }], // 本期不覆盖的架构步骤（<page>/<step>）或自有元素（kind:id）
  review: {                                       // 代码核对结果
    checkedAt: "2026-10-14", scope: "server/ 下 wallet 包与迁移脚本",
    code: [{ ref: "table:wallet_instance", status: "absent", evidence: "Codebase Memory search_graph 与 rg 迁移目录均无结果" }], // status: exists | partial | absent
  },
};
```

架构 spec 是必需输入：找不到、读取失败，或不是 arch-design spec（缺 `meta.self`、`catalog`、`pages`）时，构建立即退出 1，并提示先执行 arch-design。架构 spec 可以放在任何位置，用 `meta.design` 指定即可。

输出目录由 spec 路径推断：`design/`、`issues/` 的上一级；位于 `docs/src/` 下时，页面写到 `docs/` 下对应位置。`meta.source` 只做展示。版本规则同 arch-design：`changes` 非空、版本严格递减、首条等于 `meta.version`。

## Decision

```js
{ id: "default-channel", text: "默认渠道未决定", status: "open", source: "features/notify-pref/spec § 未决", answer: "定为站内信" } // status: open | decided；decided 时写 answer
```

## Slice

```js
{
  id: "02-save-preference",          // <NN>-<slug>，NN 为 n 的两位补零
  n: 2, title: "保存通知偏好", phase: "设置",
  outcome: "用户切换开关后刷新，仍看到刚保存的值",   // 要构建什么
  status: "ready-for-agent",          // needs-triage | needs-info | ready-for-agent | ready-for-human | wontfix
  completion: "not-started",          // 可省略；not-started | partial | complete | blocked；complete 优先于 status，不必改 status
  parent: "01-preference-page",
  blockedBy: ["01-preference-page", "decision:default-channel"],
  scopeIn: ["…"], scopeOut: ["…"],
  acceptance: [{ text: "刷新后开关一致", check: "切换后刷新设置页", done: false }],
  comments: [{ date: "2026-10-15", author: "agent", text: "…" }],   // 可选：对话记录，新的在后
  constraints: ["…"], reads: ["features/notify-pref/spec § 保存"],
  arch: [{ page: "notify", step: "save-pref" }],   // 覆盖的架构步骤；单个可写对象；step 可省略
  issues: [Issue],                    // 可选：Issue 层面的契约缺口
  design: Design,
  source: "…",                        // 可选：原始出处
}
```

## Design

```js
{
  summary: "一句话",
  fromArch: true,                     // 先合并 arch 中各步骤设计图的元素、连线与规则（元素默认 use）
  omit: ["module:user"],             // 去掉架构步骤带入、但本切片不涉及的元素及其连线
  elements: [                         // 再按 ref 覆盖或追加；与 arch-design 的 Design.elements 同构
    New("api:notify.savePreference"),
    New("domain:NotificationPreference", { use: ["change"] }),
    Mod("table:notify_preference", { mode: "W", fields: ["digest"], note: "新增 digest 列" }),
    Use("api:mailer.send", { issues: [Issue] }),
    { ref: "module:user", col: "caller" },
  ],
  links: [{ from: "module:user", to: "api:notify.savePreference", label: "email, inbox", ref, data, note, dash, issues }],
  rules: [{ text, level }],          // key / rule / risk / gap
}
```

- 元素字段：`ref`（`api: / domain: / table: / module: / state:` + 架构目录 id）、`change`（`new` / `modify` / `use`，缺省 `use`）、`mode`（表：`R/W/RW`）、`fields`（表列）、`use`（领域行为）、`col`（指定层）、`note`、`issues`。覆盖同一 ref 时 `use / fields / issues` 合并，读写方式不同则合并为 `RW`。
- `links` 两端必须是本设计图中的元素。交互数据按 `data` → `ref` → 指向接口取请求 → 从接口出发取响应。
- 没有 `design` 但有 `arch` 时等同 `{ fromArch: true }`。两者都没有时报错：每张 Issue 都必须有基于架构的设计图。

## Issue（契约缺口）

```js
{ status: "missing" | "unverified", text: "调用方 → 提供方：缺什么、影响、待补契约", source: "证据位置与已核对范围" }
```

格式与 arch-design 相同，三个字段必填。

## 核对

构建时自动做：

- **设计覆盖**：架构中业务流程页（无 `kind`）里带 `design` 的步骤，要么被某张 Issue 的 `arch` 覆盖（只写 `page` 时覆盖整页），要么写进 `exclude`。调整标灰（`off` 或整页 `status`）的步骤自动忽略，不要求覆盖，也不要再写 `exclude`。
- **交付**：自有元素指领域模型、数据表，以及 owner 为 `kind: "self"` 模块的接口。每个自有元素要么由 Issue 新增或修改，要么代码核对为 `exists`，要么写进 `exclude`。只出现在标灰步骤中，且步骤的标题、`sub`、`summary`、`rules`、元素 `note`，或该元素目录的 `desc` / `notes` 含「本期不实现」「本期不做」「本期不调用」「本期禁用」「本期不开放」或「未开放」的自有元素自动排除。同一元素只要还出现在开放步骤里，就仍然要求交付。
- **顺序**：同一元素只能有一张 Issue 标 `new`；其他 Issue 修改或复用它时，`blockedBy` 必须直接或间接包含那张。
- **代码**：Issue 涉及的每个自有元素都要有 `review.code` 记录；标 `new` 的元素代码已存在，或代码缺失却无人交付时报警告。

## 校验

```bash
node <skill>/scripts/build.mjs <spec.mjs> [<out.html>]
node <skill>/scripts/build.mjs <spec.mjs> --check
node <skill>/scripts/build.mjs <spec.mjs> --outline   # 打印给用户确认的大纲与核对结论，不写文件
```

参数错误退出码 2；有 error 退出码 1；`--check` 不写文件。

error：找不到架构 spec 或它不是 arch-design spec（提示先执行 arch-design）；缺 `meta.title / feature / version / changes` 或版本不一致；切片没有设计图；同一元素被多张 Issue 新增，或修改 / 复用方未依赖新增方；`exclude` 目标不存在或缺原因；`review.code` 状态非法、缺证据或重复；切片缺 `id / n / title / outcome / status`，`id` 不符合 `<NN>-<slug>`，`id` 或 `n` 重复；`status`、`completion`、决定 `status` 非法；`acceptance` 为空或 `text / check` 空白、`done` 非布尔；`parent` 或 `blockedBy` 不存在、指向自己或成环；`arch` 页面或步骤不存在；设计图引用不存在、`change / mode / col / level` 非法、连线端点不在设计图中；`issues` 格式错误。

warn：开放的架构步骤未被覆盖；自有元素无 Issue 交付且未核对；Issue 涉及的自有元素缺代码核对；代码已存在却标新增；代码缺失却无人交付；`omit` 目标不在设计图中；输出旁边没有 `design.html`，或它的版本与架构 spec 不一致；设计图没有 `new` / `modify` 元素；表字段或领域行为不在目录中；`scopeIn` 与 `scopeOut` 都空；`completion: blocked` 但无 `blockedBy`；父已完成而子未完成；层任务词且 `outcome` 过短；`id` 前两位与 `n` 不符；`decided` 决定无 `answer`。

## Markdown 正文

不写 Markdown 文件。HTML 嵌入每张 Issue 的 Markdown 正文，可在 Issue 的 Markdown 页签或“复制 Markdown”按钮取用，用于发布到远程 tracker。

## 路由与检查

`#/`、`#/all`、`#/s/<id>`、`#/ready`、`#/review`、`#/d/<id>`。`?check=1` 渲染全部页面和每张设计图，核对元素与连线数量、验收、Markdown、目录嵌入、Frontier，结果写入 `window.__issueCheck` 与 `document.title`。页面不加载外部脚本。
