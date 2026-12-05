import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  buildEgoScript,
  buildPayload,
  compressContent,
  compressTitle,
  normalizeMode,
  parseEgoArgs,
  parseEgoResult,
  parseImageTextMarkdown,
  prepareEgoBodyImage,
  resolveEgoBin,
  toSafeJsLiteral,
  WECHAT_WEB_GIF_MAX_SIZE,
  type EgoPayload,
} from "./wechat-ego.ts";
import { planRoute } from "./wechat-post.ts";
import { getWechatExtendConfigPaths, loadWechatExtendConfig, resolveAccount } from "./wechat-extend-config.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function isolateConfig(t: { after: (fn: () => void) => void }): string {
  // realpath: on macOS os.tmpdir() is a /var symlink and process.cwd() reports /private/var.
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "wechat-ego-test-")));
  const prev = { cwd: process.cwd(), HOME: process.env.HOME, XDG: process.env.XDG_CONFIG_HOME };
  process.chdir(dir);
  process.env.HOME = dir;
  process.env.XDG_CONFIG_HOME = path.join(dir, ".config");
  t.after(() => {
    process.chdir(prev.cwd);
    if (prev.HOME === undefined) delete process.env.HOME; else process.env.HOME = prev.HOME;
    if (prev.XDG === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prev.XDG;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

test("normalizeMode accepts English and Chinese post types", () => {
  assert.equal(normalizeMode("article"), "article");
  assert.equal(normalizeMode("文章"), "article");
  assert.equal(normalizeMode("贴图"), "image-text");
  assert.equal(normalizeMode("图文"), "image-text");
  assert.equal(normalizeMode("image-text"), "image-text");
  assert.equal(normalizeMode("video"), undefined);
});

test("parseEgoArgs reads mode, files and ego options", () => {
  const args = parseEgoArgs([
    "image-text", "--markdown", "note.md", "--images", "./imgs", "--submit",
    "--space", "7", "--login-wait", "5", "--close", "--method", "ego",
  ]);
  assert.equal(args.mode, "image-text");
  assert.equal(args.markdownFile, "note.md");
  assert.equal(args.imagesDir, "./imgs");
  assert.equal(args.submit, true);
  assert.equal(args.spaceId, 7);
  assert.equal(args.loginWaitSeconds, 5);
  assert.equal(args.keep, "none");
});

test("parseEgoArgs treats a positional file as markdown or html", () => {
  assert.equal(parseEgoArgs(["article", "post.md"]).markdownFile, "post.md");
  assert.equal(parseEgoArgs(["article", "post.html"]).htmlFile, "post.html");
  assert.equal(parseEgoArgs(["post.md", "--no-cite"]).citeStatus, false);
});

test("parseEgoArgs rejects other methods and unknown flags", () => {
  assert.throws(() => parseEgoArgs(["--method", "browser"]), /only handles --method ego/);
  assert.throws(() => parseEgoArgs(["--bogus"]), /Unknown argument/);
  assert.throws(() => parseEgoArgs(["--keep", "some"]), /Invalid --keep/);
});

test("image-text markdown parsing and compression follow wechat-browser rules", () => {
  const meta = parseImageTextMarkdown("---\ntitle: \"测试标题\"\nauthor: 宝玉\n---\n# H1\n\n第一段\n\n![img](a.png)\n第二段\n");
  assert.deepEqual(meta, { title: "测试标题", author: "宝玉", content: "第一段\n第二段" });
  assert.equal(parseImageTextMarkdown("# Only H1\nbody").title, "Only H1");
  assert.ok(compressTitle("如何在一天内彻底重塑你的人生并且获得自由的灵魂") .length <= 20);
  assert.equal(compressTitle("短标题"), "短标题");
  assert.ok(compressContent("a".repeat(600) + "\n" + "b".repeat(600)).length <= 1000);
});

test("toSafeJsLiteral escapes line separators", () => {
  assert.equal(toSafeJsLiteral("a\u2028b\u2029c"), '"a\\u2028b\\u2029c"');
});

test("parseEgoResult returns the last result line", () => {
  const out = [
    "[wechat-ego] Task space: 3",
    'EGO_RESULT {"status":"login_required","spaceId":3}',
    "noise",
    'EGO_RESULT {"status":"ok","spaceId":3,"appmsgid":"42"}',
  ].join("\n");
  assert.deepEqual(parseEgoResult(out), { status: "ok", spaceId: 3, appmsgid: "42" });
  assert.equal(parseEgoResult("no result"), null);
});

test("resolveEgoBin prefers explicit path and falls back to env", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ego-bin-"));
  const bin = path.join(dir, "ego-browser");
  fs.writeFileSync(bin, "#!/bin/sh\n", { mode: 0o755 });
  try {
    assert.equal(resolveEgoBin(bin, { PATH: "" }), bin);
    assert.equal(resolveEgoBin(undefined, { PATH: "", EGO_BROWSER_BIN: bin }), bin);
    assert.equal(resolveEgoBin(undefined, { PATH: dir }), bin);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("generated ego script embeds the payload and is valid async JavaScript", () => {
  const payload: EgoPayload = {
    mode: "image-text",
    spaceId: null,
    spaceName: "wechat-image-text-test",
    profileId: null,
    loginWaitMs: 1000,
    keep: "editor",
    imageText: { title: "标题 </script>", content: "内容\u2028", images: ["/tmp/a.png"], submit: false },
  };
  const script = buildEgoScript(payload);
  assert.ok(script.startsWith("const PAYLOAD = {"));
  assert.match(script, /EGO_RESULT/);
  // ego-browser nodejs runs ESM with top-level await; compile as an async function body.
  assert.doesNotThrow(() => new vm.Script(`(async () => {\n${script}\n})`));
});

test("runner uses only documented ego-browser APIs", () => {
  const runner = fs.readFileSync(path.join(__dirname, "wechat-ego-runner.mjs"), "utf8");
  for (const forbidden of ["locator(", "getByRole(", "playwright", "process.env", "chromium"]) {
    assert.equal(runner.includes(forbidden), false, `runner must not use ${forbidden}`);
  }
  assert.match(runner, /task\.handOff\(\)/);
  assert.match(runner, /task\.finish\(\{ keep \}\)/);
});

test("buildPayload prepares an image-text payload with absolute image paths", async (t) => {
  const dir = isolateConfig(t);
  fs.mkdirSync(path.join(dir, "imgs"));
  fs.writeFileSync(path.join(dir, "imgs", "02.png"), "x");
  fs.writeFileSync(path.join(dir, "imgs", "01.jpg"), "x");
  fs.writeFileSync(path.join(dir, "imgs", "notes.txt"), "x");
  fs.writeFileSync(path.join(dir, "note.md"), "# 一个很长很长的标题用来测试压缩功能是否正常工作的情况\n\n正文第一段\n");

  const args = parseEgoArgs(["image-text", "--markdown", "note.md", "--images", "imgs", "--submit"]);
  const payload = await buildPayload(args, new Date("2026-12-04T00:00:00Z"));
  assert.equal(payload.mode, "image-text");
  assert.equal(payload.spaceName, "wechat-image-text-20261204T000000");
  assert.deepEqual(payload.imageText!.images, [path.join(dir, "imgs", "01.jpg"), path.join(dir, "imgs", "02.png")]);
  assert.ok(payload.imageText!.title.length <= 20);
  assert.equal(payload.imageText!.content, "正文第一段");
  assert.equal(payload.imageText!.submit, true);
});

test("buildPayload reads HTML articles and applies EXTEND.md default_author", async (t) => {
  const dir = isolateConfig(t);
  fs.mkdirSync(path.join(dir, ".baoyu-skills", "baoyu-post-to-wechat"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".baoyu-skills", "baoyu-post-to-wechat", "EXTEND.md"), "default_author: 宝玉\ndefault_publish_method: ego\n");
  fs.writeFileSync(path.join(dir, "post.html"), "<html><head><title>HTML 标题</title></head><body><div id=\"output\"><p>hi</p></div></body></html>");

  const payload = await buildPayload(parseEgoArgs(["article", "post.html"]));
  assert.equal(payload.article!.title, "HTML 标题");
  assert.equal(payload.article!.author, "宝玉");
  assert.match(payload.article!.html, /id="output"/);
  assert.deepEqual(payload.article!.contentImages, []);
});

test("wechat-post routes methods without changing per-method scripts", () => {
  const ego = planRoute("ego", "article", ["post.md", "--theme", "grace"]);
  assert.equal(path.basename(ego.script), "wechat-ego.ts");
  assert.deepEqual(ego.args, ["article", "--markdown", "post.md", "--theme", "grace"]);

  const browser = planRoute("browser", "image-text", ["--markdown", "n.md", "--images", "imgs"]);
  assert.equal(path.basename(browser.script), "wechat-browser.ts");

  const article = planRoute("browser", "article", ["post.html"]);
  assert.equal(path.basename(article.script), "wechat-article.ts");
  assert.deepEqual(article.args, ["--html", "post.html"]);

  const remote = planRoute("remote-api", "article", ["--markdown", "post.md", "--theme", "default"]);
  assert.equal(path.basename(remote.script), "wechat-api.ts");
  assert.deepEqual(remote.args, ["post.md", "--theme", "default", "--remote"]);

  assert.throws(() => planRoute("api", "image-text", ["n.md"]), /browser or --method ego/);
});

test("runner focuses the article body via DOM focus, not a center click on ProseMirror", () => {
  const runner = fs.readFileSync(path.join(__dirname, "wechat-ego-runner.mjs"), "utf8");
  // A center click can land on WeChat's guide <img> overlay ("<img> intercepts pointer events").
  assert.doesNotMatch(runner, /\.click\(BODY_EDITOR_SELECTOR\s*,\s*\{\s*label/);
  assert.match(runner, /async function focusArticleBody\(/);
  assert.match(runner, /editor\.focus\(\{ preventScroll: true \}\)/);
  assert.match(runner, /range\.collapse\(true\)/);
  assert.match(runner, /await focusArticleBody\(editor\);\n/);
});

test("EXTEND.md lookup falls back to the OS account home when $HOME is a sandbox", () => {
  const paths = getWechatExtendConfigPaths({
    cwd: "/work",
    env: { HOME: "/sandbox" },
    accountHome: "/Users/me",
  });
  assert.deepEqual(paths, [
    "/work/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/sandbox/.config/baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/sandbox/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/Users/me/.config/baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/Users/me/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
  ]);
});

test("EXTEND.md lookup keeps the upstream order and honours XDG_CONFIG_HOME", () => {
  const same = getWechatExtendConfigPaths({ cwd: "/w", env: { HOME: "/h" }, accountHome: "/h" });
  assert.deepEqual(same, [
    "/w/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/h/.config/baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/h/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
  ]);
  const xdg = getWechatExtendConfigPaths({ cwd: "/w", env: { HOME: "/h", XDG_CONFIG_HOME: "/x" }, accountHome: "/h" });
  assert.deepEqual(xdg, [
    "/w/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/x/baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
    "/h/.baoyu-skills/baoyu-post-to-wechat/EXTEND.md",
  ]);
});

test("~/.config EXTEND.md under the account home resolves default_publish_method", () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "wechat-xdg-")));
  try {
    const accountHome = path.join(root, "account");
    const file = path.join(accountHome, ".config", "baoyu-skills", "baoyu-post-to-wechat", "EXTEND.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "default_publish_method: ego\ndefault_author: Lumzel\n");
    const paths = getWechatExtendConfigPaths({ cwd: root, env: { HOME: path.join(root, "sandbox") }, accountHome });
    const resolved = resolveAccount(loadWechatExtendConfig(paths));
    assert.equal(resolved.default_publish_method, "ego");
    assert.equal(resolved.default_author, "Lumzel");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("parseEgoArgs accepts --cover and --source-url for article mode", () => {
  const args = parseEgoArgs([
    "article", "post.md", "--cover", "./cover.png", "--source-url", "https://www.lumzel.app/zh/blog/demo/",
  ]);
  assert.equal(args.cover, "./cover.png");
  assert.equal(args.sourceUrl, "https://www.lumzel.app/zh/blog/demo/");
});

test("prepareEgoBodyImage keeps animated GIFs untouched under 10MB and rejects >10MB GIFs", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wechat-ego-gif-"));
  try {
    const smallGif = path.join(dir, "demo.gif");
    // Minimal GIF89a header + trailer
    const gifBytes = Buffer.from("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b", "hex");
    fs.writeFileSync(smallGif, gifBytes);

    const kept = await prepareEgoBodyImage(smallGif, dir);
    assert.equal(kept, smallGif);

    const oversizedGif = path.join(dir, "huge.gif");
    const huge = Buffer.alloc(WECHAT_WEB_GIF_MAX_SIZE + 16);
    gifBytes.copy(huge, 0);
    fs.writeFileSync(oversizedGif, huge);
    await assert.rejects(() => prepareEgoBodyImage(oversizedGif, dir), /10MB web editor limit/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("buildPayload resolves cover, source_url, and animated GIF body images for HTML articles", async (t) => {
  const dir = isolateConfig(t);
  const coverPath = path.join(dir, "cover.png");
  const gifPath = path.join(dir, "demo.gif");
  fs.writeFileSync(coverPath, Buffer.from("89504e470d0a1a0a", "hex"));
  fs.writeFileSync(gifPath, Buffer.from("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b", "hex"));
  fs.writeFileSync(
    path.join(dir, "post.html"),
    `<html><head><title>GIF & Cover</title><meta name="cover" content="./cover.png"><meta name="source_url" content="https://example.com/post"></head><body><div id="output"><img src="WECHATIMGPH_1" data-local-path="${gifPath}"></div></body></html>`,
  );

  const payload = await buildPayload(parseEgoArgs(["article", "post.html"]));
  assert.equal(payload.article!.cover, coverPath);
  assert.equal(payload.article!.sourceUrl, "https://example.com/post");
  assert.equal(payload.article!.contentImages.length, 1);
  assert.equal(payload.article!.contentImages[0]!.uploadPath, gifPath);
});

test("runner includes cover upload and source URL helpers and valid syntax", () => {
  const runner = fs.readFileSync(path.join(__dirname, "wechat-ego-runner.mjs"), "utf8");
  assert.match(runner, /async function uploadArticleCover\(/);
  assert.match(runner, /async function fillSourceUrl\(/);
  assert.match(runner, /#js_cover_area/);
  assert.match(runner, /#js_article_url_area/);
  assert.doesNotThrow(() => new vm.Script(`(async () => {\n${buildEgoScript({
    mode: "article",
    spaceId: null,
    spaceName: "test",
    profileId: null,
    loginWaitMs: 1000,
    keep: "editor",
    article: {
      title: "t",
      author: "a",
      summary: "s",
      cover: "/tmp/cover.png",
      sourceUrl: "https://example.com",
      html: "<p>hi</p>",
      contentImages: [],
      content: "",
      leadingImages: [],
    },
  })}\n})`));
});
