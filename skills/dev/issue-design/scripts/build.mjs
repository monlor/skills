#!/usr/bin/env node
// 校验 issue spec，解析架构引用，注入 viewer 模板生成单文件 HTML；可选写出每张 issue 的 markdown。
// 用法：node build.mjs <spec.json|spec.mjs> [<out.html>]
//       node build.mjs <spec.json|spec.mjs> --check | --outline
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, relative, basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const STATUSES = new Set(["needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"]);
const COMPLETIONS = new Set(["not-started", "partial", "complete", "blocked"]);
const DECISION_STATUSES = new Set(["open", "decided"]);
const ISSUE_STATUSES = new Set(["missing", "unverified"]);
const CHANGES = new Set(["new", "modify", "use"]);
const LEVELS = new Set(["key", "rule", "risk", "gap"]);
const MODES = new Set(["R", "W", "RW"]);
const LAYERS = new Set(["caller", "self", "domain", "table", "adapter", "other"]);
const REF_KINDS = { api: "apis", domain: "domain", table: "tables", module: "modules", state: "states" };
const LAYER_WORDS = ["repository", "repo", "CSS", "样式", "单测", "重构"];
const READY = new Set(["ready-for-agent", "ready-for-human"]);
const ID = /^\d{2}-[a-z0-9][a-z0-9-]*$/;
const CODE_STATUSES = new Set(["exists", "partial", "absent"]);
const USAGE = "用法：node build.mjs <spec.json|spec.mjs> [<out.html>] | --check | --outline";

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const outline = args.includes("--outline");
const positional = args.filter((a) => !a.startsWith("--"));
const readOnly = checkOnly || outline;
if (!positional[0] || positional.length > 2 || args.some((a) => a.startsWith("--") && !["--check", "--outline"].includes(a))
  || (checkOnly && outline) || (readOnly && positional[1])) {
  console.error(USAGE);
  process.exit(2);
}

const errors = [];
const warnings = [];
const specPath = resolve(positional[0]);
const load = async (path) => path.endsWith(".mjs")
  ? (await import(pathToFileURL(path).href)).default
  : JSON.parse(readFileSync(path, "utf8"));
let spec;
try { spec = await load(specPath); } catch (err) {
  console.error(`spec 读取失败：${err.message}`);
  process.exit(1);
}

function inferFeatureDir(path) {
  const parts = path.split("/");
  const scratch = parts.lastIndexOf(".scratch");
  if (scratch >= 0 && parts[scratch + 1]) return parts.slice(0, scratch + 2).join("/");
  const parent = dirname(path);
  return ["design", "issues"].includes(basename(parent)) ? dirname(parent) : parent;
}
const featureDir = inferFeatureDir(specPath);
// project-docs 布局：docs/src/<路径> 的页面默认写到 docs/<路径>
const pageDir = featureDir.replace(/(^|\/)docs\/src(\/|$)/, "$1docs$2");
const outputPath = positional[1] ? resolve(positional[1]) : resolve(pageDir, "issues.html");
const blank = (v) => typeof v !== "string" || v.trim() === "";

/* ---------- meta 与版本 ---------- */
const meta = spec.meta || {};
if (blank(meta.title)) errors.push("meta.title 缺失");
if (blank(meta.feature)) errors.push("meta.feature 缺失");
const version = meta.version;
if (!Number.isInteger(version) || version < 1) errors.push("meta.version 须为从 1 开始的整数");
const changes = meta.changes;
if (!Array.isArray(changes) || !changes.length) errors.push("meta.changes 须为非空数组，最新一条在最前");
else {
  const seen = new Set();
  for (const [i, c] of changes.entries()) {
    const at = `meta.changes[${i}]`;
    if (!Number.isInteger(c?.version) || c.version < 1) errors.push(`${at}.version 须为从 1 开始的整数`);
    else if (seen.has(c.version)) errors.push(`${at}.version 重复：${c.version}`);
    else seen.add(c.version);
    if (blank(c?.summary)) errors.push(`${at}.summary 须为非空文本`);
    if (i > 0 && Number.isInteger(c?.version) && Number.isInteger(changes[i - 1]?.version) && c.version >= changes[i - 1].version) errors.push(`${at}.version 须小于上一条（新的在前）`);
  }
  if (Number.isInteger(version) && changes[0]?.version !== version) errors.push("meta.changes[0].version 必须等于 meta.version");
}

/* ---------- 架构 spec（arch-design 产物，必需） ---------- */
// Issue 的设计图只能引用架构目录；没有 arch-design 的设计就不生成 Issue。
const defaultArch = resolve(featureDir, "design", "architecture.spec.mjs");
const archPath = blank(meta.design) ? defaultArch : resolve(dirname(specPath), meta.design);
const needArch = (why) => {
  console.error(`error ${why}`);
  console.error("issue-design 依赖 arch-design 的设计结果。请先执行 arch-design 生成架构 spec 与 design.html，");
  console.error(`再在 meta.design 中写入架构 spec 相对本 spec 的路径（缺省查找 ${relative(process.cwd(), defaultArch)}）。`);
  process.exit(1);
};
if (meta.design !== undefined && blank(meta.design)) needArch("meta.design 为空");
if (!existsSync(archPath)) needArch(`未找到架构 spec：${relative(process.cwd(), archPath)}`);
let arch;
try { arch = await load(archPath); } catch (err) { needArch(`架构 spec 读取失败：${err.message}`); }
if (!arch?.catalog || !Array.isArray(arch?.pages) || !arch?.meta?.self) needArch(`${relative(process.cwd(), archPath)} 不是 arch-design spec（缺 meta.self、catalog 或 pages）`);
const archVersion = arch.meta.version;
const store = Object.fromEntries(Object.entries(REF_KINDS).map(([kind, key]) => [kind, new Map((arch?.catalog?.[key] || []).map((x) => [x.id, x]))]));
const archPages = new Map((arch?.pages || []).map((p) => [p.id, p]));
const archStep = (page, step) => archPages.get(page)?.steps?.find((s) => s.id === step);

function parseRef(where, ref) {
  if (typeof ref !== "string" || !ref.includes(":")) { errors.push(`${where} 引用格式应为 kind:id：${ref}`); return null; }
  const i = ref.indexOf(":");
  const kind = ref.slice(0, i);
  const [id, part] = ref.slice(i + 1).split("#");
  if (!REF_KINDS[kind]) { errors.push(`${where} 引用类型非法：${kind}`); return null; }
  if (!store[kind].has(id)) { errors.push(`${where} 引用不存在：${ref}`); return null; }
  if (part && !["request", "response"].includes(part)) errors.push(`${where} 引用片段只能是 #request / #response：${ref}`);
  return { kind, id, key: `${kind}:${id}` };
}
const keyOf = (ref) => { const i = ref.indexOf(":"); return `${ref.slice(0, i)}:${ref.slice(i + 1).split("#")[0]}`; };

function checkIssues(where, issues) {
  if (issues === undefined) return;
  if (!Array.isArray(issues)) { errors.push(`${where}.issues 须为数组`); return; }
  for (const [i, issue] of issues.entries()) {
    const at = `${where}.issues[${i}]`;
    if (!ISSUE_STATUSES.has(issue?.status)) errors.push(`${at}.status 须为 missing/unverified`);
    for (const key of ["text", "source"]) if (blank(issue?.[key])) errors.push(`${at}.${key} 须为非空文本`);
  }
}

/* ---------- 决定 ---------- */
const decisions = new Map();
for (const [i, d] of (spec.decisions || []).entries()) {
  const where = `decisions[${i}]`;
  if (blank(d?.id)) { errors.push(`${where}.id 缺失`); continue; }
  if (decisions.has(d.id)) errors.push(`${where}.id 重复：${d.id}`);
  decisions.set(d.id, d);
  if (!DECISION_STATUSES.has(d.status)) errors.push(`${where}.status 非法：${d.status}`);
  if (blank(d.text)) errors.push(`${where}.text 缺失`);
  if (blank(d.source)) errors.push(`${where}.source 缺失`);
  if (d.status === "decided" && blank(d.answer)) warnings.push(`${where}（${d.id}）已 decided 但没有 answer`);
}

/* ---------- 切片设计图：合并架构步骤，再叠加显式元素 ---------- */
const archList = (s) => (s.arch === undefined ? [] : Array.isArray(s.arch) ? s.arch : [s.arch]);
const normEl = (e) => (typeof e === "string" ? { ref: e } : { ...e });

function mergeEl(base, extra) {
  const out = { ...base, ...extra };
  for (const k of ["use", "fields", "issues"]) if (base[k] || extra[k]) out[k] = [...new Set([...(base[k] || []), ...(extra[k] || [])])];
  if (base.mode && extra.mode && base.mode !== extra.mode) out.mode = "RW";
  return out;
}

function resolveDesign(s, where) {
  const refs = archList(s);
  let d = s.design;
  if (!d && !refs.length) return null;
  if (!d) d = { fromArch: true };
  const elements = new Map();
  const links = [];
  const rules = [];
  if (d.fromArch) {
    if (!refs.length) errors.push(`${where}.design.fromArch 需要 arch 指向架构步骤`);
    for (const r of refs) {
      const st = archStep(r.page, r.step);
      if (!st?.design) continue;
      for (const e of st.design.elements || []) {
        const el = normEl(e);
        const key = keyOf(el.ref);
        elements.set(key, elements.has(key) ? mergeEl(elements.get(key), el) : { ...el, change: "use" });
      }
      for (const l of st.design.links || []) if (!links.some((x) => x.from === l.from && x.to === l.to && x.label === l.label)) links.push({ ...l });
      for (const rule of st.design.rules || []) rules.push(rule);
    }
  }
  for (const e of d.elements || []) {
    const el = normEl(e);
    if (typeof el.ref !== "string") { errors.push(`${where}.design.elements 缺 ref`); continue; }
    const key = keyOf(el.ref);
    elements.set(key, elements.has(key) ? mergeEl(elements.get(key), el) : el);
  }
  for (const l of d.links || []) links.push({ ...l });
  // omit：去掉架构步骤带入、但本切片不涉及的元素及其连线
  const omit = new Set((d.omit || []).map(keyOf));
  for (const key of omit) if (!elements.delete(key)) warnings.push(`${where}.design.omit 不在设计图中：${key}`);
  const kept = links.filter((l) => !omit.has(keyOf(l.from)) && !omit.has(keyOf(l.to)));
  return { summary: d.summary, elements: [...elements.values()], links: kept, rules: [...(d.rules || []), ...(d.fromArch ? rules : [])], fromArch: Boolean(d.fromArch) };
}

function checkDesign(where, d) {
  const keys = new Set();
  for (const [i, el] of d.elements.entries()) {
    const at = `${where}.elements[${i}]`;
    checkIssues(at, el.issues);
    const r = parseRef(at, el.ref);
    if (!r) continue;
    keys.add(r.key);
    el.change ??= "use";
    if (!CHANGES.has(el.change)) errors.push(`${at}.change 须为 new/modify/use：${el.change}`);
    if (el.col && !LAYERS.has(el.col)) errors.push(`${at}.col 非法：${el.col}`);
    if (r.kind === "table") {
      if (el.mode && !MODES.has(el.mode)) errors.push(`${at}.mode 须为 R/W/RW`);
      const cols = new Set((store.table.get(r.id).columns || []).map((c) => c.name));
      for (const f of el.fields || []) if (!cols.has(f)) warnings.push(`${at} 字段 ${f} 不在表 ${r.id} 的列中`);
    }
    if (r.kind === "domain") {
      const bs = new Set((store.domain.get(r.id).behaviors || []).map((b) => b.name));
      for (const u of el.use || []) if (!bs.has(u)) warnings.push(`${at} 行为 ${u} 不在 ${r.id} 的 behaviors 中`);
    }
  }
  for (const [i, l] of d.links.entries()) {
    const at = `${where}.links[${i}]`;
    checkIssues(at, l.issues);
    for (const side of ["from", "to"]) {
      const r = parseRef(`${at}.${side}`, l[side]);
      if (r && !keys.has(r.key)) errors.push(`${at}.${side} 不在本切片设计图 elements 中：${r.key}`);
    }
    if (l.ref) parseRef(`${at}.ref`, l.ref);
  }
  for (const [i, p] of d.rules.entries()) {
    if (blank(p?.text)) errors.push(`${where}.rules[${i}] 缺 text`);
    if (p?.level && !LEVELS.has(p.level)) errors.push(`${where}.rules[${i}].level 非法：${p.level}`);
  }
  if (!d.elements.some((e) => e.change === "new" || e.change === "modify")) warnings.push(`${where} 没有标记 new / modify 的元素：读者看不出本切片要建什么`);
}

/* ---------- 切片 ---------- */
const slices = spec.slices || [];
const byId = new Map();
const ns = new Set();
for (const [i, s] of slices.entries()) {
  const where = `slices[${i}]${s?.id ? `(${s.id})` : ""}`;
  if (blank(s?.id)) { errors.push(`${where}.id 缺失`); continue; }
  if (!ID.test(s.id)) errors.push(`${where}.id 须为 <NN>-<slug>（小写字母数字与连字符）`);
  if (byId.has(s.id)) errors.push(`${where}.id 重复`);
  byId.set(s.id, s);
  if (!Number.isInteger(s.n) || s.n < 1) errors.push(`${where}.n 须为正整数：${s.n}`);
  else if (ns.has(s.n)) errors.push(`${where}.n 重复：${s.n}`);
  else ns.add(s.n);
  if (Number.isInteger(s.n) && s.id.slice(0, 2) !== String(s.n).padStart(2, "0")) warnings.push(`${where} id 前两字符不是 n 的两位补零`);
  for (const key of ["title", "outcome"]) if (blank(s[key])) errors.push(`${where}.${key} 缺失`);
  if (!STATUSES.has(s.status)) errors.push(`${where}.status 非法：${s.status}`);
  if (s.completion !== undefined && !COMPLETIONS.has(s.completion)) errors.push(`${where}.completion 非法：${s.completion}`);
  if (!Array.isArray(s.acceptance) || !s.acceptance.length) errors.push(`${where}.acceptance 至少一条`);
  else s.acceptance.forEach((a, ai) => {
    if (blank(a?.text)) errors.push(`${where}.acceptance[${ai}].text 缺失`);
    if (blank(a?.check)) errors.push(`${where}.acceptance[${ai}].check 缺失`);
    if (a?.done !== undefined && typeof a.done !== "boolean") errors.push(`${where}.acceptance[${ai}].done 须为布尔值`);
  });
  if (s.comments !== undefined) {
    if (!Array.isArray(s.comments)) errors.push(`${where}.comments 须为数组`);
    else s.comments.forEach((c, ci) => { if (blank(c?.text) || blank(c?.author) || blank(c?.date)) errors.push(`${where}.comments[${ci}] 须有 date / author / text`); });
  }
  if (s.phase !== undefined && blank(s.phase)) errors.push(`${where}.phase 为空`);
  for (const [ai, r] of archList(s).entries()) {
    if (blank(r?.page)) { errors.push(`${where}.arch[${ai}].page 缺失`); continue; }
    if (!archPages.has(r.page)) errors.push(`${where}.arch[${ai}] 架构页面不存在：${r.page}`);
    else if (r.step !== undefined && !archStep(r.page, r.step)) errors.push(`${where}.arch[${ai}] 架构步骤不存在：${r.page}/${r.step}`);
  }
  checkIssues(where, s.issues);
  const design = resolveDesign(s, where);
  if (design) checkDesign(`${where}.design`, design);
  else errors.push(`${where} 没有设计图：用 arch 指向架构步骤，或在 design.elements 中引用架构目录`);
  s.__design = design;
  if (!(s.scopeIn || []).length && !(s.scopeOut || []).length) warnings.push(`${where} scopeIn 与 scopeOut 都空`);
  if (s.completion === "blocked" && !(s.blockedBy || []).length) warnings.push(`${where} completion 为 blocked 但 blockedBy 为空`);
  const hit = LAYER_WORDS.find((w) => `${s.title || ""}\n${s.outcome || ""}`.includes(w));
  if (hit && [...(s.outcome || "")].length < 12) warnings.push(`${where} 含层任务词“${hit}”，outcome 须改成可验证结果`);
}

const depsOf = (s) => (s.blockedBy || []).map((b) => typeof b !== "string" ? { bad: b }
  : b.startsWith("decision:") ? { decision: b.slice(9), raw: b } : { slice: b, raw: b });
for (const s of byId.values()) {
  if (s.parent && !byId.has(s.parent)) errors.push(`slices(${s.id}).parent 不存在：${s.parent}`);
  for (const d of depsOf(s)) {
    if (d.bad !== undefined) errors.push(`slices(${s.id}).blockedBy 须为字符串：${d.bad}`);
    else if (d.decision !== undefined && !decisions.has(d.decision)) errors.push(`slices(${s.id}).blockedBy 决定不存在：${d.raw}`);
    else if (d.slice !== undefined && !byId.has(d.slice)) errors.push(`slices(${s.id}).blockedBy 切片不存在：${d.raw}`);
    else if (d.slice === s.id) errors.push(`slices(${s.id}).blockedBy 指向自己`);
  }
}
function cycle(next) {
  const stack = [];
  const seen = new Set();
  const walk = (id) => {
    if (stack.includes(id)) { errors.push(`环：${[...stack.slice(stack.indexOf(id)), id].join(" → ")}`); return; }
    if (seen.has(id)) return;
    seen.add(id);
    stack.push(id);
    for (const n of next(id)) walk(n);
    stack.pop();
  };
  for (const id of byId.keys()) walk(id);
}
cycle((id) => byId.get(id)?.parent ? [byId.get(id).parent] : []);
cycle((id) => depsOf(byId.get(id)).flatMap((d) => d.slice && d.slice !== id && byId.has(d.slice) ? [d.slice] : []));
for (const s of byId.values()) {
  if (s.completion !== "complete") continue;
  const kids = [...byId.values()].filter((c) => c.parent === s.id && c.completion !== "complete" && c.status !== "wontfix");
  if (kids.length) warnings.push(`slices(${s.id}) 已完成，子切片未完成：${kids.map((k) => k.id).join(", ")}`);
}

/* ---------- 核对：设计覆盖、交付顺序、代码现状 ---------- */
// 自有元素 = 领域模型、数据表、owner 为 kind:self 模块的接口；外部接口只会被复用，不参与交付核对。
const selfModules = new Set([...store.module.values()].filter((m) => m.kind === "self").map((m) => m.id));
const owned = (key) => {
  const [kind, id] = key.split(":");
  return kind === "domain" || kind === "table" || (kind === "api" && selfModules.has(store.api.get(id)?.owner));
};
const stepKey = (page, step) => `${page}/${step}`;
const refName = (key) => { const [kind, id] = key.split(":"); return store[kind]?.get(id)?.name || id; };
const flowSteps = (arch.pages || []).filter((p) => !p.kind).flatMap((p) => (p.steps || []).filter((st) => st.design)
  .map((st) => ({ page: p.id, step: st.id, title: `${p.title} · ${st.title}`, sub: st.sub, off: Boolean(st.off || p.status), design: st.design })));
// 调整标灰：步骤 off 或整页 status。本期不实现：标灰步骤的说明里写明不做，且自有元素只出现在这类步骤中。
const LATER = /本期不实现|本期不做|本期不调用|本期禁用|本期不开放|未开放/;
const textsOf = (step) => [step.title, step.sub, step.design?.summary, ...(step.design?.rules || []).map((r) => r?.text), ...(step.design?.elements || []).map((e) => (typeof e === "string" ? "" : e?.note))].filter((t) => typeof t === "string");
const laterStep = (step) => step.off && textsOf(step).some((t) => LATER.test(t));
const elementKey = (el) => {
  const ref = typeof el === "string" ? el : el?.ref;
  return typeof ref === "string" && ref.includes(":") ? keyOf(ref) : null;
};
const appearances = new Map();
for (const step of flowSteps) for (const key of new Set((step.design?.elements || []).map(elementKey).filter(Boolean))) {
  if (!appearances.has(key)) appearances.set(key, []);
  appearances.get(key).push(step);
}
const catalogText = (key) => {
  const [kind, id] = key.split(":");
  const item = store[kind]?.get(id);
  if (!item) return [];
  return [item.desc, item.note, ...(item.notes || [])].filter((t) => typeof t === "string");
};
const deferredReason = (key) => {
  const steps = appearances.get(key);
  if (!steps?.length || !steps.every((s) => s.off)) return null;
  const hit = [...steps.flatMap(textsOf), ...catalogText(key)].find((t) => LATER.test(t));
  return hit ? `本期不实现：${hit}` : null;
};
const exclude = new Map();
for (const [i, x] of (spec.exclude || []).entries()) {
  if (blank(x?.target) || blank(x?.reason)) { errors.push(`exclude[${i}] 需要 target 与 reason`); continue; }
  const t = x.target;
  const ok = t.includes(":") ? store[t.slice(0, t.indexOf(":"))]?.has(t.slice(t.indexOf(":") + 1)) : flowSteps.some((f) => stepKey(f.page, f.step) === t);
  if (!ok) errors.push(`exclude[${i}].target 不存在：${t}（写 <page>/<step> 或 kind:id）`);
  exclude.set(t, x.reason);
}
const coveredBy = (f) => [...byId.values()].filter((s) => archList(s).some((r) => r.page === f.page && (!r.step || r.step === f.step))).map((s) => s.id);
const stepRows = flowSteps.map((f) => ({ page: f.page, step: f.step, title: f.title, off: f.off, slices: coveredBy(f), excluded: exclude.get(stepKey(f.page, f.step)) || null }));

const codeReview = spec.review?.code || [];
const codeOf = new Map();
if (spec.review !== undefined && !Array.isArray(codeReview)) errors.push("review.code 须为数组");
for (const [i, c] of (Array.isArray(codeReview) ? codeReview : []).entries()) {
  const at = `review.code[${i}]`;
  const r = parseRef(`${at}.ref`, c?.ref);
  if (!CODE_STATUSES.has(c?.status)) errors.push(`${at}.status 须为 exists/partial/absent`);
  if (blank(c?.evidence)) errors.push(`${at}.evidence 须写检索范围或代码位置`);
  if (r) { if (codeOf.has(r.key)) errors.push(`${at} 重复核对：${r.key}`); codeOf.set(r.key, c); }
}
const touch = new Map(); // key → { new: [], modify: [], use: [] }
for (const s of byId.values()) for (const e of s.__design?.elements || []) {
  if (!CHANGES.has(e.change) || typeof e.ref !== "string") continue;
  const key = keyOf(e.ref);
  if (!touch.has(key)) touch.set(key, { new: [], modify: [], use: [] });
  touch.get(key)[e.change].push(s.id);
}
const ancestors = (id, seen = new Set()) => {
  for (const d of depsOf(byId.get(id) || {})) if (d.slice && byId.has(d.slice) && !seen.has(d.slice)) { seen.add(d.slice); ancestors(d.slice, seen); }
  return seen;
};
for (const [key, t] of touch) {
  if (t.new.length > 1) errors.push(`${key} 被多张 Issue 标为新增：${t.new.join(", ")}；只在交付它的那张标 new`);
  const maker = t.new[0];
  if (!maker) continue;
  for (const id of [...t.modify, ...t.use]) {
    if (id !== maker && !ancestors(id).has(maker)) errors.push(`${id} 依赖 ${key}，它由 ${maker} 新增，但 ${id} 的 blockedBy 不含 ${maker}`);
  }
}
const ownedKeys = Object.entries({ domain: store.domain, table: store.table, api: store.api })
  .flatMap(([kind, m]) => [...m.keys()].map((id) => `${kind}:${id}`)).filter(owned);
const itemRows = ownedKeys.map((key) => {
  const t = touch.get(key) || { new: [], modify: [], use: [] };
  return { key, name: refName(key), new: t.new, modify: t.modify, use: t.use, code: codeOf.get(key) || null, excluded: exclude.get(key) || deferredReason(key) };
});
const findings = [];
for (const it of itemRows) {
  if (it.excluded) continue;
  const delivered = it.new.length || it.modify.length;
  if (it.new.length && it.code?.status === "exists") findings.push({ level: "warn", key: it.key, text: `代码中已存在，却由 ${it.new[0]} 标为新增；改为 modify 或 use` });
  if (!delivered && it.code && it.code.status !== "exists") findings.push({ level: "warn", key: it.key, text: `代码${it.code.status === "absent" ? "中不存在" : "只实现了部分"}，但没有 Issue 新增或修改它` });
  if (!delivered && !it.code) findings.push({ level: "gap", key: it.key, text: it.use.length ? `只被复用（${it.use.join(", ")}），没有 Issue 交付，也没有代码核对` : "没有 Issue 交付，也没有代码核对" });
  if ((it.new.length || it.modify.length || it.use.length) && !it.code) findings.push({ level: "code", key: it.key, text: it.new.length ? "标为新增，但未核对代码中是否已有实现" : "被 Issue 修改或复用，但未核对代码是否已存在" });
}
for (const f of findings) if (f.level === "warn") warnings.push(`核对 ${f.key}：${f.text}`);
// 架构中置灰（未开放）的步骤本期不要求覆盖
const uncovered = stepRows.filter((r) => !r.slices.length && !r.excluded && !r.off);
if (uncovered.length) warnings.push(`${uncovered.length} 个架构步骤未被 Issue 覆盖，也未列入 exclude（--outline 或核对页查看）`);
const gaps = findings.filter((f) => f.level === "gap");
if (gaps.length) warnings.push(`${gaps.length} 个自有元素没有 Issue 交付，也没有代码核对（--outline 或核对页查看）`);
const unchecked = findings.filter((f) => f.level === "code");
if (unchecked.length) warnings.push(`${unchecked.length} 个 Issue 涉及的自有元素缺代码核对（review.code）`);
const review = { checkedAt: spec.review?.checkedAt || null, scope: spec.review?.scope || null, steps: stepRows, items: itemRows, findings };

/* ---------- markdown（to-tickets 本地模板 + 本仓库 Issue 要求） ---------- */
const CHANGE_LABEL = { new: "新增", modify: "修改", use: "复用" };
const KIND_LABEL = { api: "接口", domain: "领域", table: "表", module: "参与方", state: "状态机" };
const num = (s) => String(s.n).padStart(2, "0");
const refTitle = (ref) => {
  const [kind, id] = keyOf(ref).split(":");
  const name = store[kind]?.get(id)?.name;
  return `${KIND_LABEL[kind]} \`${id}\`${name && name !== id ? `（${name}）` : ""}`;
};
function markdown(s) {
  const L = [];
  const list = (title, arr, fmt = (x) => `- ${x}`) => { if (arr?.length) L.push(`## ${title}`, "", ...arr.map(fmt), ""); };
  const sliceDeps = depsOf(s).filter((d) => d.slice).map((d) => byId.get(d.slice)).filter(Boolean);
  L.push(`# ${num(s)}: ${s.title}`, "");
  L.push(`Status: ${s.status}`);
  if (s.completion && s.completion !== "not-started") L.push(`Completion: ${s.completion}`);
  if (s.parent) L.push(`Parent: ${s.parent}`);
  L.push(`Blocked by: ${sliceDeps.length ? sliceDeps.map(num).join(", ") : "无（可立即开始）"}`, "");
  L.push("## 要构建什么", "", s.outcome, "");
  list("验收标准", s.acceptance, (a) => `- [${a.done ? "x" : " "}] ${a.text}\n  - 验证：${a.check}`);
  if (sliceDeps.length) list("阻塞", sliceDeps, (b) => `- ${num(b)}: ${b.title}`);
  const ds = depsOf(s).filter((d) => d.decision).map((d) => decisions.get(d.decision)).filter(Boolean);
  list("关联决定", ds, (d) => `- \`${d.id}\`（${d.status}）：${d.text}${d.answer ? `\n  - 结论：${d.answer}` : ""}\n  - 来源：${d.source}`);
  list("范围内", s.scopeIn);
  list("范围外", s.scopeOut);
  list("评论", s.comments, (c) => `- ${c.date} ${c.author}：${c.text}`);
  const d = s.__design;
  if (d) {
    const touched = d.elements.filter((e) => e.change !== "use");
    list("涉及设计", touched.length ? touched : d.elements, (e) => `- ${CHANGE_LABEL[e.change]} ${refTitle(e.ref)}${e.use?.length ? `：${e.use.join("、")}` : ""}${e.fields?.length ? `：${e.fields.join("、")}` : ""}${e.note ? ` —— ${e.note}` : ""}`);
    const issues = [...(s.issues || []), ...d.elements.flatMap((e) => e.issues || []), ...d.links.flatMap((l) => l.issues || [])];
    const uniq = [...new Map(issues.map((i) => [`${i.status}|${i.text}`, i])).values()];
    list("契约缺口", uniq, (i) => `- ${i.status === "missing" ? "已确认缺失" : "待核实"}：${i.text}\n  - 依据：${i.source}`);
  }
  list("约束", s.constraints);
  list("必读", s.reads);
  if (archList(s).length) list("架构", archList(s), (r) => `- design.html#/${r.page}${r.step ? `/${r.step}` : ""}`);
  return L.join("\n").replace(/\n+$/, "\n");
}
for (const s of byId.values()) if (s.title && s.outcome && Array.isArray(s.acceptance)) s.__markdown = markdown(s);

/* ---------- design.html：Issue 页链接的目标 ---------- */
const designHtml = resolve(dirname(outputPath), "design.html");
if (!existsSync(designHtml)) warnings.push(`${relative(process.cwd(), designHtml)} 不存在，Issue 页的架构链接会失效；先用 arch-design 构建架构页`);
else {
  const built = readFileSync(designHtml, "utf8").match(/设计版本 v(\d+)/)?.[1];
  if (built && Number.isInteger(archVersion) && Number(built) !== archVersion) warnings.push(`design.html 是 v${built}，架构 spec 是 v${archVersion}；先用 arch-design 重新构建架构页`);
}

/* ---------- 输出 ---------- */
const blockCount = [...byId.values()].reduce((n, s) => n + depsOf(s).filter((d) => d.slice).length, 0);
const designCount = [...byId.values()].filter((s) => s.__design).length;
const stats = `v${version}，${byId.size} 张切片（${designCount} 张有设计图），${decisions.size} 条决定，${blockCount} 条阻塞`;
for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
if (outline) {
  const sliceIssueCount = (s) => new Set([...(s.issues || []), ...(s.__design?.elements || []).flatMap((e) => e.issues || []),
    ...(s.__design?.links || []).flatMap((l) => l.issues || [])].map((i) => `${i.status}|${i.text}`)).size;
  const names = (list, change) => list.filter((e) => e.change === change).map((e) => refTitle(e.ref)).join("、");
  const L = [`# ${meta.title} · Issue 大纲（草案 v${version}）`, "",
    `架构：${relative(process.cwd(), archPath)}${archVersion ? ` v${archVersion}` : ""}；${byId.size} 张 Issue，${decisions.size} 条决定`, ""];
  for (const s of [...byId.values()].sort((a, b) => a.n - b.n)) {
    const deps = depsOf(s).map((d) => d.slice ? d.slice.slice(0, 2) : `决定 ${d.decision}`);
    const els = s.__design?.elements || [];
    L.push(`${s.n}. **${num(s)} ${s.title}** — Blocked by：${deps.length ? deps.join("、") : "无"}；${s.status}`);
    L.push(`   - 要构建什么：${s.outcome}`);
    if (archList(s).length) L.push(`   - 架构：${archList(s).map((r) => [archPages.get(r.page)?.title || r.page, r.step && archStep(r.page, r.step)?.title].filter(Boolean).join(" · ")).join("；")}`);
    if (names(els, "new")) L.push(`   - 新增：${names(els, "new")}`);
    if (names(els, "modify")) L.push(`   - 修改：${names(els, "modify")}`);
    const steps = stepRows.filter((r) => r.slices.includes(s.id)).length;
    L.push(`   - 覆盖 ${steps} 个架构业务步骤；验收 ${(s.acceptance || []).length} 条${sliceIssueCount(s) ? `；契约缺口 ${sliceIssueCount(s)} 条` : ""}`);
  }
  const cov = stepRows.filter((r) => r.slices.length).length;
  L.push("", "## 核对", "", `- 设计覆盖：${cov}/${stepRows.length} 个架构步骤已覆盖，排除 ${stepRows.filter((r) => r.excluded).length}，架构未开放 ${stepRows.filter((r) => r.off && !r.slices.length && !r.excluded).length}，未覆盖 ${uncovered.length}`);
  for (const r of uncovered) L.push(`  - 未覆盖：${r.title}（${r.page}/${r.step}）`);
  L.push(`- 自有元素交付：${itemRows.filter((i) => i.new.length || i.modify.length).length}/${itemRows.length} 个由 Issue 新增或修改，排除 ${itemRows.filter((i) => i.excluded).length}`);
  L.push(`- 代码核对：${codeOf.size} 项${review.checkedAt ? `，${review.checkedAt}` : ""}${review.scope ? `，范围 ${review.scope}` : ""}`);
  for (const f of findings) L.push(`  - ${f.level === "warn" ? "问题" : f.level === "gap" ? "未交付" : "缺核对"}：${refTitle(f.key)} —— ${f.text}`);
  const open = [...decisions.values()].filter((d) => d.status === "open");
  if (open.length) L.push(`- 未决决定：${open.map((d) => `${d.id}（挡住 ${[...byId.values()].filter((s) => (s.blockedBy || []).includes(`decision:${d.id}`)).map(num).join("、") || "无"}）`).join("；")}`);
  L.push(`- 构建校验：${errors.length} 个错误，${warnings.length} 个警告`);
  console.log(L.join("\n"));
  process.exit(errors.length ? 1 : 0);
}
if (errors.length) {
  console.error(`校验失败：${errors.length} 个错误，${warnings.length} 个警告（${stats}）`);
  process.exit(1);
}
if (checkOnly) {
  console.log(`校验通过：${warnings.length} 个警告（${stats}）`);
  process.exit(0);
}

// 只嵌入被引用的目录项，避免把整份架构目录塞进页面。
const used = new Set();
for (const s of byId.values()) for (const e of s.__design?.elements || []) used.add(keyOf(e.ref));
const catalog = Object.fromEntries(Object.keys(REF_KINDS).map((kind) => [kind, [...store[kind].values()].filter((x) => used.has(`${kind}:${x.id}`))]));
for (const a of catalog.api) if (a.owner && !catalog.module.some((m) => m.id === a.owner) && store.module.has(a.owner)) catalog.module.push(store.module.get(a.owner));
const archSteps = [...byId.values()].flatMap((s) => archList(s)).map((r) => ({
  page: r.page, step: r.step, title: [archPages.get(r.page)?.title, r.step && archStep(r.page, r.step)?.title].filter(Boolean).join(" · "),
}));
const out = {
  meta: { ...meta, self: arch.meta.self, designVersion: archVersion ?? null },
  decisions: spec.decisions || [],
  slices: [...byId.values()].map(({ __design, __markdown, ...s }) => ({ ...s, design: __design, markdown: __markdown })),
  catalog,
  archSteps: [...new Map(archSteps.map((r) => [`${r.page}/${r.step || ""}`, r])).values()],
  review,
};

const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(resolve(here, "../assets/viewer.html"), "utf8");
const json = JSON.stringify(out).replace(/</g, "\\u003c");
const relSpec = relative(process.cwd(), specPath);
const relOut = relative(process.cwd(), outputPath);
const relBuild = relative(process.cwd(), fileURLToPath(import.meta.url));
const provenance = `<!-- 生成物，勿手改。版本 v${version}。来源：${relSpec}；更新：node ${relBuild} ${relSpec} ${relOut} -->`;
const html = template.replace("<!--ISSUE_PROVENANCE-->", () => provenance).replace("/*ISSUE_SPEC*/", () => json);
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, html);
console.log(`已生成 ${relOut}：${warnings.length} 个警告（${stats}）`);
