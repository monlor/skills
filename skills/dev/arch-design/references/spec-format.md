# spec 格式

spec 为 `.mjs`（`export default`）或 `.json`。`.mjs` 可拆成多个模块再合并，并可 `import` [`scripts/dsl.mjs`](../scripts/dsl.mjs) 的简写函数（`a/d/t/p` 生成引用，`A/M/T/P/L` 生成元素与连线）减少重复，示例见 [`examples/order.spec.mjs`](../examples/order.spec.mjs)。下文片段中的标识符仅作格式示意。`build.mjs` 按下列规则校验：不符合报 `error`，内容薄弱或目录项未被引用报 `warn`。

## 顶层

```js
export default {
  meta: {
    title: "Wallet 技术架构（拟定）", self: "wallet", // self：本模块在 catalog.modules 中的 id
    version: 3,                                       // 设计版本：新建为 1，每次改这份设计 +1
    changes: [                                        // 新的在前；首条 version 等于 meta.version
      { version: 3, summary: "补齐付款回调字段" },
      { version: 2, summary: "加入未开放的批量付款分支" },
      { version: 1, summary: "付款主路径初稿" },
    ],
  },
  catalog: { modules, domain, tables, apis, states, diagrams },
  pages: [Page],
};
```

`meta.version` 为从 1 开始的整数。`meta.changes` 非空，每条有整数 `version` 与非空 `summary`；版本严格递减、不重复，首条等于 `meta.version`。只重跑构建、内容未改时版本与 `changes` 保持不变。页面侧栏显示当前版本和最新摘要。

## 目录（catalog）

```js
modules: [{ id: "payment", name: "Payment", kind: "module" }],      // actor / module / self / external
domain: [{
  id: "WalletMovement", name: "WalletMovement", type: "aggregate",   // aggregate / entity / value / service / policy / record / fact
  parent: "WalletInstance",                                          // 可选：所属聚合
  desc, attrs: [{ name, type, desc }], behaviors: [{ name, when, result }], rules: ["…"], source,
}],
tables: [{ id: "wallet_movement", desc, columns: [{ name, type, key, desc }], constraints: ["(a, b) 唯一"], source }],
apis: [{
  id: "cregis.payout", owner: "cregis",                              // owner 必须是 modules 中的 id
  kind: "http",                                                      // http / callback / contract / event
  name, method, path, auth, desc,
  request: [{ name, type, req, desc }], response: [{ name, type, desc }], // 事件与回调的载荷写在 request
  notes: ["…"], source,
}],
states: [{ id: "movement", title, diagram: `stateDiagram-v2 …`, rules: ["…"], source }],
maps: { domain: {                                                   // 可选：领域模型页顶部的聚合边界图（HTML，优先于 diagrams.domain）
  title, rows: [["WalletCreationQuota", "WalletProvisioningPlan", null]], // 每格放聚合或独立对象；带 parent 的实体自动嵌入所属聚合
  links: [{ from, to, label, dash }],                                // 可引用嵌入实体，连线落到其所属聚合
} },
diagrams: { table: { title, diagram } },                             // 可选：目录页顶部总图（Mermaid），如 ER 总图
```

接口按 owner 自动归层：owner 为 `meta.self` → 本模块接口；`adapter` → 适配层；其他 → 外部 / 协作。

## Page

```js
{
  id: "payout",               // 小写字母数字与连字符，不能为 c
  kind: undefined,            // 普通业务流；或 overview / context / dataflow
  group: "付款", title: "付款", status: "later", // 整条业务流未开放时使用；分组仍按业务，不按开放状态
  summary: "一句话", points: [{ text, level }], colWidth: 170,
  lanes: [{ id: "wallet", label: "Wallet" }],
  steps: [Step],
}
```

## Step

```js
{
  id: "p9", lane: "wallet", col: 8,  // col 省略时为上一步 + 1；同一泳道同一列只能有一个节点
  title: "认领 SUBMIT",               // ≤ 16 字，接口名放 sub
  sub: "submitApprovedPayment", kind: "decision", // action / decision / external / store / event
  off: true,                         // 置灰（未开放或禁用），保留点击；sub 说明状态，问题另用 issues
  issues: [{ status: "missing", text: "协作方未提供所需入口，阻断本步骤", source: "适用契约 v1 § 3" }],
  goto: "create-unit",               // 点击跳转到另一页面
  to: ["p10", { id: "p11", label: "signatures", ref: "api:wallet.submitApprovedPayment#request", dash: true }],
  design: Design,
}
```

## Design

```js
{
  summary: "一句话",
  elements: [
    "module:payment",                                   // 参与方
    "api:wallet.submitApprovedPayment",                 // 接口
    { ref: "domain:WalletMovement", use: ["authorizeSubmission"] }, // 调用的行为会在卡片高亮
    { ref: "table:wallet_movement", mode: "RW", fields: ["execution_disposition"] }, // 读写方式与字段
    { ref: "module:payment", col: "other" },            // 可选：指定层 caller / self / domain / table / adapter / other
  ],
  links: [{ from: "module:payment", to: "api:wallet.submitApprovedPayment", label: "signatures",
            ref: "api:…#response", data: [{ name, type, desc }], note: "…", dash: true }],
  rules: [{ text, level }],          // key / rule / risk / gap；交互缺口用 gap，写明所需契约、影响与证据
  rows: [{ title, head: [...], rows: [[...]] }],
  states: ["execution-gate"],        // 引用 catalog.states
  source: "features/order/spec § 2.5",
}
```

连线的交互数据按优先级取：`data` → `ref` → 指向接口取其请求 → 从接口出发取其响应。`links` 两端必须是本步骤 `elements` 中的元素。

## 节点与连线问题（issues）

`Step`、`Step.to` 中的对象、`Design.elements` 中的对象、`Design.links` 均可使用可选 `issues` 数组：

```js
const missing = {
  status: "missing", // 红：核对适用契约或源码后，确认字段、函数、接口缺失或存在阻断依赖的冲突
  text: "Payment → Ledger：缺少 reserve(amount, enterpriseId)，无法预留额度；需 Ledger 补齐入口",
  source: "LedgerContract.java:24-68；已核对全部额度入口",
};
const pending = {
  status: "unverified", // 黄：证据不足，或拟新增契约尚未由提供方承诺
  text: "网关响应的 operationId 是否可用于恢复查询尚无法确认；需提供方确认返回字段与查询入口",
  source: "网关接口文档 v2 § 付款；未取得查询接口及响应 schema",
};
// 以下分别示意四种挂载位置；相同问题可复用常量。
step.issues = [missing];
step.to = [{ id: "next", issues: [pending] }]; // 无 label 也显示问题标签
design.elements = [{ ref: "api:gateway.submit", issues: [missing, pending] }];
design.links = [{ from: "api:adapter.submit", to: "api:gateway.submit", issues: [pending] }];
```

每条问题的 `status`、`text`、`source` 必填；只允许 `missing` / `unverified`，空白文本与非数组报错。`text` 指明具体字段 / 函数 / 接口、依赖方、影响及待补内容；`source` 写证据位置与已核对范围，待核实时写已取得来源和未取得的证据。

渲染时节点显示红黄文字徽标，连线与箭头着色并显示问题标签；同处红黄并存时主强调色优先红，两类数量与全部详情均保留。业务步骤自动汇总其自身、出边、设计元素与设计连线的问题，点击后显示依据；元素 / 连线点击显示该实例的问题。总览 `goto` 节点有问题时先展开详情，再由“查看业务流程”进入流程。`off` 仅使节点主体置灰，问题徽标保留红黄颜色。

`elements[].issues` 只影响当前步骤中的引用，不能据此把目录项的全部调用标红。共用问题在各实际受影响引用中复用同一数据定义。旧 `rules.level: "gap"`、`links.note`、接口 `notes` 保持文本展示，不自动推断颜色；新核对出的缺口必须用 `issues` 在节点或线上显式标记。普通拟定设计、未开放状态本身不产生问题标记。

## 路由与检查

`#/<pageId>`、`#/<pageId>/<stepId>`（展开该步骤设计）、`#/c/<domain|api|table|state>/<id>`（目录页并定位）。`?check=1` 渲染全部页面、步骤设计、目录与 Mermaid，结果写入 `window.__archCheck` 和 `document.title`。

## Mermaid 写法要点

- `erDiagram` 关系标签用引号；属性名不含空格。
- `classDiagram` 泛型写 `~T~`；总图可只写 `class X { <<stereotype>> }`。
- `stateDiagram-v2` 状态名在一张图内唯一；两套同名状态拆成两个状态机条目。
- 标签文本中的 `;` `#` 改用全角字符。
