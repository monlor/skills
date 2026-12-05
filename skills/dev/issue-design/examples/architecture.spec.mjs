// 示例用的最小架构 spec（arch-design 格式），供 slices.spec.mjs 通过 meta.design 引用。
export default {
  meta: { title: "通知偏好架构（示例）", self: "notify", version: 1, changes: [{ version: 1, summary: "示例" }] },
  catalog: {
    modules: [
      { id: "user", name: "企业用户", kind: "actor" },
      { id: "notify", name: "Notify", kind: "self" },
      { id: "mailer", name: "邮件服务", kind: "external" },
    ],
    domain: [{
      id: "NotificationPreference", name: "NotificationPreference", type: "aggregate", desc: "用户的通知开关",
      attrs: [{ name: "email", type: "boolean" }, { name: "inbox", type: "boolean" }],
      behaviors: [{ name: "change", when: "用户切换开关", result: "保存新值" }],
    }],
    tables: [{ id: "notify_preference", desc: "通知偏好", columns: [{ name: "user_id", type: "bigint", key: "PK" }, { name: "email", type: "boolean" }, { name: "inbox", type: "boolean" }, { name: "digest", type: "boolean" }] }],
    apis: [
      { id: "notify.getPreference", owner: "notify", kind: "http", name: "读取偏好", method: "GET", path: "/api/notify/preference", response: [{ name: "email", type: "boolean" }, { name: "inbox", type: "boolean" }] },
      { id: "notify.savePreference", owner: "notify", kind: "http", name: "保存偏好", method: "PUT", path: "/api/notify/preference", request: [{ name: "email", type: "boolean", req: true }, { name: "inbox", type: "boolean", req: true }] },
      { id: "mailer.send", owner: "mailer", kind: "http", name: "发送邮件", method: "POST", path: "/v1/send", request: [{ name: "to", type: "string", req: true }] },
    ],
    states: [],
  },
  pages: [{
    id: "notify", title: "通知偏好", lanes: [{ id: "user", label: "用户" }, { id: "notify", label: "Notify" }],
    steps: [
      { id: "show-pref", lane: "user", title: "查看偏好", to: ["save-pref"],
        design: {
          elements: ["module:user", "api:notify.getPreference", { ref: "table:notify_preference", mode: "R", fields: ["email", "inbox"] }],
          links: [{ from: "module:user", to: "api:notify.getPreference", label: "打开设置" }, { from: "api:notify.getPreference", to: "table:notify_preference", label: "读取" }],
        } },
      { id: "save-pref", lane: "notify", title: "保存偏好", to: [],
        design: {
          elements: ["module:user", "api:notify.savePreference", { ref: "domain:NotificationPreference", use: ["change"] }, { ref: "table:notify_preference", mode: "W", fields: ["email", "inbox"] }],
          links: [{ from: "module:user", to: "api:notify.savePreference", label: "email, inbox" }, { from: "api:notify.savePreference", to: "domain:NotificationPreference", label: "change" }, { from: "domain:NotificationPreference", to: "table:notify_preference", label: "写入" }],
        } },
    ],
  }],
};
