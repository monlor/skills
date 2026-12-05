# 源文件格式

所有一般文档共用这些字段；`data` 随类型变化。构建脚本 `scripts/docs.mjs` 按本文校验。

叙述型类型（`adr`、`research`、`out-of-scope`、`note`、`learning-record`）也可以不写 `.mjs`：直接把 am 页写进 `docs/` 的同一路径（把 `docs/src/x.mjs` 换成 `docs/x.html`），frontmatter 写 `kind`、`title`、`subtitle`（对应 `summary`）、`status`、`date`、`links`（逗号分隔）。没有 `data`，来源等写成正文表格。`glossary`、`standards`、`map` 不能这样写。

| 字段 | 必填 | 说明 |
|---|---|---|
| `kind` | 是 | 下表中的类型 |
| `title` | 是 | 页面标题与总览中的名称 |
| `summary` | 建议 | 一句话摘要，显示在总览和页面副标题 |
| `status` | 否 | 状态；带取值约束的类型见下表。总览把完成类状态显示为 ✓，进行中为 !，作废为 ✗ |
| `date` | 否 | `YYYY-MM-DD` |
| `links` | 否 | 相关文档 id 列表（`docs/src` 下去掉 `.mjs` 的路径）；架构页写 `features/<f>/design`，切片页写 `features/<f>/issues` |
| `data` | 视类型 | 结构化数据，构建时生成固定面板；agent 查询时读它 |
| `body` | 视类型 | `answer-me-with-html` 草稿：可以先写一段导语，然后从 `## 面板标题` 开始；不写 frontmatter |
| `template` | 否 | `doc`（默认，线性阅读）或 `sheet`（一屏总览；术语表、路线图、规范默认用它） |
| `lang` | 否 | 页面语言；默认按标题与摘要判断 |

`body` 与 `data` 至少有一个。页面末尾自动加“相关文档”与“← 文档总览”链接。

## 类型

| kind | 路径 | status 取值 | data |
|---|---|---|---|
| `agents` | `agents/<topic>.mjs` | — | 无；可选，正文写本项目给 agent 的额外约定（会覆盖 `dev` 的默认约定） |
| `glossary` | `glossary.mjs`；多上下文时 `glossary/<context>.mjs` | — | `terms: [{ term, meaning, avoid?: [], note? }]`，可选 `relations: ["A -> B: 关系"]`（flow 行） |
| `adr` | `adr/NNNN-<slug>.mjs`，编号递增 | `proposed` `accepted` `superseded` `deprecated` | 可选 `supersedes`、`supersededBy`（ADR id） |
| `standards` | `standards.mjs` | — | `rules: [{ id, rule, why, check? }]`；`check` 写自动检查方式，没有就留空 |
| `spec` | `features/<feature>/spec.mjs` | `draft` `ready` `building` `done` `dropped` | 可选 `tracker`（固定写 `local`） |
| `map` | `maps/<effort>.mjs` | — | `tickets: [{ id, title, type, status, blockedBy?: [], question, answer? }]`；`type` 为 `research` `prototype` `grilling` `task`，`status` 为 `open` `claimed` `resolved` |
| `research` | `research/<slug>.mjs` | — | `sources: [{ title, url, claim }]`，每条结论对应来源 |
| `out-of-scope` | `out-of-scope/<concept>.mjs` | — | 无；正文写不做的原因和曾经的请求 |
| `questionnaire` | `questionnaires/<slug>.mjs` | `open` `answered` | 无；问题写成 `ask` 面板，对方用页面的回复按钮交回答案 |
| `workflow` | `workflows/<slug>.mjs` | `draft` `active` | 无；流程用 `flow` 或 `sequence` |
| `mission` | `mission.mjs` | — | 无 |
| `resources` | `resources.mjs` | — | `sources: [{ title, url, why }]` |
| `learning-record` | `learning-records/NNNN-<slug>.mjs` | — | 无 |
| `report` | `triage/NNNN-<slug>.mjs`，编号递增 | `needs-triage` `needs-info` `ready-for-agent` `ready-for-human` `wontfix` | `category`（`bug` 或 `enhancement`），可选 `reporter`、`feature`（归属的 feature）、`comments: [{ date, author, text }]`；正文写原始报告、分诊笔记和 agent brief |
| `note` | 任意 | — | 无；其他类型都不合适时使用 |

`index` 是特殊类型：`docs/src/index.mjs` 只配置总览的 `title`、`summary`、`lang` 和放在最前面的额外面板 `body`，不单独成页。

## 架构设计与 Issue

不使用上面的字段，按各自 skill 的 spec 格式：

- 架构：`docs/src/features/<feature>/design/architecture.spec.mjs`，其余模块放同一个 `design/` 文件夹，页面为 `docs/features/<feature>/design.html`。
- Issue：`docs/src/features/<feature>/issues/issue-design.spec.mjs`，`meta.design` 省略时自动找 `../design/architecture.spec.mjs`，页面为 `docs/features/<feature>/issues.html`。
- spec 中引用 DSL 时 `import` 已安装 skill 的 `scripts/dsl.mjs` 绝对路径会随机器变化；在项目里优先不用 DSL，直接写对象字面量，或把 `dsl.mjs` 复制到 `docs/src/lib/dsl.mjs` 再相对引用。

## 示例

```js
// docs/src/glossary.mjs
export default {
  kind: "glossary",
  title: "订单领域术语表",
  summary: "下单、支付、履约环节的统一用语",
  data: {
    terms: [
      { term: "订单", meaning: "买家对一组商品的购买请求，提交后不可改商品", avoid: ["购物单"] },
      { term: "履约", meaning: "从支付成功到签收的全过程", avoid: ["发货流程"] },
    ],
    relations: ["订单 -> 履约: 支付成功后触发"],
  },
  links: ["adr/0001-event-sourced-orders"],
};
```

```js
// docs/src/maps/payments-migration.mjs
export default {
  kind: "map",
  title: "支付迁移路线图",
  summary: "从旧网关迁到新网关前需要做的决定",
  data: {
    tickets: [
      { id: "01", title: "新网关是否支持部分退款", type: "research", status: "resolved", question: "...", answer: "支持，需额外开通" },
      { id: "02", title: "灰度按商户还是按金额", type: "grilling", status: "open", blockedBy: ["01"], question: "..." },
    ],
  },
  body: `## 笔记
...
## 迷雾
还看不清的部分。`,
};
```
