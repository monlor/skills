// project-docs 构建测试：node --test <skill>/scripts/test-docs.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "docs.mjs");

function project(files) {
  const root = mkdtempSync(join(tmpdir(), "project-docs-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const run = (...args) => spawnSync(process.execPath, [DOCS, ...args, "--root", root], { encoding: "utf8", env: { ...process.env, AGENT_HTML_HOME: join(root, ".tmp-html") } });
  return { root, run, read: (p) => readFileSync(join(root, p), "utf8"), done: () => rmSync(root, { recursive: true, force: true }) };
}
const doc = (obj) => `export default ${JSON.stringify(obj, null, 2)};\n`;
const GLOSSARY = doc({ kind: "glossary", title: "订单术语表", summary: "订单相关用语", data: { terms: [{ term: "订单", meaning: "一次购买请求", avoid: ["购物单"] }] }, links: ["adr/0001-event-sourcing"] });
const ADR = doc({ kind: "adr", title: "订单使用事件溯源", summary: "写模型改为事件溯源", status: "accepted", date: "2026-10-14", body: "## 背景\n旧模型难以审计。\n\n## 决定\n订单写模型使用事件溯源。" });

test("构建页面、总览与相关链接，再次构建跳过未改动页面", () => {
  const p = project({ "docs/src/glossary.mjs": GLOSSARY, "docs/src/adr/0001-event-sourcing.mjs": ADR });
  try {
    let r = p.run("build");
    assert.equal(r.status, 0, r.stderr + r.stdout);
    for (const f of ["docs/glossary.html", "docs/adr/0001-event-sourcing.html", "docs/index.html"]) assert.ok(existsSync(join(p.root, f)), f);
    const glossary = p.read("docs/glossary.html");
    assert.match(glossary, /^<!-- project-docs: generated from docs\/src\/glossary\.mjs hash=/);
    assert.match(glossary, /href="adr\/0001-event-sourcing\.html"/);
    assert.match(glossary, /购物单/);
    const index = p.read("docs/index.html");
    assert.match(index, /href="glossary\.html"/);
    assert.match(index, /href="adr\/0001-event-sourcing\.html"/);
    r = p.run("build");
    assert.match(r.stdout, /本次写出 0 个/);
    assert.equal(p.run("check").status, 0);
  } finally { p.done(); }
});

test("check 发现过期页面与 docs 下的 Markdown", () => {
  const p = project({ "docs/src/glossary.mjs": GLOSSARY, "docs/src/adr/0001-event-sourcing.mjs": ADR });
  try {
    assert.equal(p.run("build").status, 0);
    writeFileSync(join(p.root, "docs/src/adr/0001-event-sourcing.mjs"), ADR.replace("旧模型难以审计", "旧模型无法审计"));
    let r = p.run("check");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /stale .*\n\s+docs\/adr\/0001-event-sourcing\.html/);
    writeFileSync(join(p.root, "docs/GLOSSARY.md"), "# old\n");
    r = p.run("check");
    assert.match(r.stderr, /docs\/GLOSSARY\.md：docs\/ 下不放 Markdown/);
  } finally { p.done(); }
});

test("校验：缺 title、错误 status、悬空链接、ADR 路径", () => {
  const p = project({
    "docs/src/a.mjs": doc({ kind: "note", body: "## A\n正文" }),
    "docs/src/adr/x.mjs": doc({ kind: "adr", title: "坏 ADR", status: "done", body: "## A\n正文", links: ["nope"] }),
  });
  try {
    const r = p.run("build");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /a\.mjs：缺 title/);
    assert.match(r.stderr, /status 须为 proposed/);
    assert.match(r.stderr, /"nope" 不存在/);
    assert.match(r.stderr, /ADR 放在 docs\/adr\/NNNN-<slug>\.html/);
    assert.ok(!existsSync(join(p.root, "docs/index.html")));
  } finally { p.done(); }
});

test("index.mjs 只配置总览；辅助模块与手写页面", () => {
  const p = project({
    "docs/src/index.mjs": doc({ kind: "index", title: "Shop 文档", summary: "全部设计", body: "## 从这里开始\n先读术语表。" }),
    "docs/src/lib/helpers.mjs": "export const x = 1;\n",
    "docs/src/glossary.mjs": doc({ kind: "glossary", title: "术语表", summary: "用语", data: { terms: [{ term: "订单", meaning: "一次购买请求" }] } }),
    "docs/lessons/0001-intro.html": "<html><head><title>第一课</title></head><body></body></html>",
  });
  try {
    const r = p.run("build");
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const index = p.read("docs/index.html");
    assert.match(index, /Shop 文档/);
    assert.match(index, /从这里开始/);
    assert.match(index, /href="lessons\/0001-intro\.html"/);
    assert.ok(!existsSync(join(p.root, "docs/lib/helpers.html")));
  } finally { p.done(); }
});

const AM = join(dirname(DOCS), "../../answer-me-with-html/scripts/am.mjs");
const amPage = (path, draft) => {
  const r = spawnSync(process.execPath, [AM, "render", "-", "-o", path, "--no-open"], { input: draft, encoding: "utf8" });
  assert.match(r.stdout, /✓/, r.stdout + r.stderr);
};

test("手写 am 页：不需要 .mjs，总览自动收录并校验 kind、status、链接", () => {
  const p = project({ "docs/src/glossary.mjs": GLOSSARY });
  try {
    const adr = join(p.root, "docs/adr/0001-event-sourcing.html");
    mkdirSync(dirname(adr), { recursive: true });
    amPage(adr, "---\ntitle: 订单使用事件溯源\nsubtitle: 写模型改为事件溯源\nkind: adr\nstatus: accepted\ndate: 2026-10-14\nlinks: glossary\n---\n## 决定\n订单写模型使用事件溯源。\n");
    let r = p.run("build");
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const index = p.read("docs/index.html");
    assert.match(index, /href="adr\/0001-event-sourcing\.html"/);
    assert.match(index, /写模型改为事件溯源/);
    assert.ok(!/<!-- project-docs:/.test(p.read("docs/adr/0001-event-sourcing.html").slice(0, 400)), "不改写手写页");
    assert.equal(p.run("check").status, 0);
    const src = p.run("source", "adr/0001-event-sourcing");
    assert.equal(src.status, 0, src.stderr);
    assert.match(src.stdout, /^---\ntitle: 订单使用事件溯源\n/);
    assert.match(src.stdout, /订单写模型使用事件溯源。/);
    // 坏 status、悬空链接、结构化类型不能是手写页
    amPage(adr, "---\ntitle: 坏 ADR\nkind: adr\nstatus: done\nlinks: nope\n---\n## 决定\n正文\n");
    amPage(join(p.root, "docs/glossary2.html"), "---\ntitle: 术语\nkind: glossary\n---\n## A\n正文\n");
    r = p.run("check");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /status 须为 proposed/);
    assert.match(r.stderr, /"nope" 不存在/);
    assert.match(r.stderr, /glossary 有结构化数据/);
  } finally { p.done(); }
});

test("tmp 给出项目外的临时页面路径", () => {
  const p = project({});
  try {
    const r = p.run("tmp", "Plan checkout");
    assert.equal(r.status, 0);
    assert.match(r.stdout.trim(), /\.tmp-html\/project-docs-[^/]+\/\d{8}-\d{6}-plan-checkout\.html$/);
  } finally { p.done(); }
});
