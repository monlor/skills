#!/usr/bin/env node
// project-docs：把 docs/src/**/*.mjs 构建成 docs/**/*.html，并生成总览 docs/index.html；管理临时页面目录。
// 叙述型文档（ADR、调研、不做的事、笔记）可以不写 .mjs：直接把 am 页（frontmatter 带 kind）写进 docs/，总览自动收录并校验。
// 用法：
//   node docs.mjs build [--root <项目根>] [--force]   构建持久文档与 docs/index.html
//   node docs.mjs check [--root <项目根>]             只校验：源有错误或 html 过期时退出 1
//   node docs.mjs source <id|页面路径>                打印手写 am 页的源草稿（#am-source）
//   node docs.mjs tmp <slug>                          打印并创建临时页面路径 ~/.agent-html/<project>/<时间>-<slug>.html
//   node docs.mjs tmp-list [--root <项目根>]          列出本项目的临时页面（新到旧）
//   node docs.mjs tmp-clean [--days 30] [--dry-run]   删除本项目超过 N 天的临时页面
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILLS = resolve(HERE, "../..");
const MARK = "<!-- project-docs:";
const ARCH_ENTRY = "architecture.spec.mjs";
const ISSUE_ENTRY = "issue-design.spec.mjs";

/* ---------- 文档类型 ---------- */
// order 决定总览中的分组顺序；label 为总览与页面元信息使用的名称。
const KINDS = {
  agents: { order: 1, zh: "Agent 配置", en: "Agent config" },
  glossary: { order: 2, zh: "术语表", en: "Glossary" },
  adr: { order: 3, zh: "架构决策（ADR）", en: "Decisions (ADR)", statuses: ["proposed", "accepted", "superseded", "deprecated"] },
  standards: { order: 4, zh: "编码规范", en: "Coding standards" },
  spec: { order: 5, zh: "需求 Spec", en: "Specs", statuses: ["draft", "ready", "building", "done", "dropped"] },
  map: { order: 6, zh: "路线图（wayfinder）", en: "Maps (wayfinder)" },
  research: { order: 7, zh: "调研", en: "Research" },
  "out-of-scope": { order: 8, zh: "不做的事", en: "Out of scope" },
  questionnaire: { order: 9, zh: "问卷", en: "Questionnaires", statuses: ["open", "answered"] },
  workflow: { order: 10, zh: "工作流", en: "Workflows", statuses: ["draft", "active"] },
  mission: { order: 11, zh: "学习目标", en: "Mission" },
  resources: { order: 12, zh: "学习资源", en: "Resources" },
  "learning-record": { order: 13, zh: "学习记录", en: "Learning records" },
  report: { order: 14, zh: "分诊（triage）", en: "Triage", statuses: ["needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"] },
  note: { order: 15, zh: "笔记", en: "Notes" },
};
const STATUS_WORD = {
  ok: ["accepted", "ready", "done", "resolved", "decided", "complete", "active", "answered", "ready-for-agent", "ready-for-human"],
  warn: ["proposed", "draft", "building", "open", "claimed", "in-progress", "unverified", "pending", "needs-triage", "needs-info"],
  no: ["superseded", "deprecated", "dropped", "rejected", "wontfix", "missing"],
};
const statusCell = (s) => {
  if (!s) return "";
  const w = Object.keys(STATUS_WORD).find((k) => STATUS_WORD[k].includes(s));
  return w ? `${w} ${s}` : s;
};

/* ---------- 参数 ---------- */
const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (name, dflt) => { const i = argv.indexOf(name); return i > 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : dflt; };
const flag = (name) => argv.includes(name);
const USAGE = "用法：node docs.mjs build|check [--root <项目根>] [--force] | tmp <slug> | tmp-list | tmp-clean [--days 30] [--dry-run]";

function projectRoot() {
  const given = opt("--root");
  if (given) return resolve(given);
  try { return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return process.cwd(); }
}
const ROOT = projectRoot();
const PROJECT = basename(ROOT);
const TMP_DIR = join(process.env.AGENT_HTML_HOME || join(homedir(), ".agent-html"), PROJECT);
const DOCS = join(ROOT, "docs");
const SRC = join(DOCS, "src");
const posix = (p) => p.split(sep).join("/");
const rel = (p) => posix(relative(ROOT, p)) || ".";

/* ---------- 临时页面 ---------- */
function stamp() {
  const d = new Date(); const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
}
function tmpPages() {
  if (!existsSync(TMP_DIR)) return [];
  return readdirSync(TMP_DIR).filter((f) => f.endsWith(".html"))
    .map((f) => ({ path: join(TMP_DIR, f), mtime: statSync(join(TMP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
}
// am 页内嵌的源草稿（#am-source）：手写的叙述型文档没有 .mjs，agent 用 `source` 命令读它
const unescapeHtml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");
const amSource = (file) => {
  const raw = readFileSync(file, "utf8").match(/<textarea id="am-source"[^>]*>([\s\S]*?)<\/textarea>/)?.[1];
  return raw === undefined ? null : unescapeHtml(raw);
};
if (cmd === "source") {
  const id = (argv[1] || "").replace(/\.html$/, "");
  const file = [join(DOCS, `${id}.html`), resolve(argv[1] || "")].find((p) => argv[1] && existsSync(p) && statSync(p).isFile());
  const draft = file && amSource(file);
  if (draft === null || draft === undefined) { console.error("用法：node docs.mjs source <文档 id 或页面路径>（页面须是 am 页，如 adr/0001-x）"); process.exit(1); }
  process.stdout.write(draft);
  process.exit(0);
}
if (cmd === "tmp") {
  const slug = (argv[1] || "").toLowerCase().replace(/[^a-z0-9一-鿿]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) { console.error("用法：node docs.mjs tmp <slug>"); process.exit(1); }
  mkdirSync(TMP_DIR, { recursive: true });
  console.log(join(TMP_DIR, `${stamp()}-${slug}.html`));
  process.exit(0);
}
if (cmd === "tmp-list") {
  const pages = tmpPages();
  if (!pages.length) console.log(`${TMP_DIR} 没有临时页面`);
  for (const p of pages) console.log(`${new Date(p.mtime).toISOString().slice(0, 16)}  ${p.path}`);
  process.exit(0);
}
if (cmd === "tmp-clean") {
  const days = Number(opt("--days", "30"));
  const cut = Date.now() - days * 864e5;
  const old = tmpPages().filter((p) => p.mtime < cut);
  for (const p of old) { if (!flag("--dry-run")) rmSync(p.path); console.log(`${flag("--dry-run") ? "将删除" : "已删除"} ${p.path}`); }
  console.log(`${old.length} 个临时页面超过 ${days} 天`);
  process.exit(0);
}
if (cmd !== "build" && cmd !== "check") { console.error(USAGE); process.exit(1); }

/* ---------- 工具定位 ---------- */
function locate(envName, relPath, label) {
  const fromEnv = process.env[envName];
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  // arch-design / issue-design 是 dev skill 的 mode，放在 <skills>/dev/ 下；也兼容旧的平铺布局
  for (const sibling of [join(SKILLS, relPath), join(SKILLS, "dev", relPath)]) if (existsSync(sibling)) return sibling;
  const pkg = relPath.startsWith("answer-me-with-html/") ? "answer-me-with-html" : "dev";
  return { missing: `找不到 ${label}：先安装该 skill（npx skills add monlor/skills --skill ${pkg}），或用 ${envName} 指定脚本路径` };
}
const AM = locate("AM_BIN", "answer-me-with-html/scripts/am.mjs", "answer-me-with-html");
const ARCH = locate("ARCH_DESIGN_BUILD", "arch-design/scripts/build.mjs", "arch-design");
const ISSUE = locate("ISSUE_DESIGN_BUILD", "issue-design/scripts/build.mjs", "issue-design");

/* ---------- 收集源文件 ---------- */
const errors = [];
const warnings = [];
const walk = (dir) => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = join(dir, e.name);
  if (e.name.startsWith(".") || e.name === "node_modules") return [];
  return e.isDirectory() ? walk(p) : [p];
}) : [];

if (!existsSync(DOCS)) {
  console.error(`${rel(DOCS)} 不存在：结构化文档的源文件放在 docs/src/，叙述型文档直接写成 docs/ 下的 am 页，先按 SKILL.md 写第一份`);
  process.exit(1);
}
const srcFiles = walk(SRC);
for (const f of srcFiles) if (!f.endsWith(".mjs") && !f.endsWith(".json")) errors.push(`${rel(f)}：docs/src/ 只放 .mjs（或 arch-design / issue-design 的 .json spec）`);
for (const f of walk(DOCS)) if (/\.(md|markdown)$/i.test(f)) errors.push(`${rel(f)}：docs/ 下不放 Markdown，把内容迁入 docs/src/ 的 .mjs 后删除`);

const hashFiles = (files) => {
  const h = createHash("sha256");
  for (const f of [...files].sort()) h.update(posix(relative(ROOT, f))).update("\0").update(readFileSync(f));
  return h.digest("hex").slice(0, 16);
};
const hashOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const builtHash = (html) => existsSync(html) ? readFileSync(html, "utf8").slice(0, 400).match(/project-docs:[^>]*hash=([0-9a-f]+)/)?.[1] : undefined;
const stampHtml = (html, src, hash, how) => {
  const text = readFileSync(html, "utf8");
  const note = `${MARK} generated from ${src} hash=${hash}；改源文件后运行 ${how} -->\n`;
  writeFileSync(html, note + text.replace(/^<!-- project-docs:[^\n]*\n/, ""));
};

const docs = new Map(); // id -> doc
const features = new Map(); // feature path -> { spec, design, issues }
const featureOf = (id) => id.match(/^(features\/[^/]+)\//)?.[1];
const feature = (key) => { if (!features.has(key)) features.set(key, {}); return features.get(key); };

for (const f of srcFiles.filter((p) => p.endsWith(".mjs"))) {
  const name = basename(f);
  const id = posix(relative(SRC, f)).replace(/\.mjs$/, "");
  if (name === ARCH_ENTRY || name === ISSUE_ENTRY) {
    // arch-design / issue-design：<feature>/design/architecture.spec.mjs、<feature>/issues/issue-design.spec.mjs
    const isArch = name === ARCH_ENTRY;
    const featDir = dirname(dirname(f));
    const out = join(DOCS, relative(SRC, featDir), isArch ? "design.html" : "issues.html");
    let meta = {};
    try { meta = (await import(pathToFileURL(f).href + `?t=${Date.now()}`)).default?.meta || {}; }
    catch (err) { errors.push(`${rel(f)} 读取失败：${err.message}`); }
    const key = posix(relative(SRC, featDir));
    feature(key)[isArch ? "design" : "issues"] = { src: f, out, meta, folder: dirname(f) };
    continue;
  }
  let mod;
  try { mod = (await import(pathToFileURL(f).href + `?t=${Date.now()}`)).default; }
  catch (err) { errors.push(`${rel(f)} 读取失败：${err.message}`); continue; }
  if (!mod || typeof mod !== "object" || !mod.kind) continue; // 被其他源文件 import 的辅助模块
  docs.set(id, { ...mod, id, src: f, out: join(DOCS, `${id}.html`) });
}

// docs/src/index.mjs（kind: "index"）只配置总览的标题、摘要、语言和额外面板，不单独成页
const config = docs.get("index")?.kind === "index" ? docs.get("index") : {};
if (config.kind) docs.delete("index");

// 叙述型文档：直接写成 docs/ 下的 am 页，页头 frontmatter 带 kind 即可入库，不需要 .mjs 源文件。
// am 页内嵌源草稿（#am-source），frontmatter 的 title / subtitle / kind / status / date / links 构成它的元信息。
function pageMeta(file) {
  if (readFileSync(file, "utf8").slice(0, 400).includes(MARK)) return null; // 由 .mjs 构建出来的页面
  const source = amSource(file);
  const front = source && source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (!front) return null;
  const meta = {};
  for (const line of front.split(/\r?\n/)) { const m = line.match(/^([\w-]+):\s*(.*)$/); if (m) meta[m[1]] = m[2].trim(); }
  return meta.kind ? meta : null;
}
for (const f of walk(DOCS)) {
  if (!f.endsWith(".html") || f === join(DOCS, "index.html") || f.startsWith(SRC + sep)) continue;
  const meta = pageMeta(f);
  if (!meta) continue;
  const id = posix(relative(DOCS, f)).replace(/\.html$/, "");
  if (docs.has(id) || [...features.values()].some((x) => x.design?.out === f || x.issues?.out === f)) { errors.push(`${rel(f)}：同一份文档不能既有 .mjs 源文件又是手写 am 页，删掉其中一个`); continue; }
  docs.set(id, { page: true, id, kind: meta.kind, title: meta.title, summary: meta.subtitle || meta.summary, status: meta.status, date: meta.date,
    links: (meta.links || "").split(/[,\s]+/).filter(Boolean), src: f, out: f });
}

/* ---------- 校验 ---------- */
const blank = (v) => typeof v !== "string" || !v.trim();
const DATE = /^\d{4}-\d{2}-\d{2}$/;
for (const d of docs.values()) {
  const at = rel(d.src);
  const kind = KINDS[d.kind];
  if (!kind && d.kind !== "index") warnings.push(`${at}：kind "${d.kind}" 不在已知类型中（${Object.keys(KINDS).join(", ")}），总览归入「其他」`);
  if (blank(d.title)) errors.push(`${at}：缺 title`);
  if (blank(d.summary)) warnings.push(`${at}：缺 summary（总览中的一句话）`);
  if (d.date && !DATE.test(d.date)) errors.push(`${at}：date 须为 YYYY-MM-DD`);
  if (kind?.statuses && d.status && !kind.statuses.includes(d.status)) errors.push(`${at}：status 须为 ${kind.statuses.join(" / ")}`);
  if (!d.page) {
    if (d.body !== undefined && typeof d.body !== "string") errors.push(`${at}：body 须为 am 草稿字符串`);
    if (blank(d.body) && !d.data) errors.push(`${at}：body 与 data 至少有一个`);
    if (/^---\s*$/m.test(d.body || "") && /^title:/m.test(d.body || "")) errors.push(`${at}：body 不写 frontmatter，标题等元信息写在 mjs 字段里`);
  } else if (d.kind === "glossary" || d.kind === "standards" || d.kind === "map") {
    errors.push(`${at}：${d.kind} 有结构化数据（data），要写成 docs/src/ 下的 .mjs，不能是手写页`);
  }
  for (const l of d.links || []) if (!docs.has(l) && !features.has(l) && ![...features.keys()].some((k) => l === `${k}/design` || l === `${k}/issues`))
    errors.push(`${at}：links 中的 "${l}" 不存在（写 docs/src 下去掉 .mjs 的路径）`);
  if (d.kind === "glossary") for (const [i, t] of (d.data?.terms || []).entries()) if (blank(t.term) || blank(t.meaning)) errors.push(`${at}：data.terms[${i}] 缺 term 或 meaning`);
  if (d.kind === "adr" && !/^adr\/\d{4}-[a-z0-9-]+$/.test(d.id)) errors.push(`${at}：ADR 放在 docs/adr/NNNN-<slug>.html（或 docs/src/adr/NNNN-<slug>.mjs）`);
  const feat = featureOf(d.id);
  if (d.kind === "spec") { if (!feat || basename(d.id) !== "spec") errors.push(`${at}：spec 放在 docs/src/features/<feature>/spec.mjs`); else feature(feat).spec = d; }
}
for (const [key, f] of features) {
  if (f.issues && !f.design) errors.push(`docs/src/${key}/issues/${ISSUE_ENTRY} 没有同级架构 spec：先用 arch-design 写 docs/src/${key}/design/${ARCH_ENTRY}`);
}

/* ---------- 链接与面板 ---------- */
const hrefTo = (fromOut, id) => {
  const target = docs.get(id)?.out
    || (id.endsWith("/design") && features.get(id.slice(0, -7))?.design?.out)
    || (id.endsWith("/issues") && features.get(id.slice(0, -7))?.issues?.out)
    || join(DOCS, id, "index.html");
  return posix(relative(dirname(fromOut), target));
};
const titleOf = (id) => docs.get(id)?.title
  || features.get(id.replace(/\/(design|issues)$/, ""))?.[id.endsWith("/design") ? "design" : "issues"]?.meta?.title || id;
const cell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ");
const lang = (d) => d.lang || (/[一-鿿]/.test(`${d.title}${d.summary || ""}`) ? "zh" : "en");

function autoPanels(d) {
  const zh = lang(d) === "zh";
  const P = [];
  const data = d.data || {};
  if (d.kind === "glossary" && data.terms?.length) {
    P.push(`## ${zh ? "术语" : "Terms"}`, "", `| ${zh ? "术语" : "Term"} | ${zh ? "含义" : "Meaning"} | ${zh ? "避免使用" : "Avoid"} |`, "|---|---|---|",
      ...data.terms.map((t) => `| **${cell(t.term)}** | ${cell(t.meaning)} | ${cell((t.avoid || []).join(", "))} |`), "");
    if (data.relations?.length) P.push(`## ${zh ? "关系" : "Relations"}`, "", "```flow", ...data.relations, "```", "");
  }
  if (d.kind === "adr" && (data.supersedes || data.supersededBy)) {
    P.push(`## ${zh ? "替代关系" : "Supersedes"} {bare}`, "", "```kv");
    if (data.supersedes) P.push(`${zh ? "替代" : "supersedes"}: ${data.supersedes}`);
    if (data.supersededBy) P.push(`${zh ? "被替代" : "superseded by"}: ${data.supersededBy}`);
    P.push("```", "");
  }
  if (d.kind === "spec" && data.tracker) P.push(`## ${zh ? "跟踪" : "Tracker"} {bare}`, "", "```kv", `tracker: ${data.tracker}`, "```", "");
  if (["research", "resources"].includes(d.kind) && data.sources?.length) {
    P.push(`## ${zh ? "来源" : "Sources"}`, "", `| ${zh ? "来源" : "Source"} | ${zh ? "用途" : "Used for"} |`, "|---|---|",
      ...data.sources.map((s) => `| ${s.url ? `[${cell(s.title || s.url)}](${s.url})` : cell(s.title)} | ${cell(s.claim || s.why || "")} |`), "");
  }
  if (d.kind === "standards" && data.rules?.length) {
    P.push(`## ${zh ? "规范" : "Rules"}`, "", `| id | ${zh ? "规则" : "Rule"} | ${zh ? "原因" : "Why"} | ${zh ? "如何检查" : "Check"} |`, "|---|---|---|---|",
      ...data.rules.map((r) => `| \`${cell(r.id)}\` | ${cell(r.rule)} | ${cell(r.why)} | ${cell(r.check || "")} |`), "");
  }
  if (d.kind === "map" && data.tickets?.length) {
    P.push(`## ${zh ? "决策票" : "Decision tickets"}`, "", `| # | ${zh ? "问题" : "Question"} | ${zh ? "类型" : "Type"} | ${zh ? "状态" : "Status"} | Blocked by | ${zh ? "结论" : "Answer"} |`, "|---|---|---|---|---|---|",
      ...data.tickets.map((t) => `| ${cell(t.id)} | ${cell(t.title || t.question)} | ${cell(t.type)} | ${statusCell(t.status || "open")} | ${cell((t.blockedBy || []).join(", "))} | ${cell(t.answer || "")} |`), "");
    const edges = data.tickets.flatMap((t) => (t.blockedBy || []).map((b) => `T${b} -> T${t.id}`));
    if (edges.length) P.push(`## ${zh ? "依赖" : "Blocking edges"}`, "", "```flow LR", ...edges, "```", "");
  }
  if (d.links?.length) {
    P.push(`## ${zh ? "相关文档" : "Related"}`, "", ...d.links.map((l) => `- [${cell(titleOf(l))}](${hrefTo(d.out, l)})`), "",
      `[${zh ? "← 文档总览" : "← All docs"}](${posix(relative(dirname(d.out), join(DOCS, "index.html")))})`, "");
  } else {
    P.push(`## ${zh ? "导航" : "Navigation"} {bare}`, "", `[${zh ? "← 文档总览" : "← All docs"}](${posix(relative(dirname(d.out), join(DOCS, "index.html")))})`, "");
  }
  return P.join("\n");
}

function draftOf(d) {
  const kind = KINDS[d.kind];
  const zh = lang(d) === "zh";
  const fm = ["---", `title: ${d.title}`];
  if (d.summary) fm.push(`subtitle: ${d.summary.replace(/\n/g, " ")}`);
  fm.push(`template: ${d.template || (["glossary", "map", "standards"].includes(d.kind) ? "sheet" : "doc")}`);
  if (d.theme) fm.push(`theme: ${d.theme}`);
  if (d.lang) fm.push(`lang: ${d.lang}`);
  fm.push(`${zh ? "类型" : "kind"}: ${kind ? kind[zh ? "zh" : "en"] : d.kind}`);
  if (d.status) fm.push(`${zh ? "状态" : "status"}: ${d.status}`);
  if (d.date) fm.push(`${zh ? "日期" : "date"}: ${d.date}`);
  fm.push(`${zh ? "源文件" : "source"}: docs/src/${d.id}.mjs`, "---", "");
  const body = (d.body || "").trim();
  const [head, ...rest] = body.split(/\n(?=## )/);
  // body 开头不是 ## 时视为导语，放在自动面板之前
  const lead = head.startsWith("## ") ? "" : head;
  const panels = head.startsWith("## ") ? body : rest.join("\n");
  return [...fm, lead, "", panels, "", autoPanels(d)].join("\n");
}

/* ---------- 构建 ---------- */
const stale = [];
const ran = [];
function runAm(draft, out) {
  if (AM.missing) { errors.push(AM.missing); return false; }
  const r = spawnSync(process.execPath, [AM, "render", "-", "-o", out, "--no-open"], { input: draft, encoding: "utf8" });
  const text = `${r.stdout || ""}${r.stderr || ""}`.trim();
  if (r.status !== 0 || !text.includes("✓")) { errors.push(`${rel(out)} 渲染失败：\n${text}`); return false; }
  for (const line of text.split("\n")) if (/warning/i.test(line) && !/0 warnings/.test(line)) warnings.push(`${rel(out)}：${line.trim()}`);
  for (const line of text.split("\n")) if (/^\s+L\d+/.test(line)) warnings.push(`${rel(out)}  ${line.trim()}`);
  return true;
}
const BUILD_CMD = `node ${posix(relative(ROOT, join(HERE, "docs.mjs"))).startsWith("..") ? join(HERE, "docs.mjs") : posix(relative(ROOT, join(HERE, "docs.mjs")))} build`;

if (!errors.length) {
  for (const d of docs.values()) {
    if (d.page) continue; // 手写 am 页没有源文件，不构建
    const draft = draftOf(d);
    const h = hashOf(draft);
    if (!flag("--force") && builtHash(d.out) === h) continue;
    stale.push(rel(d.out));
    if (cmd === "check") continue;
    if (runAm(draft, d.out)) { stampHtml(d.out, `docs/src/${d.id}.mjs`, h, BUILD_CMD); ran.push(rel(d.out)); }
  }
  const order = (x) => (x.design ? 0 : 1);
  for (const [key, f] of [...features].sort((a, b) => order(a[1]) - order(b[1]))) {
    for (const part of ["design", "issues"]) {
      const p = f[part];
      if (!p) continue;
      const files = walk(p.folder).filter((x) => /\.(mjs|json)$/.test(x));
      if (part === "issues" && f.design) files.push(...walk(f.design.folder).filter((x) => /\.(mjs|json)$/.test(x)));
      const h = hashFiles(files);
      if (!flag("--force") && builtHash(p.out) === h) continue;
      stale.push(rel(p.out));
      if (cmd === "check") continue;
      const tool = part === "design" ? ARCH : ISSUE;
      if (tool.missing) { errors.push(tool.missing); continue; }
      const r = spawnSync(process.execPath, [tool, p.src, p.out], { encoding: "utf8", cwd: ROOT });
      const text = `${r.stdout || ""}${r.stderr || ""}`.trim();
      if (r.status !== 0) { errors.push(`${rel(p.out)} 构建失败（${part === "design" ? "arch-design" : "issue-design"}）：\n${text}`); continue; }
      for (const line of text.split("\n")) if (/^\s*warn/i.test(line)) warnings.push(`${rel(p.out)}：${line.trim()}`);
      stampHtml(p.out, posix(relative(ROOT, p.src)), h, BUILD_CMD);
      ran.push(rel(p.out));
    }
  }
}

/* ---------- 总览 ---------- */
const generated = new Set([...docs.values()].map((d) => d.out));
for (const f of features.values()) for (const p of [f.design, f.issues]) if (p) generated.add(p.out);
const INDEX = join(DOCS, "index.html");
const handWritten = walk(DOCS).filter((p) => p.endsWith(".html") && p !== INDEX && !p.startsWith(SRC + sep) && !generated.has(p));

function indexDraft() {
  const zh = (config.lang || "zh") === "zh";
  const L = zh ? "zh" : "en";
  const all = [...docs.values()];
  const fm = ["---", `title: ${config.title || `${PROJECT} ${zh ? "项目文档" : "docs"}`}`,
    `subtitle: ${config.summary || (zh ? "全部持久文档的总览；源文件在 docs/src/，页面由 project-docs 生成" : "Every persistent doc; sources in docs/src/, pages built by project-docs")}`,
    "template: sheet", "cols: 3"];
  if (config.lang) fm.push(`lang: ${config.lang}`);
  fm.push(`${zh ? "文档数" : "docs"}: ${all.length + [...features.values()].reduce((n, f) => n + !!f.design + !!f.issues, 0) + handWritten.length}`, "---", "");
  const P = [];
  if (config.body) P.push(config.body.trim(), "");
  if (features.size) {
    P.push(`## ${zh ? "功能" : "Features"} {span=3}`, "", `| ${zh ? "功能" : "Feature"} | Spec | ${zh ? "架构设计" : "Design"} | ${zh ? "实施切片" : "Issues"} |`, "|---|---|---|---|");
    for (const [key, f] of [...features].sort()) {
      const name = f.spec?.title || f.design?.meta?.title || key.replace(/^features\//, "");
      const link = (p, label) => p ? `[${cell(label)}](${posix(relative(DOCS, p.out))})` : "";
      P.push(`| **${cell(name)}** | ${f.spec ? link(f.spec, f.spec.status ? `spec · ${f.spec.status}` : "spec") : ""} | ${link(f.design, `v${f.design?.meta?.version ?? "?"}`)} | ${link(f.issues, `v${f.issues?.meta?.version ?? "?"}`)} |`);
    }
    P.push("");
  }
  const groups = new Map();
  for (const d of all) {
    if (d.kind === "spec") continue;
    const g = KINDS[d.kind] ? d.kind : "other";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(d);
  }
  for (const [g, list] of [...groups].sort((a, b) => (KINDS[a[0]]?.order ?? 99) - (KINDS[b[0]]?.order ?? 99))) {
    const label = KINDS[g]?.[L] || (zh ? "其他" : "Other");
    const hasStatus = list.some((d) => d.status);
    P.push(`## ${label} {meta="${list.length}"}`, "", `| ${zh ? "文档" : "Doc"} |${hasStatus ? ` ${zh ? "状态" : "Status"} |` : ""} ${zh ? "摘要" : "Summary"} |`, `|---|${hasStatus ? "---|" : ""}---|`);
    for (const d of list.sort((a, b) => a.id.localeCompare(b.id)))
      P.push(`| [${cell(d.title)}](${posix(relative(DOCS, d.out))}) |${hasStatus ? ` ${statusCell(d.status)} |` : ""} ${cell(d.summary || "")} |`);
    P.push("");
  }
  if (handWritten.length) {
    P.push(`## ${zh ? "其他页面" : "Other pages"} {meta="${handWritten.length}"}`, "");
    for (const p of handWritten.sort()) {
      const t = readFileSync(p, "utf8").match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
      P.push(`- [${cell(t || basename(p))}](${posix(relative(DOCS, p))})`);
    }
    P.push("");
  }
  const edges = all.flatMap((d) => (d.links || []).map((l) => [d.id, l]));
  if (edges.length && edges.length <= 40) {
    const nodeName = (id) => `[${cell(titleOf(id)).replace(/[[\]]/g, "")}]`;
    P.push(`## ${zh ? "文档关系" : "How docs link"} {span=3}`, "", "```flow LR", ...edges.map(([a, b]) => `${nodeName(a)} -> ${nodeName(b)}`), "```", "");
  }
  const tree = [`docs/`];
  const ids = [...all.map((d) => `${d.id}.html`), ...[...features.values()].flatMap((f) => [f.design, f.issues].filter(Boolean).map((p) => posix(relative(DOCS, p.out)))), ...handWritten.map((p) => posix(relative(DOCS, p)))].sort();
  const seen = new Set();
  for (const id of ids) {
    const parts = id.split("/");
    parts.forEach((part, i) => {
      const k = parts.slice(0, i + 1).join("/");
      if (seen.has(k)) return;
      seen.add(k);
      tree.push(`${"  ".repeat(i + 1)}${part}${i < parts.length - 1 ? "/" : ""}`);
    });
  }
  P.push(`## ${zh ? "目录" : "Layout"}`, "", "```tree", ...tree, `  src/ | ${zh ? "全部 .mjs 源文件" : "all .mjs sources"}`, "```", "");
  if (!all.length && !features.size) P.push(`## ${zh ? "还没有文档" : "No docs yet"}`, "", "```callout info", zh ? "在 docs/src/ 写第一份 .mjs 后重新构建。" : "Write the first .mjs in docs/src/ and build again.", "```", "");
  return [...fm, ...P].join("\n");
}

if (!errors.length) {
  const draft = indexDraft();
  const h = hashOf(draft);
  if (flag("--force") || builtHash(INDEX) !== h) {
    stale.push(rel(INDEX));
    if (cmd === "build" && runAm(draft, INDEX)) { stampHtml(INDEX, "docs/src/**", h, BUILD_CMD); ran.push(rel(INDEX)); }
  }
}

/* ---------- 报告 ---------- */
for (const e of errors) console.error(`error ${e}`);
for (const w of warnings) console.error(`warn ${w}`);
const featureCount = [...features.values()].reduce((n, f) => n + !!f.design + !!f.issues, 0);
if (cmd === "check") {
  if (stale.length) console.error(`stale ${stale.length} 个页面未按最新源文件构建：\n  ${stale.join("\n  ")}\n运行：${BUILD_CMD}`);
  console.log(`${errors.length || stale.length ? "✗" : "✓"} ${docs.size} 份文档、${featureCount} 个设计 / 切片页；${errors.length} 个错误，${warnings.length} 个警告`);
  process.exit(errors.length || stale.length ? 1 : 0);
}
if (errors.length) { console.log(`✗ ${errors.length} 个错误，已写出 ${ran.length} 个页面`); process.exit(1); }
console.log(`✓ ${rel(INDEX)}  （${docs.size} 份文档、${featureCount} 个设计 / 切片页、${handWritten.length} 个手写页面；本次写出 ${ran.length} 个，${warnings.length} 个警告）`);
for (const r of ran) console.log(`  ${r}`);
