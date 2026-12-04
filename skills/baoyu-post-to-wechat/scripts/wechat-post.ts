import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { loadWechatExtendConfig, resolveAccount } from "./wechat-extend-config.ts";

// Single entry point that routes to the per-method scripts:
//   api        -> wechat-api.ts <file>
//   remote-api -> wechat-api.ts <file> --remote
//   browser    -> wechat-article.ts (article) / wechat-browser.ts (image-text)
//   ego        -> wechat-ego.ts <type>
// Method priority: --method > EXTEND.md default_publish_method (account, then global).
// The per-method scripts are unchanged and can still be called directly.

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

export const PUBLISH_METHODS = ["api", "remote-api", "browser", "ego"] as const;
export type PublishMethod = (typeof PUBLISH_METHODS)[number];
export type PostType = "article" | "image-text";

export interface RoutePlan {
  script: string;
  args: string[];
}

export function normalizeType(value: string | undefined): PostType | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (["article", "文章", "news"].includes(v)) return "article";
  if (["image-text", "imagetext", "image_text", "贴图", "图文", "newspic"].includes(v)) return "image-text";
  return undefined;
}

export function isPublishMethod(value: string | undefined): value is PublishMethod {
  return !!value && (PUBLISH_METHODS as readonly string[]).includes(value);
}

/** Pull --markdown/--html/positional file out of args so each target gets its own syntax. */
function extractInputFile(args: string[]): { file?: string; kind?: "markdown" | "html"; rest: string[] } {
  const rest: string[] = [];
  let file: string | undefined;
  let kind: "markdown" | "html" | undefined;
  const valueFlags = new Set([
    "--title", "--content", "--author", "--summary", "--theme", "--color", "--image", "--images",
    "--cover", "--source-url", "--account", "--profile", "--cdp-port", "--space", "--profile-id",
    "--login-wait", "--keep", "--ego-bin", "--print-script", "--article-type",
    "--remote-host", "--remote-user", "--remote-port", "--remote-identity-file", "--remote-known-hosts-file",
    "--remote-strict-host-key-checking", "--remote-connect-timeout", "--remote-proxy-jump",
  ]);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if ((arg === "--markdown" || arg === "--html") && args[i + 1] !== undefined) {
      file = args[++i];
      kind = arg === "--html" ? "html" : "markdown";
    } else if (valueFlags.has(arg) && args[i + 1] !== undefined) {
      rest.push(arg, args[++i]!);
    } else if (!arg.startsWith("-") && !file) {
      file = arg;
      kind = /\.html?$/i.test(arg) ? "html" : "markdown";
    } else {
      rest.push(arg);
    }
  }
  return { file, kind, rest };
}

export function planRoute(method: PublishMethod, type: PostType, args: string[]): RoutePlan {
  const { file, kind, rest } = extractInputFile(args);
  const fileArgs = file ? [kind === "html" ? "--html" : "--markdown", file] : [];
  const script = (name: string) => path.join(SCRIPT_DIR, name);

  switch (method) {
    case "ego":
      return { script: script("wechat-ego.ts"), args: [type, ...fileArgs, ...rest] };
    case "browser":
      return type === "article"
        ? { script: script("wechat-article.ts"), args: [...fileArgs, ...rest] }
        : { script: script("wechat-browser.ts"), args: [...fileArgs, ...rest] };
    case "api":
    case "remote-api": {
      if (type !== "article") {
        throw new Error(`Image-text (贴图) posts need --method browser or --method ego, not ${method}`);
      }
      if (!file) throw new Error(`--method ${method} needs a markdown or HTML file`);
      const remote = method === "remote-api" && !rest.includes("--remote") ? ["--remote"] : [];
      return { script: script("wechat-api.ts"), args: [file, ...rest, ...remote] };
    }
  }
}

function printUsage(): void {
  console.log(`Publish to WeChat Official Account with any method

Usage:
  bun wechat-post.ts [--method api|remote-api|browser|ego] [--type article|image-text] <file> [options]

  --method   Publishing method (default: EXTEND.md default_publish_method)
  --type     article (default) | image-text (贴图/图文)
  --account  EXTEND.md account alias (also forwarded)

Other options are forwarded to the target script:
  api / remote-api  -> wechat-api.ts      (article only)
  browser           -> wechat-article.ts  (article) | wechat-browser.ts (image-text)
  ego               -> wechat-ego.ts      (article | image-text, via Ego Lite)

Examples:
  bun wechat-post.ts --method ego article.md --theme grace
  bun wechat-post.ts --method ego --type image-text --markdown note.md --images ./imgs --submit
  bun wechat-post.ts --method api article.md --theme default
`);
}

function main(): number {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    printUsage();
    return 0;
  }

  let method: string | undefined;
  let type: PostType = "article";
  let account: string | undefined;
  const forward: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--method" && argv[i + 1] !== undefined) method = argv[++i];
    else if ((arg === "--type" || arg === "--mode") && argv[i + 1] !== undefined) {
      const raw = argv[++i]!;
      const parsed = normalizeType(raw);
      if (!parsed) throw new Error(`Unknown --type: ${raw}`);
      type = parsed;
    } else if (arg === "--account" && argv[i + 1] !== undefined) {
      account = argv[++i];
      forward.push("--account", account!);
    } else forward.push(arg);
  }

  if (!method) {
    const resolved = resolveAccount(loadWechatExtendConfig(), account);
    method = resolved.default_publish_method;
  }
  if (!isPublishMethod(method)) {
    throw new Error(`Publishing method ${method ? `"${method}" is not supported` : "is not set"}; pass --method ${PUBLISH_METHODS.join("|")} or set default_publish_method in EXTEND.md`);
  }

  const plan = planRoute(method, type, forward);
  console.error(`[wechat-post] method=${method} type=${type} -> ${path.basename(plan.script)}`);
  const cmd = process.versions.bun ? process.execPath : "npx";
  const prefix = process.versions.bun ? [] : ["-y", "bun"];
  const result = spawnSync(cmd, [...prefix, plan.script, ...plan.args], { stdio: "inherit" });
  return result.status ?? 1;
}

if (import.meta.main) {
  try {
    process.exit(main());
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
