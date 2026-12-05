import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { loadWechatExtendConfig, resolveAccount } from "./wechat-extend-config.ts";

// Publish to WeChat Official Account through Ego Lite (`ego-browser nodejs`).
// Reuses the mp.weixin.qq.com login already present in the Ego Lite browser:
// no Chrome CDP port, no API credentials, no IP allowlist.
//
// This file prepares everything in Bun (markdown rendering via md-to-wechat.ts,
// image preprocessing, metadata), embeds it as PAYLOAD in front of
// wechat-ego-runner.mjs, and pipes that script to `ego-browser nodejs`.

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNNER_PATH = path.join(SCRIPT_DIR, "wechat-ego-runner.mjs");
const MD_TO_WECHAT_PATH = path.join(SCRIPT_DIR, "md-to-wechat.ts");
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp)$/i;

export type EgoMode = "article" | "image-text";
export type EgoKeep = "editor" | "none" | "all";

export interface EgoCliArgs {
  mode?: EgoMode;
  markdownFile?: string;
  htmlFile?: string;
  title?: string;
  content?: string;
  author?: string;
  summary?: string;
  cover?: string;
  sourceUrl?: string;
  theme?: string;
  color?: string;
  citeStatus: boolean;
  images: string[];
  imagesDir?: string;
  submit: boolean;
  account?: string;
  spaceId?: number;
  profileId?: string;
  loginWaitSeconds: number;
  keep: EgoKeep;
  egoBin?: string;
  dryRun: boolean;
  printScript?: string;
  help: boolean;
}

export interface ArticleImage {
  placeholder: string;
  localPath: string;
  uploadPath: string;
}

export interface EgoPayload {
  mode: EgoMode;
  spaceId: number | null;
  spaceName: string;
  profileId: string | null;
  loginWaitMs: number;
  keep: EgoKeep;
  article?: {
    title: string;
    author: string;
    summary: string;
    cover?: string;
    sourceUrl?: string;
    html: string;
    contentImages: ArticleImage[];
    content: string;
    leadingImages: string[];
  };
  imageText?: {
    title: string;
    content: string;
    images: string[];
    submit: boolean;
  };
}

export interface EgoResult {
  status: "ok" | "login_required" | "error";
  spaceId?: number | null;
  message?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

export function normalizeMode(value: string | undefined): EgoMode | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (["article", "articles", "文章", "news"].includes(v)) return "article";
  if (["image-text", "imagetext", "image_text", "贴图", "图文", "newspic"].includes(v)) return "image-text";
  return undefined;
}

export function parseEgoArgs(argv: string[]): EgoCliArgs {
  const args: EgoCliArgs = {
    citeStatus: true,
    images: [],
    submit: false,
    loginWaitSeconds: 20,
    keep: "editor",
    dryRun: false,
    help: false,
  };

  const rest = [...argv];
  const first = rest[0];
  if (first && !first.startsWith("-")) {
    const mode = normalizeMode(first);
    if (mode) {
      args.mode = mode;
      rest.shift();
    }
  }

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    const next = rest[i + 1];
    const take = (): string => {
      if (next === undefined) throw new Error(`Missing value for ${arg}`);
      i++;
      return next;
    };
    switch (arg) {
      case "--help": case "-h": args.help = true; break;
      case "--type": case "--mode": {
        const raw = take();
        const mode = normalizeMode(raw);
        if (!mode) throw new Error(`Unknown post type: ${raw} (use article or image-text)`);
        args.mode = mode;
        break;
      }
      case "--method": {
        const method = take();
        if (method !== "ego") throw new Error(`wechat-ego.ts only handles --method ego (got ${method}); use wechat-post.ts to route other methods`);
        break;
      }
      case "--markdown": args.markdownFile = take(); break;
      case "--html": args.htmlFile = take(); break;
      case "--title": args.title = take(); break;
      case "--content": args.content = take(); break;
      case "--author": args.author = take(); break;
      case "--summary": args.summary = take(); break;
      case "--cover": args.cover = take(); break;
      case "--source-url": args.sourceUrl = take(); break;
      case "--theme": args.theme = take(); break;
      case "--color": args.color = take(); break;
      case "--cite": args.citeStatus = true; break;
      case "--no-cite": args.citeStatus = false; break;
      case "--image": args.images.push(take()); break;
      case "--images": args.imagesDir = take(); break;
      case "--submit": args.submit = true; break;
      case "--account": args.account = take(); break;
      case "--space": {
        const raw = take();
        const id = Number.parseInt(raw, 10);
        if (!Number.isFinite(id)) throw new Error(`Invalid --space id: ${raw}`);
        args.spaceId = id;
        break;
      }
      case "--profile-id": args.profileId = take(); break;
      case "--login-wait": {
        const raw = take();
        const seconds = Number.parseInt(raw, 10);
        if (!Number.isFinite(seconds) || seconds < 0) throw new Error(`Invalid --login-wait: ${raw}`);
        args.loginWaitSeconds = seconds;
        break;
      }
      case "--keep": {
        const raw = take();
        if (raw !== "editor" && raw !== "none" && raw !== "all") throw new Error(`Invalid --keep: ${raw} (editor|none|all)`);
        args.keep = raw;
        break;
      }
      case "--close": args.keep = "none"; break;
      case "--ego-bin": args.egoBin = take(); break;
      case "--dry-run": args.dryRun = true; break;
      case "--print-script": args.printScript = take(); break;
      default:
        if (!arg.startsWith("-") && !args.markdownFile && !args.htmlFile) {
          if (/\.html?$/i.test(arg)) args.htmlFile = arg;
          else args.markdownFile = arg;
        } else {
          throw new Error(`Unknown argument: ${arg}`);
        }
    }
  }
  return args;
}

// ---------------------------------------------------------------------------
// Image-text metadata (same rules as wechat-browser.ts)
// ---------------------------------------------------------------------------

export function parseImageTextMarkdown(text: string): { title: string; author: string; content: string } {
  let title = "";
  let author = "";
  const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fmMatch) {
    const fm = fmMatch[1]!;
    const titleMatch = fm.match(/^title:\s*(.+)$/m);
    if (titleMatch) title = titleMatch[1]!.trim().replace(/^["']|["']$/g, "");
    const authorMatch = fm.match(/^author:\s*(.+)$/m);
    if (authorMatch) author = authorMatch[1]!.trim().replace(/^["']|["']$/g, "");
  }
  const body = fmMatch ? text.slice(fmMatch[0].length) : text;
  if (!title) {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1) title = h1[1]!.trim();
  }
  const paragraphs: string[] = [];
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("![") || trimmed.startsWith("---")) continue;
    paragraphs.push(trimmed);
    if (paragraphs.join("\n").length > 1200) break;
  }
  return { title, author, content: paragraphs.join("\n") };
}

export function compressTitle(title: string, maxLen = 20): string {
  if (title.length <= maxLen) return title;
  let t = title;
  for (const prefix of ["如何", "为什么", "什么是", "怎样", "怎么", "关于"]) {
    if (t.startsWith(prefix) && t.length > maxLen) {
      t = t.slice(prefix.length);
      if (t.length <= maxLen) return t;
    }
  }
  const fillers = ["的", "了", "在", "是", "和", "与", "以及", "或者", "或", "还是", "而且", "并且", "但是", "但", "因为", "所以", "如果", "那么", "虽然", "不过", "然而", "——", "…"];
  for (const filler of fillers) {
    if (t.length <= maxLen) break;
    t = t.split(filler).join("");
  }
  return t.length > maxLen ? t.slice(0, maxLen) : t;
}

export function compressContent(content: string, maxLen = 1000): string {
  if (content.length <= maxLen) return content;
  const result: string[] = [];
  let len = 0;
  for (const line of content.split("\n")) {
    if (len + line.length + 1 > maxLen) {
      const remaining = maxLen - len - 1;
      if (remaining > 20) result.push(`${line.slice(0, remaining - 3)}...`);
      break;
    }
    result.push(line);
    len += line.length + 1;
  }
  return result.join("\n");
}

export function listImagesInDir(dir: string): string[] {
  return fs.readdirSync(dir)
    .filter((name) => IMAGE_EXT_RE.test(name))
    .sort()
    .map((name) => path.join(dir, name));
}

// ---------------------------------------------------------------------------
// Script generation and ego-browser invocation
// ---------------------------------------------------------------------------

export function toSafeJsLiteral(value: unknown): string {
  return JSON.stringify(value).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function buildEgoScript(payload: EgoPayload, runnerSource = fs.readFileSync(RUNNER_PATH, "utf-8")): string {
  return `const PAYLOAD = ${toSafeJsLiteral(payload)};\n${runnerSource}`;
}

export function parseEgoResult(output: string): EgoResult | null {
  const lines = output.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const idx = lines[i]!.indexOf("EGO_RESULT ");
    if (idx === -1) continue;
    try {
      return JSON.parse(lines[i]!.slice(idx + "EGO_RESULT ".length)) as EgoResult;
    } catch {
      return null;
    }
  }
  return null;
}

export function resolveEgoBin(explicit?: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const candidates = [
    explicit,
    env.EGO_BROWSER_BIN,
    ...((env.PATH || "").split(path.delimiter).filter(Boolean).map((dir) => path.join(dir, "ego-browser"))),
    path.join(os.homedir(), ".local", "bin", "ego-browser"),
  ].filter((p): p is string => !!p);
  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // keep looking
    }
  }
  return null;
}

function bunCommand(): { cmd: string; prefix: string[] } {
  if (process.versions.bun) return { cmd: process.execPath, prefix: [] };
  return { cmd: "npx", prefix: ["-y", "bun"] };
}

function absolute(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
}

function inferContentType(filePath: string): string {
  switch (path.extname(filePath).toLowerCase()) {
    case ".jpg": case ".jpeg": return "image/jpeg";
    case ".png": return "image/png";
    case ".gif": return "image/gif";
    case ".webp": return "image/webp";
    case ".bmp": return "image/bmp";
    case ".svg": return "image/svg+xml";
    default: return "application/octet-stream";
  }
}

export const WECHAT_WEB_GIF_MAX_SIZE = 10 * 1024 * 1024; // 10MB (WeChat web editor limit)

// WeChat's web editor natively supports animated GIFs (up to 10MB) as mmbiz_gif.
// Keep GIFs untouched so animation is preserved; convert/compress other images as needed.
export async function prepareEgoBodyImage(localPath: string, tempDir: string): Promise<string> {
  const { detectImageFormatFromBuffer, prepareWechatBodyImageUpload } = await import("./wechat-image-processor.ts");
  const buffer = fs.readFileSync(localPath);
  const ext = path.extname(localPath).toLowerCase();
  const detected = detectImageFormatFromBuffer(buffer);
  const isGif = detected?.fileExt === ".gif" || ext === ".gif";

  if (isGif) {
    if (buffer.length > WECHAT_WEB_GIF_MAX_SIZE) {
      throw new Error(
        `Animated GIF ${path.basename(localPath)} is ${(buffer.length / 1024 / 1024).toFixed(2)}MB, exceeding WeChat's 10MB web editor limit. Compress it (e.g. with gifski/gifsicle) instead of flattening it to a static image.`,
      );
    }
    console.error(`[wechat-ego] Keeping animated GIF untouched: ${path.basename(localPath)} (${(buffer.length / 1024 / 1024).toFixed(2)}MB)`);
    return localPath;
  }

  const prepared = await prepareWechatBodyImageUpload({
    buffer,
    filename: path.basename(localPath),
    contentType: detected?.contentType || inferContentType(localPath),
    fileExt: detected?.fileExt || ext,
    fileSize: buffer.length,
  });
  if (!prepared.wasProcessed) return localPath;
  const out = path.join(tempDir, prepared.filename);
  fs.writeFileSync(out, prepared.buffer);
  console.error(`[wechat-ego] Prepared ${path.basename(localPath)} -> ${prepared.filename} (${prepared.processingNotes.join("; ")})`);
  return out;
}

// WeChat cover modal accepts PNG/JPG/GIF/BMP/WebP natively; only validate existence here.
async function prepareCoverImage(localPath: string): Promise<string> {
  if (!fs.existsSync(localPath)) {
    throw new Error(`Cover image not found: ${localPath}`);
  }
  return localPath;
}

function renderMarkdown(args: EgoCliArgs, markdownPath: string): {
  title: string; author: string; summary: string; cover?: string; sourceUrl?: string; htmlPath: string;
  contentImages: Array<{ placeholder: string; localPath: string }>;
} {
  const { cmd, prefix } = bunCommand();
  const mdArgs = [...prefix, MD_TO_WECHAT_PATH, markdownPath];
  if (args.title) mdArgs.push("--title", args.title);
  if (args.theme) mdArgs.push("--theme", args.theme);
  if (args.color) mdArgs.push("--color", args.color);
  if (!args.citeStatus) mdArgs.push("--no-cite");
  const result = spawnSync(cmd, mdArgs, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf-8" });
  if (result.status !== 0) throw new Error(`md-to-wechat.ts failed (exit ${result.status})`);
  return JSON.parse(result.stdout);
}

function htmlMeta(html: string): { title: string; author: string; summary: string; cover: string; sourceUrl: string } {
  const pick = (re: RegExp) => html.match(re)?.[1]?.trim() || "";
  return {
    title: pick(/<title>([^<]+)<\/title>/i),
    author: pick(/<meta\s+name=["']author["']\s+content=["']([^"']+)["']/i),
    summary: pick(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i),
    cover: pick(/<meta\s+name=["']cover["']\s+content=["']([^"']+)["']/i),
    sourceUrl: pick(/<meta\s+name=["'](?:source_url|sourceUrl)["']\s+content=["']([^"']+)["']/i),
  };
}

function htmlLocalImages(html: string): Array<{ placeholder: string; localPath: string }> {
  const images: Array<{ placeholder: string; localPath: string }> = [];
  for (const match of html.matchAll(/<img[^>]*\ssrc=["']([^"']+)["'][^>]*>/gi)) {
    const [tag, src] = match;
    if (!src || src.startsWith("http")) continue;
    const local = tag.match(/data-local-path=["']([^"']+)["']/)?.[1];
    if (local) images.push({ placeholder: src, localPath: local });
  }
  return images;
}

export async function buildPayload(args: EgoCliArgs, now = new Date()): Promise<EgoPayload> {
  const mode = args.mode ?? "article";
  const extConfig = loadWechatExtendConfig();
  const resolved = resolveAccount(extConfig, args.account);
  if (resolved.name) console.error(`[wechat-ego] Account: ${resolved.name} (${resolved.alias})`);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..+$/, "");

  const base = {
    mode,
    spaceId: args.spaceId ?? null,
    spaceName: `wechat-${mode}-${stamp}`,
    profileId: args.profileId ?? null,
    loginWaitMs: args.loginWaitSeconds * 1000,
    keep: args.keep,
  } satisfies Omit<EgoPayload, "article" | "imageText">;

  if (mode === "image-text") {
    let title = args.title || "";
    let content = args.content || "";
    if (args.markdownFile) {
      const meta = parseImageTextMarkdown(fs.readFileSync(absolute(args.markdownFile), "utf-8"));
      title ||= meta.title;
      content ||= meta.content;
    }
    let images = args.images.map(absolute);
    if (args.imagesDir) images = listImagesInDir(absolute(args.imagesDir));
    if (title.length > 20) title = compressTitle(title, 20);
    if (content.length > 1000) content = compressContent(content, 1000);
    if (!title) throw new Error("Title is required (use --title or --markdown)");
    if (!content) throw new Error("Content is required (use --content or --markdown)");
    if (images.length === 0) throw new Error("At least one image is required (use --image or --images)");
    if (images.length > 9) throw new Error(`WeChat image-text posts allow at most 9 images (got ${images.length})`);
    for (const img of images) if (!fs.existsSync(img)) throw new Error(`Image not found: ${img}`);
    return { ...base, imageText: { title, content, images, submit: args.submit } };
  }

  let title = args.title || "";
  let author = args.author || "";
  let summary = args.summary || "";
  let cover = args.cover ? absolute(args.cover) : "";
  let sourceUrl = args.sourceUrl || "";
  let html = "";
  let rawImages: Array<{ placeholder: string; localPath: string }> = [];

  if (args.markdownFile) {
    const mdPath = absolute(args.markdownFile);
    if (!fs.existsSync(mdPath)) throw new Error(`Markdown file not found: ${mdPath}`);
    const parsed = renderMarkdown(args, mdPath);
    title ||= parsed.title;
    author ||= parsed.author;
    summary ||= parsed.summary;
    if (!cover && parsed.cover && !/^https?:\/\//i.test(parsed.cover)) {
      cover = path.isAbsolute(parsed.cover) ? parsed.cover : path.resolve(path.dirname(mdPath), parsed.cover);
    }
    sourceUrl ||= parsed.sourceUrl || "";
    html = fs.readFileSync(parsed.htmlPath, "utf-8");
    rawImages = parsed.contentImages;
  } else if (args.htmlFile) {
    const htmlPath = absolute(args.htmlFile);
    if (!fs.existsSync(htmlPath)) throw new Error(`HTML file not found: ${htmlPath}`);
    html = fs.readFileSync(htmlPath, "utf-8");
    const meta = htmlMeta(html);
    title ||= meta.title;
    author ||= meta.author;
    summary ||= meta.summary;
    if (!cover && meta.cover && !/^https?:\/\//i.test(meta.cover)) {
      cover = path.isAbsolute(meta.cover) ? meta.cover : path.resolve(path.dirname(htmlPath), meta.cover);
    }
    sourceUrl ||= meta.sourceUrl || "";
    rawImages = htmlLocalImages(html);
  } else if (!args.content) {
    throw new Error("Either --markdown, --html, or --title + --content is required");
  }

  if (!author && resolved.default_author) author = resolved.default_author;
  if (!title) throw new Error("Title is required (frontmatter, H1, <title>, or --title)");
  if (title.length > 64) throw new Error(`Title too long: ${title.length} chars (max 64)`);

  const resolvedCover = cover ? await prepareCoverImage(cover) : undefined;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "wechat-ego-images-"));
  const contentImages: ArticleImage[] = [];
  for (const img of rawImages) {
    const localPath = absolute(img.localPath);
    if (!fs.existsSync(localPath)) throw new Error(`Body image not found: ${localPath}`);
    contentImages.push({ placeholder: img.placeholder, localPath, uploadPath: await prepareEgoBodyImage(localPath, tempDir) });
  }
  const leadingImages: string[] = [];
  if (!html) {
    for (const img of args.images) leadingImages.push(await prepareEgoBodyImage(absolute(img), tempDir));
  }

  return {
    ...base,
    article: {
      title,
      author,
      summary,
      ...(resolvedCover ? { cover: resolvedCover } : {}),
      ...(sourceUrl ? { sourceUrl } : {}),
      html,
      contentImages,
      content: html ? "" : (args.content || ""),
      leadingImages,
    },
  };
}

export function runEgoScript(egoBin: string, script: string): Promise<{ code: number; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(egoBin, ["nodejs"], { stdio: ["pipe", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      output += text;
      process.stdout.write(text.split("\n").filter((l) => !l.includes("EGO_RESULT ")).join("\n"));
    });
    child.stderr.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      process.stderr.write(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
    child.stdin.end(script);
  });
}

function summarize(payload: EgoPayload): Record<string, unknown> {
  if (payload.article) {
    const a = payload.article;
    return {
      mode: payload.mode, title: a.title, author: a.author || undefined, summary: a.summary || undefined,
      cover: a.cover || undefined, sourceUrl: a.sourceUrl || undefined,
      htmlLength: a.html.length, contentImages: a.contentImages.length, leadingImages: a.leadingImages.length,
      spaceId: payload.spaceId, keep: payload.keep,
    };
  }
  const t = payload.imageText!;
  return { mode: payload.mode, title: t.title, contentLength: t.content.length, images: t.images, submit: t.submit, spaceId: payload.spaceId, keep: payload.keep };
}

function printUsage(): void {
  console.log(`Post to WeChat Official Account through Ego Lite (ego-browser)

Reuses the mp.weixin.qq.com login in your Ego Lite browser. No Chrome CDP,
API credentials, or IP allowlist needed.

Usage:
  bun wechat-ego.ts article --markdown <file> [--theme <name>] [--color <c>] [--no-cite]
  bun wechat-ego.ts article --html <file>
  bun wechat-ego.ts article --title <t> --content <text> [--image <path>]...
  bun wechat-ego.ts image-text --markdown <file> --images <dir> [--submit]
  bun wechat-ego.ts image-text --title <t> --content <text> --image <path>... [--submit]

Post type (first argument or --type):
  article | 文章            Article; always saved as a draft (same as browser mode)
  image-text | 贴图 | 图文   Image-text post, up to 9 images; --submit saves a draft

Article options:
  --markdown <path>    Markdown file, rendered by md-to-wechat.ts
  --html <path>        Pre-rendered HTML file
  --title/--author/--summary <text>
  --cover <path>       Cover image (头图, 2.35:1 recommended; also read from frontmatter cover)
  --source-url <url>   Original article link (原文链接; also read from frontmatter source_url)
  --theme <name>       default | grace | simple | modern
  --color <name|hex>   Primary color
  --no-cite            Keep external links inline
  --image <path>       Leading image(s) for --content mode

Image-text options:
  --images <dir>       Directory of PNG/JPG/GIF/WebP (sorted by name)
  --image <path>       Image file (repeatable)
  --submit             Save as draft (default: compose only, editor kept open)

Ego Lite options:
  --space <id>         Resume an existing task space (e.g. after logging in)
  --profile-id <id>    Ego Lite profile for a new task space
  --login-wait <sec>   Seconds to wait for a logged-in session (default: 20)
  --keep <policy>      Tabs kept after success: editor (default) | none | all
  --close              Same as --keep none
  --ego-bin <path>     ego-browser binary (default: $EGO_BROWSER_BIN, PATH, ~/.local/bin)
  --account <alias>    EXTEND.md account (author default)
  --dry-run            Prepare and print the payload summary; do not open the browser
  --print-script <p>   Also write the generated ego-browser script to <p>
  --help               Show this help

Exit codes: 0 ok, 1 error, 2 login required (log in inside Ego Lite, then rerun with --space).
`);
}

async function main(): Promise<number> {
  const args = parseEgoArgs(process.argv.slice(2));
  if (args.help || process.argv.length <= 2) {
    printUsage();
    return 0;
  }

  const payload = await buildPayload(args);
  const script = buildEgoScript(payload);
  console.error(`[wechat-ego] ${JSON.stringify(summarize(payload))}`);

  if (args.printScript) {
    fs.writeFileSync(absolute(args.printScript), script, "utf-8");
    console.error(`[wechat-ego] Script written to ${absolute(args.printScript)}`);
  }
  if (args.dryRun) {
    console.log(JSON.stringify(summarize(payload), null, 2));
    return 0;
  }

  const egoBin = resolveEgoBin(args.egoBin);
  if (!egoBin) throw new Error("ego-browser not found. Install Ego Lite or pass --ego-bin / set EGO_BROWSER_BIN.");

  const { code, output } = await runEgoScript(egoBin, script);
  const result = parseEgoResult(output);
  if (!result) {
    console.error(`[wechat-ego] ego-browser exited with ${code} without a result line.`);
    return 1;
  }
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "ok") return 0;
  if (result.status === "login_required") {
    console.error(`[wechat-ego] Not logged in. Log in to mp.weixin.qq.com in Ego Lite, then rerun with --space ${result.spaceId}.`);
    return 2;
  }
  console.error(`[wechat-ego] Failed: ${result.message}${result.spaceId != null ? ` (task space ${result.spaceId} left open; resume with --space ${result.spaceId})` : ""}`);
  return 1;
}

if (import.meta.main) {
  main().then((code) => process.exit(code)).catch((err) => {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
