# Ego Lite Posting (`--method ego`)

Publishes articles (文章) and image-text posts (贴图, formerly 图文) through [Ego Lite](https://github.com/citrolabs/ego-lite) with `ego-browser nodejs`. It reuses the `mp.weixin.qq.com` login already in the Ego Lite browser, so it needs no Chrome remote-debugging port, no AppID/AppSecret, and no WeChat IP allowlist.

## Requirements

- Ego Lite installed and running; `ego-browser` on `PATH`, at `~/.local/bin/ego-browser`, in `$EGO_BROWSER_BIN`, or passed with `--ego-bin`.
- Logged in to https://mp.weixin.qq.com in Ego Lite (scan the QR code there once).
- Bun (same as the other scripts) for markdown rendering and image preprocessing.

## Usage

```bash
# Article from markdown (rendered by md-to-wechat.ts, always saved as a draft)
${BUN_X} {baseDir}/scripts/wechat-ego.ts article --markdown article.md --theme grace [--color blue] [--no-cite]

# Article from pre-rendered HTML, or plain text with leading images
${BUN_X} {baseDir}/scripts/wechat-ego.ts article --html article.html
${BUN_X} {baseDir}/scripts/wechat-ego.ts article --title "标题" --content "正文" --image cover.png

# Image-text (贴图), up to 9 images; --submit saves a draft, otherwise the editor is left open
${BUN_X} {baseDir}/scripts/wechat-ego.ts image-text --markdown note.md --images ./imgs/ --submit
${BUN_X} {baseDir}/scripts/wechat-ego.ts 贴图 --title "标题" --content "内容" --image 1.png --image 2.png

# Same thing through the method router (reads default_publish_method: ego from EXTEND.md when --method is omitted)
${BUN_X} {baseDir}/scripts/wechat-post.ts --method ego article.md --theme grace
${BUN_X} {baseDir}/scripts/wechat-post.ts --method ego --type image-text --markdown note.md --images ./imgs/ --submit
```

## Parameters

| Parameter | Description |
|-----------|-------------|
| `article` / `文章`, `image-text` / `贴图` / `图文` | Post type (first argument or `--type`) |
| `--markdown <path>` / `--html <path>` / positional file | Input |
| `--title`, `--author`, `--summary`, `--content` | Overrides (same rules as browser mode) |
| `--theme`, `--color`, `--no-cite` | Markdown rendering, passed to `md-to-wechat.ts` |
| `--image <path>` (repeat), `--images <dir>` | Images (image-text, or leading images for `--content` articles) |
| `--submit` | Image-text: save as draft. Articles are always saved |
| `--space <id>` | Resume an Ego Lite task space (after logging in, or after an error) |
| `--profile-id <id>` | Ego Lite browser profile for a new task space (multi-account) |
| `--login-wait <sec>` | How long to wait for a logged-in page before handing off (default 20) |
| `--keep editor\|none\|all`, `--close` | Tabs kept after success (default: the editor tab, for review) |
| `--account <alias>` | EXTEND.md account (`default_author`) |
| `--dry-run` | Render and validate inputs, print the payload summary, do not touch the browser |
| `--print-script <path>` | Write the generated `ego-browser nodejs` script for inspection |

## How it works

1. **Prepare (Bun)**: markdown goes through `md-to-wechat.ts` (images become `WECHATIMGPH_N` placeholders); body images that WeChat rejects (WebP/GIF/BMP, >1MB) are converted by `wechat-image-processor.ts`. Every path is made absolute, because the Ego script does not share the caller's cwd or environment.
2. **Generate**: the payload is embedded as `const PAYLOAD = …;` in front of `scripts/wechat-ego-runner.mjs`, then piped to `ego-browser nodejs` over stdin.
3. **Run (Ego Lite)**: the runner opens a task space, loads `mp.weixin.qq.com` with the existing session, clicks the `文章` or `贴图` menu, and follows the popup editor tab.
   - Article: fills title/author, inserts the rendered HTML, then for each placeholder selects it, presses Backspace and uploads the image through the editor's file input (`page.setInputFiles`, falling back to `DOM.setFileInputFiles` via `page.cdp`). Fills the summary, checks the title is unchanged, clicks save and waits for `appmsgid`.
   - Image-text: uploads all images at once (file input, falling back to the file chooser), waits for the thumbnails, fills title and content, and clicks `保存为草稿` when `--submit` is set.
4. **Finish**: on success the task space is finished with the editor tab kept; the script prints a JSON result (`status`, `spaceId`, `appmsgid` or upload count, `url`).

## Login and recovery

- Not logged in: the runner hands the task space to the user and exits with code `2`. Scan the QR code in the Ego Lite window, then rerun the same command with `--space <id>` from the output.
- Error mid-way: the task space is left open (not finished) so the page can be inspected; fix the cause and rerun with `--space <id>`, or close the tabs in Ego Lite.
- WeChat changes its editor DOM from time to time. The runner uses the same selectors as `wechat-article.ts` / `wechat-browser.ts` (`#title`, `#author`, `#js_description`, `.rich_media_content .ProseMirror`, `#js_submit`, `.new-creation__menu-item`); update both when one breaks.
