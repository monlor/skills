// 运行：node --test <skill>/scripts/test-build.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import example from "../examples/slices.spec.mjs";

const build = fileURLToPath(new URL("./build.mjs", import.meta.url));
const archSrc = fileURLToPath(new URL("../examples/architecture.spec.mjs", import.meta.url));

// 在临时 feature 目录里放 design/architecture.spec.mjs 与 issues/issue-design.spec.json
function feature(spec, arch) {
  const root = mkdtempSync(join(tmpdir(), "issue-design-test-"));
  mkdirSync(join(root, "design"));
  mkdirSync(join(root, "issues"));
  if (arch) writeFileSync(join(root, "design", "architecture.spec.mjs"), `export default ${JSON.stringify(arch)};\n`);
  else copyFileSync(archSrc, join(root, "design", "architecture.spec.mjs"));
  const s = structuredClone(spec);
  s.meta.design = "../design/architecture.spec.mjs";
  const path = join(root, "issues", "issue-design.spec.json");
  writeFileSync(path, JSON.stringify(s));
  const run = (...args) => spawnSync(process.execPath, [build, path, ...args], { encoding: "utf8", cwd: root });
  return { root, path, run, done: () => rmSync(root, { recursive: true, force: true }) };
}
function check(spec) { const f = feature(spec); try { return f.run("--check"); } finally { f.done(); } }

test("示例通过，架构页齐全时无警告", () => {
  const f = feature(example);
  try {
    writeFileSync(join(f.root, "design.html"), "<!-- 生成物，勿手改。设计版本 v1。 -->");
    const r = f.run("--check");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /0 个警告/);
  } finally { f.done(); }
});
test("缺版本时拒绝", () => {
  const s = structuredClone(example);
  delete s.meta.version;
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /meta\.version/);
});
test("引用不存在的目录项时拒绝", () => {
  const s = structuredClone(example);
  s.slices[2].design.elements.push({ ref: "api:nope", change: "new" });
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /引用不存在：api:nope/);
});
test("连线端点不在设计图中时拒绝", () => {
  const s = structuredClone(example);
  s.slices[2].design.links.push({ from: "api:notify.getPreference", to: "api:mailer.send" });
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /不在本切片设计图 elements 中/);
});
test("架构步骤不存在时拒绝", () => {
  const s = structuredClone(example);
  s.slices[0].arch = { page: "notify", step: "ghost" };
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /架构步骤不存在/);
});
test("非法 change 与 issues 时拒绝", () => {
  const s = structuredClone(example);
  s.slices[2].design.elements[0].change = "delete";
  s.slices[2].design.elements[1].issues = [{ status: "risk", text: "x", source: " " }];
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /change 须为 new\/modify\/use/);
  assert.match(r.stderr, /status 须为 missing\/unverified/);
  assert.match(r.stderr, /source 须为非空文本/);
});
test("没有架构 spec 时拒绝并提示先执行 arch-design", () => {
  const f = feature(example);
  try {
    rmSync(join(f.root, "design"), { recursive: true });
    const r = f.run("--check");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /未找到架构 spec/);
    assert.match(r.stderr, /请先执行 arch-design/);
  } finally { f.done(); }
});
test("省略 meta.design 时按约定查找 design/architecture.spec.mjs", () => {
  const f = feature(example);
  try {
    const s = JSON.parse(readFileSync(f.path, "utf8"));
    delete s.meta.design;
    writeFileSync(f.path, JSON.stringify(s));
    const r = f.run("--check");
    assert.equal(r.status, 0, r.stderr);
  } finally { f.done(); }
});
test("非 arch-design spec 时拒绝", () => {
  const f = feature(example);
  try {
    writeFileSync(join(f.root, "design", "architecture.spec.mjs"), "export default { meta: {} };");
    const r = f.run("--check");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /不是 arch-design spec/);
  } finally { f.done(); }
});
test("没有设计图时拒绝，只复用时警告", () => {
  let s = structuredClone(example);
  delete s.slices[2].design;
  let r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /没有设计图/);
  s = structuredClone(example);
  s.slices[0].design = { fromArch: true };
  r = check(s);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /没有标记 new \/ modify/);
});
test("design.html 缺失或版本落后时警告", () => {
  const f = feature(example);
  try {
    let r = f.run("--check");
    assert.match(r.stderr, /design\.html 不存在/);
    writeFileSync(join(f.root, "design.html"), "<!-- 生成物，勿手改。设计版本 v0。 -->");
    r = f.run("--check");
    assert.match(r.stderr, /design\.html 是 v0，架构 spec 是 v1/);
  } finally { f.done(); }
});
test("核对：同一元素多张新增、未依赖新增方时拒绝", () => {
  let s = structuredClone(example);
  s.slices[2].design.elements.push({ ref: "api:notify.getPreference", change: "new" });
  let r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /被多张 Issue 标为新增/);
  s = structuredClone(example);
  s.slices[1].blockedBy = ["decision:default-channel"];
  r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /02-save-preference 依赖 table:notify_preference，它由 01-preference-page 新增/);
});
test("核对：代码已存在却标新增、未覆盖步骤、缺代码核对时警告", () => {
  const s = structuredClone(example);
  s.review.code[0].status = "exists";
  s.review.code.pop();
  delete s.slices[1].arch;
  s.slices[1].design.fromArch = false;
  const r = check(s);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /代码中已存在，却由 01-preference-page 标为新增/);
  assert.match(r.stderr, /1 个架构步骤未被 Issue 覆盖/);
  assert.match(r.stderr, /1 个 Issue 涉及的自有元素缺代码核对/);
});
test("exclude 消除未覆盖警告，omit 去掉带入元素", () => {
  const s = structuredClone(example);
  delete s.slices[1].arch;
  s.slices[1].design.fromArch = false;
  s.exclude = [{ target: "notify/save-pref", reason: "示例：下期" }];
  s.slices[0].design.omit = ["module:user"];
  const f = feature(s);
  try {
    writeFileSync(join(f.root, "design.html"), "<!-- 生成物，勿手改。设计版本 v1。 -->");
    const r = f.run("--outline");
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /未被 Issue 覆盖/);
    assert.match(r.stdout, /# 通知偏好（示例） · Issue 大纲/);
    assert.match(r.stdout, /1\. \*\*01 查看通知偏好\*\* — Blocked by：无/);
    assert.match(r.stdout, /排除 1/);
    s.exclude[0].target = "notify/ghost";
    writeFileSync(f.path, JSON.stringify({ ...s, meta: { ...s.meta, design: "../design/architecture.spec.mjs" } }));
    assert.match(f.run("--check").stderr, /exclude\[0\]\.target 不存在/);
  } finally { f.done(); }
});
test("标灰步骤与本期不实现的自有元素自动排除", async () => {
  const s = structuredClone(example);
  const arch = await import("../examples/architecture.spec.mjs").then((m) => structuredClone(m.default));
  arch.catalog.apis.push(
    { id: "notify.registerLater", owner: "notify", kind: "http", name: "后续注册", method: "POST", path: "/api/notify/later" },
    { id: "notify.shared", owner: "notify", kind: "http", name: "共用查询", desc: "本期不实现的说明不能放过开放步骤", method: "GET", path: "/api/notify/shared" },
  );
  arch.pages[0].steps.push({
    id: "later", lane: "notify", title: "后续注册", off: true, to: [],
    design: { summary: "自动注册", elements: ["api:notify.registerLater", "api:notify.shared"], rules: [{ text: "本期不实现", level: "rule" }] },
  });
  arch.pages[0].steps[0].design.elements.push("api:notify.shared");
  const f = feature(s, arch);
  try {
    const r = f.run("--outline");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /架构未开放 1/);
    assert.match(r.stdout, /排除 1/);
    assert.doesNotMatch(r.stdout, /notify\.registerLater/);
    assert.match(r.stdout, /notify\.shared/);
  } finally { f.done(); }
});
test("--outline 不写文件，且与输出路径互斥", () => {
  const f = feature(example);
  try {
    assert.equal(f.run("--outline", "out.html").status, 2);
    assert.equal(f.run("--outline").status, 0);
    assert.throws(() => readFileSync(join(f.root, "issues.html")));
  } finally { f.done(); }
});
test("HTML 嵌入每张 Issue 的 Markdown 与被引用的目录项", () => {
  const f = feature(example);
  try {
    const r = f.run();
    assert.equal(r.status, 0, r.stderr);
    const html = readFileSync(join(f.root, "issues.html"), "utf8");
    const data = JSON.parse(html.match(/<script type="application\/json" id="issue-spec">([\s\S]*?)<\/script>/)[1]);
    assert.equal(data.slices.length, 3);
    for (const s of data.slices) assert.match(s.markdown, new RegExp(`# ${String(s.n).padStart(2, "0")}: `));
    assert.deepEqual(data.catalog.api.map((x) => x.id).sort(), ["mailer.send", "notify.getPreference", "notify.savePreference"]);
    assert.equal(data.meta.self, "notify");
    assert.equal(data.review.steps.length, 2);
    assert.equal(data.review.items.length, 4);
  } finally { f.done(); }
});

test("comments：合法时嵌入 Markdown，缺 author 时拒绝；complete 不再因 ready 状态警告", () => {
  const s = structuredClone(example);
  s.slices[0].completion = "complete";
  s.slices[0].status = "ready-for-agent";
  s.slices[0].comments = [{ date: "2026-10-15", author: "agent", text: "已在 abc123 完成" }];
  const f = feature(s);
  try {
    writeFileSync(join(f.root, "design.html"), "<!-- 生成物，勿手改。设计版本 v1。 -->");
    const ok = f.run();
    assert.equal(ok.status, 0, ok.stderr);
    assert.doesNotMatch(ok.stderr + ok.stdout, /应回到 needs-triage/);
  } finally { f.done(); }
  delete s.slices[0].comments[0].author;
  const r = check(s);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /comments\[0\] 须有 date \/ author \/ text/);
});
