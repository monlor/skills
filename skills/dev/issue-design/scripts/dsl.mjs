// spec 书写简写。用法：import { a, d, t, p, New, Mod, Use, L } from "<skill>/scripts/dsl.mjs";
// 小写函数生成引用字符串（用于 links 两端），New / Mod / Use 生成带 change 的设计图元素。
export const a = (id) => `api:${id}`;
export const d = (id) => `domain:${id}`;
export const t = (id) => `table:${id}`;
export const p = (id) => `module:${id}`;

const el = (change) => (ref, extra = {}) => ({ ref, change, ...extra });
export const New = el("new");
export const Mod = el("modify");
export const Use = el("use");
export const L = (from, to, label, extra = {}) => ({ from, to, label, ...extra });
