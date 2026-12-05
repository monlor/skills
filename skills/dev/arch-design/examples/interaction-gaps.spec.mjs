// 红黄标记示例；以下问题均为演示假设，不代表真实服务结论。
import order from "./order.spec.mjs";

const spec = structuredClone(order);
spec.meta.title = "Order 交互缺口（示例假设）";
spec.meta.version = 2;
spec.meta.changes.unshift({ version: 2, summary: "为演示假设补上红黄交互缺口" });
spec.catalog.modules.push({ id: "ledger", name: "Ledger", kind: "module" });
const missing = {
  status: "missing",
  text: "示例假设：Order → 支付网关，缺少幂等请求键，结果未知后无法安全重试；需补齐幂等契约",
  source: "示例契约 v1 § 创建扣款；假设已核对完整请求定义",
};
const pending = {
  status: "unverified",
  text: "示例假设：支付网关是否提供按订单查询扣款的接口尚无法确认；需确认查询入口和响应字段",
  source: "示例契约 v1 § 创建扣款；假设尚未取得查询接口文档",
};
const flow = spec.pages.find((p) => p.id === "checkout");
spec.pages[0].steps[0].issues = [missing, pending]; // overview / goto / 无 design
const charge = flow.steps.find((s) => s.id === "s3");
charge.design.elements[1] = { ref: "api:gateway.charges", issues: [missing] };
charge.design.elements[0] = { ref: "api:adapter.charge", issues: [pending] };
charge.design.links[1].issues = [missing, pending];
charge.design.links[1].ref = "api:gateway.charges#response";
delete charge.design.links[1].label; // 无 label 的线仍显示两类问题
charge.to[0].issues = [pending];
const result = flow.steps.find((s) => s.id === "s4");
result.design.elements.push({ ref: "module:ledger", col: "other", issues: [{
  status: "missing", text: "示例假设：Ledger 缺少 recordCharge 函数，无法记账；需补齐内部模块入口",
  source: "示例 LedgerContract v1；假设已核对全部记账函数",
}] });
result.design.links.push({ from: "domain:Order", to: "module:ledger", label: "recordCharge", issues: [{
  status: "unverified", text: "示例假设：记账受理后是否提供终态事件尚未确认；需 Ledger 确认完成通知契约",
  source: "示例 LedgerContract v1；假设尚未取得事件定义",
}] }); // 无 ref / data 也可查看问题与依据
charge.to.push({ id: "s5", label: "超时且查询能力开放后", dash: true });
flow.steps.push({ id: "s5", lane: "gw", title: "查询扣款", sub: "未开放 · 查询入口待确认", off: true, to: [],
  issues: [missing, pending], design: { summary: "仅示意未来条件分支；契约未闭合，不视为可执行能力" },
});

export default spec;
