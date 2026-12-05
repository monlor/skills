// spec 书写简写。用法：import { a, d, t, p, A, P, M, T, L } from "<skill>/scripts/dsl.mjs";
// 小写函数生成引用字符串（用于 links 两端），大写函数生成 design.elements 元素。
export const a = (id) => `api:${id}`;
export const d = (id) => `domain:${id}`;
export const t = (id) => `table:${id}`;
export const p = (id) => `module:${id}`;

export const A = (id, col) => (col ? { ref: a(id), col } : a(id));
export const P = (id, col) => (col ? { ref: p(id), col } : p(id));
export const M = (id, ...use) => ({ ref: d(id), use });
export const T = (id, mode, ...fields) => ({ ref: t(id), mode, fields });
export const L = (from, to, label, extra = {}) => ({ from, to, label, ...extra });
