#!/usr/bin/env node
// 校验架构 spec 并注入 viewer 模板，生成单文件 HTML。
// 用法：node build.mjs <spec.json|spec.mjs> [<out.html>]   仅校验：node build.mjs <spec> --check
// .mjs spec 以 default export 导出同结构对象，便于用模板字符串书写 Mermaid 并拆分模块。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, relative, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const STEP_KINDS = new Set(["action", "decision", "external", "store", "event"]);
const PAGE_KINDS = new Set(["overview", "context", "dataflow"]);
const LEVELS = new Set(["key", "rule", "risk", "gap"]);
const ISSUE_STATUSES = new Set(["missing", "unverified"]);
const STATUSES = new Set(["current", "later", "disabled"]);
const MODES = new Set(["R", "W", "RW"]);
const REF_KINDS = new Set(["api", "domain", "table", "module", "state"]);
const LAYERS = new Set(["caller", "self", "domain", "table", "adapter", "other"]);
const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const MAX_TITLE = 16;

const args = process.argv.slice(2);
const specArg = args[0];
const checkOnly = args.includes("--check");
const outArg = args.find((arg, i) => i > 0 && !arg.startsWith("--"));
if (!specArg || args.filter((arg, i) => i > 0 && arg !== "--check").length > 1) {
  console.error("用法：node build.mjs <spec.json|spec.mjs> [<out.html> | --check]");
  process.exit(2);
}

const errors = [];
const warnings = [];
const specPath = resolve(specArg);
let spec;
try {
  spec = specPath.endsWith(".mjs")
    ? (await import(pathToFileURL(specPath).href)).default
    : JSON.parse(readFileSync(specPath, "utf8"));
} catch (err) {
  console.error(`spec 读取失败：${err.message}`);
  process.exit(1);
}

function inferFeatureDir(specPath) {
  const parts = specPath.split("/");
  const scratch = parts.lastIndexOf(".scratch");
  if (scratch >= 0 && parts[scratch + 1]) return parts.slice(0, scratch + 2).join("/");
  const parent = dirname(specPath);
  return ["design", "issues"].includes(basename(parent)) ? dirname(parent) : parent;
}
const featureDir = inferFeatureDir(specPath);
// project-docs 布局：docs/src/<路径> 的页面默认写到 docs/<路径>
const pageDir = featureDir.replace(/(^|\/)docs\/src(\/|$)/, "$1docs$2");
const outputPath = outArg ? resolve(outArg) : resolve(pageDir, "design.html");

/* ---------- 目录 ---------- */
const cat = spec.catalog || {};
const store = { domain: new Map(), table: new Map(), api: new Map(), module: new Map(), state: new Map() };
const source = { domain: cat.domain, table: cat.tables, api: cat.apis, module: cat.modules, state: cat.states };
for (const [kind, list] of Object.entries(source)) {
  for (const [i, item] of (list || []).entries()) {
    const where = `catalog.${kind}[${i}]`;
    if (!item?.id || !ID.test(item.id)) { errors.push(`${where}.id 缺失或含非法字符：${item?.id}`); continue; }
    if (store[kind].has(item.id)) errors.push(`${where}.id 重复：${item.id}`);
    store[kind].set(item.id, item);
  }
}
for (const a of store.api.values()) if (a.owner && !store.module.has(a.owner)) errors.push(`api ${a.id}.owner 未在 catalog.modules 中定义：${a.owner}`);
for (const d of store.domain.values()) if (d.parent && !store.domain.has(d.parent)) errors.push(`domain ${d.id}.parent 不存在：${d.parent}`);
for (const s of store.state.values()) if (!s.diagram) errors.push(`state ${s.id} 缺 diagram`);
const dmap = cat.maps?.domain;
if (dmap) {
  for (const id of (dmap.rows || []).flat()) if (id && !store.domain.has(id)) errors.push(`catalog.maps.domain.rows 引用不存在：${id}`);
  for (const id of (dmap.rows || []).flat()) if (id && store.domain.get(id)?.parent) errors.push(`catalog.maps.domain.rows 只放聚合或独立对象，${id} 属于 ${store.domain.get(id).parent}`);
  const placed = new Set((dmap.rows || []).flat().filter(Boolean));
  for (const d of store.domain.values()) if (!d.parent && !placed.has(d.id)) warnings.push(`领域对象未放入 maps.domain：${d.id}`);
  for (const [i, l] of (dmap.links || []).entries()) for (const side of ["from", "to"]) if (!store.domain.has(l[side])) errors.push(`catalog.maps.domain.links[${i}].${side} 不存在：${l[side]}`);
}
if (!spec.meta?.self || !store.module.has(spec.meta.self)) errors.push("meta.self 必须指向 catalog.modules 中的本模块");
const version = spec.meta?.version;
if (!Number.isInteger(version) || version < 1) errors.push("meta.version 须为从 1 开始的整数");
const changes = spec.meta?.changes;
if (!Array.isArray(changes) || !changes.length) errors.push("meta.changes 须为非空数组，最新一条在最前");
else {
  const seen = new Set();
  for (const [i, change] of changes.entries()) {
    const at = `meta.changes[${i}]`;
    if (!Number.isInteger(change?.version) || change.version < 1) errors.push(`${at}.version 须为从 1 开始的整数`);
    else if (seen.has(change.version)) errors.push(`${at}.version 重复：${change.version}`);
    else seen.add(change.version);
    if (typeof change?.summary !== "string" || !change.summary.trim()) errors.push(`${at}.summary 须为非空文本`);
    if (i > 0 && Number.isInteger(change?.version) && Number.isInteger(changes[i - 1]?.version) && change.version >= changes[i - 1].version) {
      errors.push(`${at}.version 须小于上一条（新的在前）`);
    }
  }
  if (Number.isInteger(version) && changes[0]?.version !== version) errors.push("meta.changes[0].version 必须等于 meta.version");
}

function parseRef(where, ref) {
  if (typeof ref !== "string" || !ref.includes(":")) { errors.push(`${where} 引用格式应为 kind:id：${ref}`); return null; }
  const i = ref.indexOf(":");
  const kind = ref.slice(0, i);
  const [id, part] = ref.slice(i + 1).split("#");
  if (!REF_KINDS.has(kind)) { errors.push(`${where} 引用类型非法：${kind}`); return null; }
  if (!store[kind].has(id)) { errors.push(`${where} 引用不存在：${ref}`); return null; }
  if (part && !["request", "response"].includes(part)) errors.push(`${where} 引用片段只能是 #request / #response：${ref}`);
  return { kind, id, key: `${kind}:${id}` };
}

/* ---------- 页面与步骤 ---------- */
const pages = spec.pages || [];
const pageIds = new Set(pages.map((p) => p.id));
const usedRefs = new Set();
let stepCount = 0;
let designCount = 0;

function checkPoints(where, list) {
  for (const [i, p] of (list || []).entries()) {
    if (!p?.text) errors.push(`${where}[${i}] 缺 text`);
    if (p?.level && !LEVELS.has(p.level)) errors.push(`${where}[${i}].level 非法：${p.level}`);
  }
}

function checkIssues(where, issues) {
  if (issues === undefined) return;
  if (!Array.isArray(issues)) { errors.push(`${where}.issues 须为数组`); return; }
  for (const [i, issue] of issues.entries()) {
    const at = `${where}.issues[${i}]`;
    if (!ISSUE_STATUSES.has(issue?.status)) errors.push(`${at}.status 须为 missing/unverified`);
    for (const key of ["text", "source"]) {
      if (typeof issue?.[key] !== "string" || !issue[key].trim()) errors.push(`${at}.${key} 须为非空文本`);
    }
  }
}

function checkDesign(where, d) {
  designCount++;
  const keys = new Set();
  for (const [i, e] of (d.elements || []).entries()) {
    const at = `${where}.elements[${i}]`;
    const obj = typeof e === "string" ? { ref: e } : e;
    checkIssues(at, obj.issues);
    const r = parseRef(at, obj.ref);
    if (!r) continue;
    if (keys.has(r.key)) errors.push(`${at} 重复元素：${r.key}`);
    keys.add(r.key);
    usedRefs.add(r.key);
    if (obj.col && !LAYERS.has(obj.col)) errors.push(`${at}.col 非法：${obj.col}`);
    if (r.kind === "table") {
      if (!MODES.has(obj.mode)) errors.push(`${at}.mode 须为 R/W/RW`);
      const cols = new Set((store.table.get(r.id).columns || []).map((c) => c.name));
      for (const f of obj.fields || []) if (!cols.has(f)) warnings.push(`${at} 字段 ${f} 不在表 ${r.id} 的列中`);
    }
    if (r.kind === "domain") {
      const bs = new Set((store.domain.get(r.id).behaviors || []).map((b) => b.name));
      for (const u of obj.use || []) if (!bs.has(u)) warnings.push(`${at} 行为 ${u} 不在 ${r.id} 的 behaviors 中`);
    }
  }
  for (const [i, l] of (d.links || []).entries()) {
    const at = `${where}.links[${i}]`;
    checkIssues(at, l.issues);
    for (const side of ["from", "to"]) {
      const r = parseRef(`${at}.${side}`, l[side]);
      if (r && !keys.has(r.key)) errors.push(`${at}.${side} 不在本步骤 elements 中：${r.key}`);
    }
    if (l.ref) parseRef(`${at}.ref`, l.ref);
  }
  for (const s of d.states || []) {
    if (!store.state.has(s)) errors.push(`${where}.states 引用不存在：${s}`);
    else usedRefs.add(`state:${s}`);
  }
  checkPoints(`${where}.rules`, d.rules);
  for (const [i, t] of (d.rows || []).entries()) {
    if (!Array.isArray(t?.head) || !Array.isArray(t?.rows)) errors.push(`${where}.rows[${i}] 需要 head 与 rows`);
    else for (const [j, r] of t.rows.entries()) if (r.length !== t.head.length) errors.push(`${where}.rows[${i}].rows[${j}] 列数与 head 不一致`);
  }
  if (!d.summary && !d.elements?.length && !d.rules?.length && !d.rows?.length) warnings.push(`${where} 设计为空`);
}

for (const [pi, p] of pages.entries()) {
  const where = `pages[${pi}]${p?.id ? `(${p.id})` : ""}`;
  if (!p?.id || !/^[a-z0-9][a-z0-9-]*$/.test(p.id) || p.id === "c") errors.push(`${where}.id 非法（小写字母数字与连字符，且不能为 c）`);
  if (!p?.title) errors.push(`${where} 缺 title`);
  if (p?.kind && !PAGE_KINDS.has(p.kind)) errors.push(`${where}.kind 非法：${p.kind}`);
  if (p?.status && !STATUSES.has(p.status)) errors.push(`${where}.status 非法：${p.status}`);
  checkPoints(`${where}.points`, p?.points);
  const lanes = new Set((p?.lanes || []).map((l) => l.id));
  if (!lanes.size) errors.push(`${where} 缺 lanes`);
  const ids = new Set();
  const cells = new Map();
  let col = -1;
  for (const [si, s] of (p?.steps || []).entries()) {
    const at = `${where}.steps[${si}]${s?.id ? `(${s.id})` : ""}`;
    stepCount++;
    checkIssues(at, s?.issues);
    if (!s?.id || !ID.test(s.id)) errors.push(`${at}.id 缺失或非法`);
    else if (ids.has(s.id)) errors.push(`${at}.id 重复`);
    ids.add(s?.id);
    if (!s?.title) errors.push(`${at} 缺 title`);
    else if (s.title.length > MAX_TITLE) warnings.push(`${at}.title 超过 ${MAX_TITLE} 字：接口名放 sub`);
    if (!lanes.has(s?.lane)) errors.push(`${at}.lane 不存在：${s?.lane}`);
    if (s?.kind && !STEP_KINDS.has(s.kind)) errors.push(`${at}.kind 非法：${s.kind}`);
    col = Number.isInteger(s?.col) ? s.col : col + 1;
    const cell = `${s?.lane}@${col}`;
    if (cells.has(cell)) errors.push(`${at} 与 ${cells.get(cell)} 占同一格（${cell}），请设置 col`);
    cells.set(cell, s?.id);
    if (s?.goto && !pageIds.has(s.goto)) errors.push(`${at}.goto 页面不存在：${s.goto}`);
    if (s?.design) checkDesign(`${at}.design`, s.design);
    else if (!s?.goto) warnings.push(`${at} 没有 design：点击后无技术设计`);
  }
  for (const [si, s] of (p?.steps || []).entries()) for (const t of s?.to || []) {
    const id = typeof t === "string" ? t : t?.id;
    if (typeof t === "object" && t) checkIssues(`${where}.steps[${si}](${s.id}).to(${id})`, t.issues);
    if (!ids.has(id)) errors.push(`${where}.steps[${si}](${s.id}).to 目标不存在：${id}`);
    if (typeof t === "object" && t.ref) { const r = parseRef(`${where}.steps[${si}].to.ref`, t.ref); if (r) usedRefs.add(r.key); }
  }
}

for (const kind of ["domain", "table", "api", "state"]) {
  for (const id of store[kind].keys()) if (!usedRefs.has(`${kind}:${id}`)) warnings.push(`目录项未被任何步骤引用：${kind}:${id}`);
}

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
const stats = `v${version}，${pages.length} 个页面，${stepCount} 个步骤，${designCount} 份技术设计；目录 领域 ${store.domain.size} / 接口 ${store.api.size} / 表 ${store.table.size} / 状态机 ${store.state.size}`;
if (errors.length) {
  console.error(`校验失败：${errors.length} 个错误，${warnings.length} 个警告（${stats}）`);
  process.exit(1);
}
if (checkOnly) {
  console.log(`校验通过：${warnings.length} 个警告（${stats}）`);
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(resolve(here, "../assets/viewer.html"), "utf8");
const outPath = outputPath;
const json = JSON.stringify(spec).replace(/</g, "\\u003c");
const relSpec = relative(process.cwd(), specPath);
const relOut = relative(process.cwd(), outPath);
const relBuild = relative(process.cwd(), fileURLToPath(import.meta.url));
const provenance = `<!-- 生成物，勿手改。设计版本 v${version}。来源：${relSpec}；更新：node ${relBuild} ${relSpec} ${relOut} -->`;
const html = template.replace("<!--ARCH_PROVENANCE-->", () => provenance).replace("/*ARCH_SPEC*/", () => json);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, html);
console.log(`已生成 ${relOut}：${warnings.length} 个警告（${stats}）`);
