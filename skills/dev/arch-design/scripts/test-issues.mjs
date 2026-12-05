// 运行：node --test <skill>/scripts/test-issues.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import example from "../examples/interaction-gaps.spec.mjs";

const build = fileURLToPath(new URL("./build.mjs", import.meta.url));
const locations = {
  Step: (s) => s.pages[1].steps[2],
  "Step.to": (s) => s.pages[1].steps[2].to[0],
  "Design.elements": (s) => s.pages[1].steps[2].design.elements[1],
  "Design.links": (s) => s.pages[1].steps[2].design.links[1],
};
function check(spec) {
  const dir = mkdtempSync(join(tmpdir(), "arch-issues-test-"));
  try {
    const path = join(dir, "spec.json");
    writeFileSync(path, JSON.stringify(spec));
    return spawnSync(process.execPath, [build, path, "--check"], { encoding: "utf8" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
test("红黄混合问题与未开放节点可通过校验", () => {
  const result = check(example);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /0 个警告/);
});
test("缺设计版本时拒绝", () => {
  const spec = structuredClone(example);
  delete spec.meta.version;
  delete spec.meta.changes;
  const result = check(spec);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /meta\.version/);
  assert.match(result.stderr, /meta\.changes/);
});
test("变更记录与版本不一致时拒绝", () => {
  const spec = structuredClone(example);
  spec.meta.version = 3;
  const result = check(spec);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /meta\.changes\[0\]\.version 必须等于 meta\.version/);
});
test("旧 spec 无 issues 保持兼容", () => {
  const path = fileURLToPath(new URL("../examples/order.spec.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [build, path, "--check"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /0 个警告/);
});
const valid = { status: "missing", text: "缺少请求字段", source: "契约 v1 § 2" };
const invalid = [
  ["非数组", { ...valid }, /issues 须为数组/],
  ["非法枚举", [{ ...valid, status: "risk" }], /status 须为 missing\/unverified/],
  ["空白说明", [{ ...valid, text: "  " }], /text 须为非空文本/],
  ["缺依据", [{ status: "unverified", text: "字段待确认" }], /source 须为非空文本/],
  ["空白依据", [{ ...valid, source: "\n\t" }], /source 须为非空文本/],
];
for (const [name, locate] of Object.entries(locations)) for (const [label, issues, expected] of invalid) {
  test(`${name} 拒绝${label}`, () => {
    const spec = structuredClone(example);
    locate(spec).issues = issues;
    const result = check(spec);
    assert.equal(result.status, 1);
    assert.match(result.stderr, expected);
  });
}
