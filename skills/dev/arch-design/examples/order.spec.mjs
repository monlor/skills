// 最小示例：一个订单模块的“下单并扣款”流程。生成：
// node <skill>/scripts/build.mjs <skill>/examples/order.spec.mjs /tmp/order-architecture.html
import { a, d, t, p, A, P, M, T, L } from "../scripts/dsl.mjs";

const SRC = "docs/src/features/order/spec.mjs";

const catalog = {
  modules: [
    { id: "buyer", name: "买家", kind: "actor" },
    { id: "order", name: "Order", kind: "self" },
    { id: "adapter", name: "支付网关适配层", kind: "self" },
    { id: "gateway", name: "支付网关", kind: "external" },
  ],
  domain: [
    {
      id: "Order", name: "Order", type: "aggregate", desc: "一次下单与扣款结果",
      attrs: [{ name: "orderId", type: "String" }, { name: "amount", type: "Money" }, { name: "status", type: "Status", desc: "CREATED / PAID / FAILED" }],
      behaviors: [
        { name: "place", when: "金额合法、商品可售", result: "CREATED" },
        { name: "applyCharge", when: "网关返回可关联的扣款结果", result: "PAID 或 FAILED；重复结果不改版本" },
      ],
      rules: ["同一 idempotencyKey 只产生一个订单"], source: `${SRC} § 领域模型`,
    },
  ],
  tables: [
    {
      id: "orders", desc: "订单",
      columns: [{ name: "id", type: "bigint", key: "PK" }, { name: "idempotency_key", type: "string", key: "UK" }, { name: "amount", type: "decimal" }, { name: "status", type: "string" }, { name: "charge_ref", type: "string" }],
      constraints: ["idempotency_key 唯一"], source: `${SRC} § 数据表`,
    },
  ],
  apis: [
    { id: "order.placeOrder", owner: "order", kind: "contract", name: "下单", path: "OrderContract.placeOrder", desc: "创建订单并发起扣款",
      request: [{ name: "idempotencyKey", type: "String", req: true }, { name: "amount", type: "Money", req: true }], response: [{ name: "orderId", type: "String" }, { name: "status", type: "Status" }] },
    { id: "adapter.charge", owner: "adapter", kind: "contract", name: "扣款", path: "PaymentGateway.charge", desc: "转换为网关请求",
      request: [{ name: "orderId", type: "String", req: true }, { name: "amount", type: "Money", req: true }], response: [{ name: "chargeRef", type: "String" }, { name: "result", type: "String" }], notes: ["超时返回 Unknown，由查询核实"] },
    { id: "gateway.charges", owner: "gateway", kind: "http", name: "创建扣款", method: "POST", path: "/v1/charges", auth: "API Key",
      request: [{ name: "reference", type: "string", req: true }, { name: "amount", type: "string", req: true }], response: [{ name: "id", type: "string" }, { name: "status", type: "string" }] },
  ],
  states: [
    { id: "order", title: "订单状态", diagram: "stateDiagram-v2\n  [*] --> CREATED\n  CREATED --> PAID: 扣款成功\n  CREATED --> FAILED: 确定失败", source: `${SRC} § 状态机` },
  ],
  maps: { domain: { title: "聚合", rows: [["Order"]], links: [] } },
};

const pages = [
  {
    id: "overview", kind: "overview", group: "全景", title: "总体业务流", summary: "下单后同步扣款",
    lanes: [{ id: "trade", label: "交易" }],
    steps: [{ id: "checkout", lane: "trade", title: "下单并扣款", goto: "checkout", to: [] }],
  },
  {
    id: "checkout", group: "交易", title: "下单并扣款", summary: "买家下单 → 订单落库 → 网关扣款 → 回写结果",
    lanes: [{ id: "buyer", label: "买家" }, { id: "order", label: "Order" }, { id: "gw", label: "支付网关" }],
    steps: [
      { id: "s1", lane: "buyer", title: "提交订单", sub: "placeOrder", to: [{ id: "s2", label: "金额", ref: a("order.placeOrder#request") }],
        design: { summary: "买家带幂等键提交", elements: [P("buyer"), A("order.placeOrder")], links: [L(p("buyer"), a("order.placeOrder"), "idempotencyKey, amount")] } },
      { id: "s2", lane: "order", title: "创建订单",
        design: {
          summary: "同事务写订单与幂等键，事务提交后再调网关",
          elements: [A("order.placeOrder"), M("Order", "place"), T("orders", "W", "idempotency_key", "amount", "status")],
          links: [L(a("order.placeOrder"), d("Order"), "place"), L(d("Order"), t("orders"), "CREATED")],
          rules: [{ text: "外部调用在事务外", level: "rule" }], states: ["order"],
        } },
      { id: "s3", lane: "gw", title: "扣款", sub: "POST /v1/charges", kind: "external", to: [{ id: "s4", label: "结果", ref: a("gateway.charges#response"), dash: true }],
        design: {
          summary: "适配层转换请求；超时只核实不重发",
          elements: [A("adapter.charge"), A("gateway.charges")],
          links: [L(a("adapter.charge"), a("gateway.charges"), "API Key"), L(a("gateway.charges"), a("adapter.charge"), "id, status", { dash: true })],
          rules: [{ text: "超时不是失败证据", level: "risk" }],
        } },
      { id: "s4", lane: "order", title: "回写结果", to: [],
        design: {
          summary: "按可关联结果推进状态",
          elements: [A("adapter.charge"), M("Order", "applyCharge"), T("orders", "RW", "status", "charge_ref")],
          links: [L(a("adapter.charge"), d("Order"), "applyCharge"), L(d("Order"), t("orders"), "PAID / FAILED")],
          states: ["order"],
        } },
    ],
  },
];

export default {
  meta: {
    title: "Order 技术架构（示例）", self: "order", version: 1,
    changes: [{ version: 1, summary: "下单并扣款的初稿" }],
  },
  catalog, pages,
};
