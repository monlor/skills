// 最小示例。生成：
// node <skill>/scripts/build.mjs <skill>/examples/slices.spec.mjs /tmp/issues.html
import { a, d, t, p, New, Mod, Use, L } from "../scripts/dsl.mjs";

export default {
  meta: {
    title: "通知偏好（示例）", feature: "notify-pref", design: "./architecture.spec.mjs",
    version: 1, changes: [{ version: 1, summary: "拆出偏好查看、保存与摘要邮件三张 Issue" }],
  },
  decisions: [{ id: "default-channel", text: "新用户的默认通知渠道未决定", status: "open", source: "features/notify-pref/spec § 未决" }],
  // 代码核对：Issue 涉及的每个自有元素在本地代码中的现状（示例为假设）
  review: {
    checkedAt: "2026-10-14", scope: "示例：假设已检索 notify 模块全部源码",
    code: [
      { ref: "api:notify.getPreference", status: "absent", evidence: "示例：notify 模块无偏好读取入口" },
      { ref: "api:notify.savePreference", status: "absent", evidence: "示例：notify 模块无偏好保存入口" },
      { ref: "domain:NotificationPreference", status: "absent", evidence: "示例：无同名领域类" },
      { ref: "table:notify_preference", status: "absent", evidence: "示例：迁移脚本中无该表" },
    ],
  },
  slices: [
    {
      id: "01-preference-page", n: 1, title: "查看通知偏好", phase: "设置",
      outcome: "用户能打开设置并看到邮件与站内信两个开关的当前值",
      status: "ready-for-agent",
      scopeIn: ["设置页只读展示两个开关"], scopeOut: ["保存", "发送邮件"],
      acceptance: [{ text: "设置页展示两个开关及当前值", check: "打开设置页，对照接口返回的 email 与 inbox 值" }],
      reads: ["features/notify-pref/spec"],
      arch: { page: "notify", step: "show-pref" },
      // 从架构步骤合成设计图，再标出本 Issue 新建的部分
      design: { fromArch: true, elements: [New(a("notify.getPreference")), New(t("notify_preference"), { note: "建表与迁移" })] },
    },
    {
      id: "02-save-preference", n: 2, title: "保存通知偏好", phase: "设置",
      outcome: "用户切换开关后刷新，仍看到刚保存的值",
      status: "ready-for-agent",
      blockedBy: ["01-preference-page", "decision:default-channel"],
      scopeIn: ["保存两个布尔值并在刷新后读回"], scopeOut: ["邮件发送"],
      acceptance: [{ text: "刷新后开关与上次保存一致", check: "切换邮件开关，刷新设置页，值不变" }],
      arch: { page: "notify", step: "save-pref" },
      design: { fromArch: true, elements: [New(a("notify.savePreference")), New(d("NotificationPreference"))] },
    },
    {
      id: "03-digest-mail", n: 3, title: "发送每日摘要邮件", phase: "摘要",
      outcome: "打开邮件摘要的用户在次日收到一封含昨日开关状态的邮件",
      status: "needs-info", completion: "blocked",
      blockedBy: ["02-save-preference"],
      scopeIn: ["向打开摘要的用户发送一封日摘要"], scopeOut: ["偏好页与保存"],
      acceptance: [{ text: "测试收件箱在次日收到一封摘要", check: "打开摘要开关，等待日切任务，查看测试收件箱" }],
      // 没有对应架构步骤时，直接手写设计图
      design: {
        summary: "日切任务读取打开摘要的用户并调用邮件服务",
        elements: [Mod(t("notify_preference"), { mode: "R", fields: ["digest"], note: "新增 digest 列" }), Use(a("mailer.send"), {
          issues: [{ status: "unverified", text: "邮件服务是否支持批量发送尚未确认；需提供方确认限流与批量入口", source: "邮件服务文档 v1；未取得批量接口" }],
        })],
        links: [L(t("notify_preference"), a("mailer.send"), "digest = true 的用户")],
      },
    },
  ],
};
