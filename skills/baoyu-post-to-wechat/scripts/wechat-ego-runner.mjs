// Runs inside `ego-browser nodejs` (Ego Lite). Not a standalone module:
// wechat-ego.ts prepends `const PAYLOAD = {...};` and pipes the result to
// `ego-browser nodejs` over stdin. Globals used here (taskSpace,
// listTaskSpaces, claimTaskSpace, takeOverTaskSpace) are provided by the
// ego-browser runtime. The script never sees the caller's cwd or env, so every
// path in PAYLOAD is absolute and every value is embedded.
//
// Output contract: progress lines start with "[wechat-ego]"; the final line is
// "EGO_RESULT <json>" with { status: "ok" | "login_required" | "error", ... }.

/* global PAYLOAD, taskSpace, listTaskSpaces, claimTaskSpace, takeOverTaskSpace */

const P = PAYLOAD;
const WECHAT_HOME = "https://mp.weixin.qq.com/";
const BODY_EDITOR_SELECTOR = ".rich_media_content .ProseMirror";
const UPLOAD_MARK = "data-wechat-ego-upload";

const log = (...args) => console.log("[wechat-ego]", ...args);
const emit = (result) => console.log(`EGO_RESULT ${JSON.stringify(result)}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Task space and login
// ---------------------------------------------------------------------------

async function openSpace() {
  if (P.spaceId != null) {
    const entry = (await listTaskSpaces()).find((s) => s.id === P.spaceId);
    if (entry) {
      log(`Resuming task space ${P.spaceId} (ownership: ${entry.ownership})`);
      if (entry.ownership === "user") return claimTaskSpace(P.spaceId);
      if (entry.ownership === "agentDelegatedToUser") return takeOverTaskSpace(P.spaceId);
      return taskSpace(P.spaceId);
    }
    log(`Task space ${P.spaceId} no longer exists; creating a new one.`);
  }
  return P.profileId
    ? taskSpace(P.spaceName, { profileId: P.profileId })
    : taskSpace(P.spaceName);
}

async function primaryPage(task) {
  const tabs = await task.tabs();
  const wechatTab = tabs.find((t) => /mp\.weixin\.qq\.com\/cgi-bin\//.test(t.url || ""));
  if (wechatTab) return wechatTab.label ? task.page(wechatTab.label) : task.adopt(wechatTab.page);
  const pages = await task.pages();
  if (pages.length > 0) return pages[0];
  if (tabs.length > 0) return task.adopt(tabs[0].page);
  return task.newPage();
}

function isLoggedInUrl(url) {
  return /mp\.weixin\.qq\.com\/cgi-bin\//.test(url) && /[?&]token=\d+/.test(url);
}

async function ensureLoggedIn(page) {
  let url = await page.url();
  if (!isLoggedInUrl(url)) {
    log("Opening mp.weixin.qq.com with the Ego Lite session...");
    await page.goto(WECHAT_HOME, { timeout: 45_000, waitUntil: "domcontentloaded" });
  }
  const deadline = Date.now() + P.loginWaitMs;
  while (Date.now() < deadline) {
    url = await page.url();
    if (isLoggedInUrl(url)) return url;
    await sleep(1000);
  }
  return null;
}

async function goHome(page, loggedInUrl) {
  if (/\/cgi-bin\/home/.test(await page.url())) return;
  const token = new URL(loggedInUrl).searchParams.get("token");
  await page.goto(`${WECHAT_HOME}cgi-bin/home?t=home/index&lang=zh_CN&token=${token}`, {
    timeout: 45_000,
    waitUntil: "domcontentloaded",
  });
}

// ---------------------------------------------------------------------------
// Editor tab
// ---------------------------------------------------------------------------

async function openEditor(task, page, menuTexts) {
  await page.waitForSelector(".new-creation__menu", { timeout: 40_000, state: "attached" });
  const menu = await page.evaluate((texts) => {
    const items = Array.from(document.querySelectorAll(".new-creation__menu .new-creation__menu-item"));
    const titles = items.map((item) => (item.querySelector(".new-creation__menu-title")?.textContent || "").trim());
    return { index: titles.findIndex((t) => texts.includes(t)), titles };
  }, menuTexts);
  if (menu.index < 0) {
    throw new Error(`Menu ${menuTexts.join("/")} not found; available: ${menu.titles.join(", ")}`);
  }

  const before = new Set((await task.tabs()).map((t) => t.targetId));
  const popupPromise = page.waitForEvent("popup", { timeout: 10_000 }).catch(() => null);
  log(`Clicking "${menu.titles[menu.index]}" menu...`);
  const receipt = await page.click(`.new-creation__menu .new-creation__menu-item >> nth=${menu.index}`, {
    label: `open ${menuTexts[0]} editor`,
  });

  let editor = await popupPromise;
  if (!editor && receipt?.popups?.length) editor = task.page(receipt.popups[0].label);
  if (!editor) {
    const fresh = (await task.tabs()).find((t) => !before.has(t.targetId) && /mp\.weixin\.qq\.com/.test(t.url || ""));
    if (fresh) editor = fresh.label ? task.page(fresh.label) : await task.adopt(fresh.page);
  }
  if (!editor && /appmsg/.test(await page.url())) editor = page;
  if (!editor) throw new Error("Editor tab did not open");

  await editor.waitForLoadState("domcontentloaded", { timeout: 30_000 }).catch(() => {});
  log(`Editor opened in ${editor.label}: ${(await editor.url()).slice(0, 100)}`);
  return editor;
}

// ---------------------------------------------------------------------------
// Shared editor helpers (page.evaluate callbacks run inside the WeChat page)
// ---------------------------------------------------------------------------

async function setInputValue(page, selectors, value) {
  return page.evaluate(({ selectors, value }) => {
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (!el) continue;
      el.focus();
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(el, value);
      else el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("blur", { bubbles: true }));
      return el.value === value;
    }
    return false;
  }, { selectors, value });
}

async function readInputValue(page, selector) {
  return page.evaluate((selector) => document.querySelector(selector)?.value || "", selector);
}

// Mark the first matching file input so Ego's single-match selectors resolve it.
async function markFileInput(page, selectors) {
  return page.evaluate(({ selectors, mark }) => {
    document.querySelectorAll(`[${mark}]`).forEach((el) => el.removeAttribute(mark));
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute(mark, "1");
        return selector;
      }
    }
    return null;
  }, { selectors, mark: UPLOAD_MARK });
}

async function setFilesOnMarkedInput(page, files) {
  const selector = `[${UPLOAD_MARK}="1"]`;
  try {
    await page.setInputFiles(selector, files);
    return "setInputFiles";
  } catch (err) {
    log(`setInputFiles failed (${err?.message || err}); falling back to DOM.setFileInputFiles`);
    const { root } = await page.cdp("DOM.getDocument", { depth: -1, pierce: true });
    const { nodeId } = await page.cdp("DOM.querySelector", { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error("Marked file input disappeared before upload");
    await page.cdp("DOM.setFileInputFiles", { nodeId, files });
    await page.evaluate((selector) => {
      const el = document.querySelector(selector);
      el?.dispatchEvent(new Event("change", { bubbles: true }));
      el?.dispatchEvent(new Event("input", { bubbles: true }));
    }, selector);
    return "cdp";
  }
}

async function bodyImageCount(page) {
  return page.evaluate((selector) => {
    const editor = document.querySelector(selector);
    if (!editor) return 0;
    return Array.from(editor.querySelectorAll("img")).filter((img) => !img.classList.contains("ProseMirror-separator")).length;
  }, BODY_EDITOR_SELECTOR);
}

async function waitFor(check, timeoutMs, intervalMs = 500) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await sleep(intervalMs);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Article (文章)
// ---------------------------------------------------------------------------

async function bodyUploadedImageCount(page) {
  return page.evaluate((selector) => {
    const editor = document.querySelector(selector);
    if (!editor) return 0;
    return Array.from(editor.querySelectorAll("img"))
      .filter((img) => !img.classList.contains("ProseMirror-separator") && /^https?:\/\//i.test(img.getAttribute("src") || ""))
      .length;
  }, BODY_EDITOR_SELECTOR);
}

async function uploadBodyImage(page, filePath) {
  const before = await bodyUploadedImageCount(page);
  const marked = await markFileInput(page, [
    '.tpl_dropdown_menu_item input[type="file"][accept*="image"]',
    'input[type="file"][accept*="image"]',
  ]);
  if (!marked) throw new Error("WeChat local image upload input not found");
  await setFilesOnMarkedInput(page, [filePath]);
  const inserted = await waitFor(async () => (await bodyUploadedImageCount(page)) > before, 60_000);
  if (!inserted) throw new Error(`Image upload did not insert into editor: ${filePath}`);
}

async function uploadArticleCover(page, coverPath) {
  log(`Uploading cover image: ${coverPath}`);
  const opened = await page.evaluate(() => {
    const area = document.querySelector("#js_cover_area");
    if (!area) return { ok: false, reason: "cover-area-missing" };
    area.scrollIntoView({ block: "center" });
    const triggers = Array.from(area.querySelectorAll("a, button, span, div"));
    const fromLib = triggers.find((el) => (el.textContent || "").trim() === "从图片库选择");
    if (fromLib) {
      fromLib.click();
      return { ok: true, via: "from-library" };
    }
    const fallback = area.querySelector(".select-cover__btn, .js_cover_btn, a, button") || area;
    fallback.click();
    return { ok: true, via: "fallback" };
  });
  if (!opened.ok) throw new Error(`Cover area not found (${opened.reason})`);

  const dialogInputSelectors = [
    '.weui-desktop-dialog input[type="file"]',
    '.img_dialog_wrp input[type="file"]',
    '.js_img_dialog input[type="file"]',
  ];
  const inputReady = await waitFor(async () => !!(await markFileInput(page, dialogInputSelectors)), 15_000, 300);
  if (!inputReady) {
    // Some layouts require hovering #js_cover_area before clicking 从图片库选择.
    await page.evaluate(() => {
      const area = document.querySelector("#js_cover_area");
      area?.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      area?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      const fromLib = Array.from(document.querySelectorAll("#js_cover_area a, #js_cover_area button, #js_cover_area span"))
        .find((el) => (el.textContent || "").trim() === "从图片库选择");
      fromLib?.click();
    });
    const retryReady = await waitFor(async () => !!(await markFileInput(page, dialogInputSelectors)), 10_000, 300);
    if (!retryReady) throw new Error("Cover image dialog file input not found");
  }

  await setFilesOnMarkedInput(page, [coverPath]);

  const nextReady = await waitFor(async () => page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".weui-desktop-dialog button, .weui-desktop-dialog .weui-desktop-btn"));
    const next = btns.find((b) => (b.textContent || "").trim().includes("下一步") && b.offsetParent !== null);
    return !!next && !next.disabled && !String(next.className || "").includes("disabled");
  }), 30_000, 400);
  if (!nextReady) throw new Error(`Cover upload did not enable "下一步": ${coverPath}`);

  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".weui-desktop-dialog button, .weui-desktop-dialog .weui-desktop-btn"));
    const next = btns.find((b) => (b.textContent || "").trim().includes("下一步") && b.offsetParent !== null);
    next?.click();
  });

  const confirmReady = await waitFor(async () => page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".weui-desktop-dialog button, .weui-desktop-dialog .weui-desktop-btn"));
    return btns.some((b) => /^(确认|完成|确定)$/.test((b.textContent || "").trim()) && b.offsetParent !== null && !b.disabled);
  }), 15_000, 300);
  if (!confirmReady) throw new Error('Cover crop dialog did not show "确认" button');

  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".weui-desktop-dialog button, .weui-desktop-dialog .weui-desktop-btn"));
    const confirm = btns.find((b) => /^(确认|完成|确定)$/.test((b.textContent || "").trim()) && b.offsetParent !== null && !b.disabled);
    confirm?.click();
  });

  await waitFor(async () => page.evaluate(() => {
    const cover = document.querySelector('#js_cover_area .select-cover__preview, #js_cover_area img, #js_cover_area [style*="background-image"]');
    const val = cover ? (cover.getAttribute("src") || cover.style?.backgroundImage || getComputedStyle(cover).backgroundImage || "") : "";
    return /mmbiz|http/i.test(val);
  }), 15_000, 400);
  await sleep(500);
  log("Cover image uploaded.");
}

async function fillSourceUrl(page, sourceUrl) {
  log(`Setting source URL: ${sourceUrl}`);
  const clicked = await page.evaluate(() => {
    const area = document.querySelector("#js_article_url_area");
    if (!area) return false;
    area.scrollIntoView({ block: "center" });
    const trigger = area.querySelector(".js_article_url_allow_click") || area.querySelector("label") || area;
    trigger.click();
    return true;
  });
  if (!clicked) {
    log("Source URL area (#js_article_url_area) not found; skipping.");
    return false;
  }

  const inputVisible = await waitFor(async () => page.evaluate(() => {
    const input = document.querySelector('input[name="source_url"]');
    return !!input && input.offsetParent !== null;
  }), 10_000, 300);
  if (!inputVisible) {
    log('Source URL input (input[name="source_url"]) did not appear; skipping.');
    return false;
  }

  await setInputValue(page, ['input[name="source_url"]'], sourceUrl);
  await sleep(200);
  await page.evaluate(() => {
    const input = document.querySelector('input[name="source_url"]');
    const root = input?.closest(".weui-desktop-dialog, .popover, .dialog_wrp, .js_article_url_dialog") || document;
    const ok = Array.from(root.querySelectorAll("a, button"))
      .find((el) => (el.textContent || "").trim() === "确定" && el.offsetParent !== null);
    ok?.click();
  });
  await sleep(400);
  log("Source URL set.");
  return true;
}

async function removeExtraEmptyLineAfterImage(page) {
  return page.evaluate((selector) => {
    const editor = document.querySelector(selector);
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0 || !sel.anchorNode) return false;
    const node = sel.anchorNode;
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!element || !editor.contains(element)) return false;
    const isEmptyParagraph = (el) => !!el && el.tagName === "P" && !(el.textContent || "").trim()
      && el.querySelectorAll("img, figure, video, iframe").length === 0;
    const hasImage = (el) => !!el && !!el.querySelector("img, figure img, picture img");
    const placeCursorAfter = (el) => {
      const range = document.createRange();
      range.setStartAfter(el);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    };
    const emptyPara = element.closest("p");
    if (emptyPara && editor.contains(emptyPara) && isEmptyParagraph(emptyPara) && hasImage(emptyPara.previousElementSibling)) {
      const prev = emptyPara.previousElementSibling;
      emptyPara.remove();
      placeCursorAfter(prev);
      return true;
    }
    const imageBlock = element.closest("figure, p");
    if (imageBlock && editor.contains(imageBlock) && hasImage(imageBlock) && isEmptyParagraph(imageBlock.nextElementSibling)) {
      imageBlock.nextElementSibling.remove();
      placeCursorAfter(imageBlock);
      return true;
    }
    return false;
  }, BODY_EDITOR_SELECTOR);
}

// Focus the ProseMirror body without a center click: WeChat can lay a guide
// <img> over the editor that intercepts pointer events ("<img> intercepts
// pointer events"). Focus programmatically and place a collapsed caret in the
// first paragraph (or at the end of the editor); fall back to native clicks
// near the top-left of the first <p> only when DOM focus does not stick.
async function focusArticleBody(page, { caret = "start" } = {}) {
  const state = await page.evaluate(({ selector, caret }) => {
    const editor = document.querySelector(selector);
    if (!editor) return { ok: false, reason: "editor-missing" };
    editor.scrollIntoView({ block: "center" });

    // Hide pointer-intercepting overlays sitting above the editor centre.
    const rect = editor.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 40));
    let overlay = null;
    if (hit && hit !== editor && !editor.contains(hit) && hit.tagName === "IMG") {
      hit.style.pointerEvents = "none";
      overlay = hit.className || hit.getAttribute("src") || "img";
    }

    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    const range = document.createRange();
    const firstP = editor.querySelector("p");
    if (caret === "start" && firstP) {
      range.selectNodeContents(firstP);
      range.collapse(true);
    } else {
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);

    const active = document.activeElement;
    const focused = !!active && (active === editor || editor.contains(active));
    const caretInside = selection.rangeCount > 0 && editor.contains(selection.anchorNode);
    return { ok: focused && caretInside, focused, caretInside, overlay };
  }, { selector: BODY_EDITOR_SELECTOR, caret });

  if (state.overlay) log(`Disabled pointer events on overlay: ${state.overlay}`);
  if (state.ok) return state;
  if (state.reason === "editor-missing") throw new Error("Body editor not found");

  log(`DOM focus did not stick (${JSON.stringify(state)}); clicking the first paragraph`);
  const targets = [`${BODY_EDITOR_SELECTOR} p >> nth=0`, BODY_EDITOR_SELECTOR];
  for (const target of targets) {
    try {
      await page.click(target, { position: { x: 8, y: 8 }, force: true, timeout: 3000, label: "focus article body" });
      const focused = await page.evaluate((selector) => {
        const editor = document.querySelector(selector);
        const active = document.activeElement;
        return !!editor && !!active && (active === editor || editor.contains(active));
      }, BODY_EDITOR_SELECTOR);
      if (focused) return { ok: true, via: target };
    } catch (err) {
      log(`Click on ${target} failed: ${err?.message || err}`);
    }
  }
  throw new Error(`Body editor could not be focused: ${JSON.stringify(state)}`);
}

async function insertArticleHtml(page, html, placeholders) {
  const result = await page.evaluate(({ selector, html, placeholders }) => {
    const editor = document.querySelector(selector);
    if (!editor) return { ok: false, reason: "editor-missing" };
    const template = document.createElement("template");
    template.innerHTML = html;
    for (const img of Array.from(template.content.querySelectorAll("img"))) {
      const src = img.getAttribute("src") || "";
      const localPath = img.getAttribute("data-local-path") || "";
      const hit = placeholders.find((p) => p.placeholder === src || (localPath && p.localPath === localPath));
      if (hit) img.replaceWith(document.createTextNode(hit.placeholder));
    }
    const output = template.content.querySelector("#output");
    const wrapper = document.createElement("div");
    if (output) wrapper.innerHTML = output.innerHTML;
    else wrapper.appendChild(template.content.cloneNode(true));

    editor.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.deleteContents();
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    const inserted = document.execCommand("insertHTML", false, wrapper.innerHTML);
    editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertHTML", data: wrapper.innerText || "" }));
    const textLength = (editor.innerText || "").trim().length;
    return { ok: inserted || textLength > 0, textLength };
  }, { selector: BODY_EDITOR_SELECTOR, html, placeholders });
  if (!result.ok) throw new Error(`Failed to insert HTML into body editor${result.reason ? `: ${result.reason}` : ""}`);
  return result;
}

async function selectPlaceholder(page, placeholder) {
  return page.evaluate(({ selector, placeholder }) => {
    const editor = document.querySelector(selector);
    if (!editor) return false;
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent || "";
      let from = 0;
      let idx;
      while ((idx = text.indexOf(placeholder, from)) !== -1) {
        const after = text[idx + placeholder.length];
        if (after === undefined || !/\d/.test(after)) {
          node.parentElement.scrollIntoView({ block: "center" });
          editor.focus();
          const range = document.createRange();
          range.setStart(node, idx);
          range.setEnd(node, idx + placeholder.length);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          return true;
        }
        from = idx + placeholder.length;
      }
    }
    return false;
  }, { selector: BODY_EDITOR_SELECTOR, placeholder });
}

async function assertTitle(page, expected) {
  if (!expected) return;
  const actual = await readInputValue(page, "#title");
  if (actual !== expected) throw new Error(`Title was modified during editing. Expected "${expected}", got "${actual}"`);
}

async function saveArticleDraft(page) {
  try {
    await page.click("#js_submit button", { label: "save article draft" });
  } catch (err) {
    log(`Native click on #js_submit failed (${err?.message || err}); using DOM click`);
    await page.evaluate(() => document.querySelector("#js_submit button")?.click());
  }
  const deadline = Date.now() + 60_000;
  let last = null;
  while (Date.now() < deadline) {
    last = await page.evaluate(() => {
      const submit = document.querySelector("#js_submit");
      const button = submit?.querySelector("button");
      return {
        appmsgid: new URL(location.href).searchParams.get("appmsgid") || "",
        isLoading: !!submit?.classList.contains("btn_loading") || !!button?.disabled,
        messages: Array.from(document.querySelectorAll(".weui-desktop-toast, .weui-desktop-toptips, .js_tips"))
          .map((el) => (el.innerText || el.textContent || "").trim())
          .filter(Boolean),
      };
    });
    if (last.appmsgid && !last.isLoading) return last.appmsgid;
    const failure = last.messages.find((m) => /保存.*失败|草稿.*失败|save.*fail/i.test(m));
    if (failure) throw new Error(`Draft save failed: ${failure}`);
    await sleep(1000);
  }
  throw new Error(`Draft save did not complete: ${JSON.stringify(last)}`);
}

async function publishArticle(task, home) {
  const a = P.article;
  const editor = await openEditor(task, home, ["文章"]);
  await editor.waitForSelector("#title", { timeout: 30_000, state: "attached" });
  await editor.waitForSelector(BODY_EDITOR_SELECTOR, { timeout: 15_000, state: "attached" }).catch(() => {});
  await sleep(1500);

  if (a.title) {
    log("Filling title...");
    await setInputValue(editor, ["#title"], a.title);
  }
  if (a.author) {
    log("Filling author...");
    await setInputValue(editor, ["#author"], a.author);
  }
  await sleep(300);

  await focusArticleBody(editor);
  await sleep(300);

  let insertedImages = 0;
  if (a.html) {
    log("Inserting rendered HTML...");
    const res = await insertArticleHtml(editor, a.html, a.contentImages);
    log(`Body text length: ${res.textLength}`);
    await sleep(2000);
    await assertTitle(editor, a.title);

    for (const [i, img] of a.contentImages.entries()) {
      log(`[${i + 1}/${a.contentImages.length}] ${img.placeholder} -> ${img.uploadPath}`);
      if (!(await selectPlaceholder(editor, img.placeholder))) {
        log(`Placeholder not found: ${img.placeholder}`);
        continue;
      }
      await sleep(300);
      await editor.keyboard.press("Backspace");
      await sleep(200);
      await uploadBodyImage(editor, img.uploadPath);
      insertedImages += 1;
      await sleep(800);
      await assertTitle(editor, a.title);
      await removeExtraEmptyLineAfterImage(editor);
    }
  } else if (a.content) {
    for (const imagePath of a.leadingImages) {
      log(`Uploading image: ${imagePath}`);
      await focusArticleBody(editor, { caret: "end" });
      await uploadBodyImage(editor, imagePath);
      insertedImages += 1;
      await sleep(800);
      await removeExtraEmptyLineAfterImage(editor);
    }
    log("Typing content...");
    await focusArticleBody(editor, { caret: "end" });
    const lines = a.content.split("\n");
    for (const [i, line] of lines.entries()) {
      if (line) await editor.keyboard.insertText(line);
      if (i < lines.length - 1) await editor.keyboard.press("Enter");
    }
  }

  if (a.summary) {
    log("Filling summary...");
    await setInputValue(editor, ["#js_description"], a.summary);
    await sleep(300);
  }
  let coverUploaded = false;
  if (a.cover) {
    await uploadArticleCover(editor, a.cover);
    coverUploaded = true;
  }
  let sourceUrlSet = false;
  if (a.sourceUrl) {
    sourceUrlSet = await fillSourceUrl(editor, a.sourceUrl);
  }
  await assertTitle(editor, a.title);

  log("Saving as draft...");
  const appmsgid = await saveArticleDraft(editor);
  log(`Draft saved. appmsgid: ${appmsgid}`);
  return { editor, details: { appmsgid, insertedImages, coverUploaded, sourceUrlSet, url: await editor.url() } };
}

// ---------------------------------------------------------------------------
// Image-text (贴图, formerly 图文)
// ---------------------------------------------------------------------------

const IMAGE_TEXT_FILE_INPUTS = [
  ".js_upload_btn_container input[type=file]",
  'input[type=file][multiple][accept*="image"]',
  'input[type=file][accept*="image"]',
  "input[type=file][multiple]",
  "input[type=file]",
];

async function imageTextUploadStatus(page) {
  return page.evaluate(() => ({
    uploaded: document.querySelectorAll('.weui-desktop-upload__thumb, .pic_item, [class*=upload_thumb], [class*="pic_item"], [class*="upload__thumb"]').length,
    loading: document.querySelectorAll('[class*="upload_loading"], [class*="uploading"], .weui-desktop-upload__loading').length,
  }));
}

async function uploadImageTextImages(page, files) {
  const marked = await markFileInput(page, IMAGE_TEXT_FILE_INPUTS);
  if (marked) {
    log(`Uploading ${files.length} image(s) via ${marked}...`);
    await setFilesOnMarkedInput(page, files);
    if (await waitFor(async () => (await imageTextUploadStatus(page)).uploaded > 0, 20_000, 1000)) return;
    log("No upload progress after setting files; trying the file chooser path.");
  }
  const chooserPromise = page.waitForFileChooser({ timeout: 10_000 });
  await page.click(".js_upload_btn_container", { label: "open image picker" });
  const chooser = await chooserPromise;
  await chooser.setFiles(files);
}

async function fillImageTextContent(page, content) {
  const html = `<p>${content.split("\n").filter((l) => l.trim()).join("</p><p>")}</p>`;
  const state = await page.evaluate((html) => {
    const pm = document.querySelector(".ProseMirror[contenteditable=true]");
    if (pm) {
      pm.innerHTML = html;
      pm.dispatchEvent(new Event("input", { bubbles: true }));
      return { mode: "prosemirror", length: (pm.textContent || "").length };
    }
    if (document.querySelector(".js_pmEditorArea")) return { mode: "old" };
    return { mode: "missing" };
  }, html);
  if (state.mode === "missing") throw new Error("Content editor not found");
  if (state.mode === "old") {
    await page.click(".js_pmEditorArea", { label: "focus image-text body" });
    const lines = content.split("\n");
    for (const [i, line] of lines.entries()) {
      if (line) await page.keyboard.insertText(line);
      if (i < lines.length - 1) await page.keyboard.press("Enter");
    }
  }
  return state.mode;
}

async function publishImageText(task, home) {
  const t = P.imageText;
  const editor = await openEditor(task, home, ["贴图", "图文"]);
  await sleep(2000);

  await uploadImageTextImages(editor, t.images);
  log("Waiting for uploads...");
  let status = { uploaded: 0, loading: 0 };
  await waitFor(async () => {
    status = await imageTextUploadStatus(editor);
    return status.uploaded >= t.images.length && status.loading === 0;
  }, 90_000, 2000);
  log(`Upload progress: ${status.uploaded}/${t.images.length} (loading: ${status.loading})`);

  log("Filling title...");
  const titleOk = await setInputValue(editor, ["#title", 'input[placeholder*="标题"]', 'textarea[placeholder*="标题"]'], t.title);
  if (!titleOk) throw new Error("Title input not found");

  log("Filling content...");
  const contentMode = await fillImageTextContent(editor, t.content);
  await sleep(500);

  let toasts = [];
  if (t.submit) {
    log("Saving as draft...");
    const clicked = await editor.evaluate(() => {
      const button = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "保存为草稿");
      if (button) { button.click(); return "保存为草稿"; }
      const old = document.querySelector("#js_submit");
      if (old) { old.click(); return "#js_submit"; }
      return null;
    });
    if (!clicked) throw new Error('"保存为草稿" button not found');
    await sleep(3000);
    toasts = await editor.evaluate(() => Array.from(document.querySelectorAll('.weui-desktop-toast, [class*=toast]'))
      .map((el) => el.textContent?.trim())
      .filter(Boolean));
    log(`Toasts: ${JSON.stringify(toasts)}`);
  } else {
    log("Composed in preview mode (pass --submit to save as draft).");
  }
  return {
    editor,
    details: { uploaded: status.uploaded, contentMode, submitted: !!t.submit, toasts, url: await editor.url() },
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

let task = null;
try {
  task = await openSpace();
  log(`Task space: ${task.spaceId}`);
  const home = await primaryPage(task);
  const loggedInUrl = await ensureLoggedIn(home);
  if (!loggedInUrl) {
    await task.handOff();
    emit({
      status: "login_required",
      spaceId: task.spaceId,
      message: "Log in to mp.weixin.qq.com in the Ego Lite window, then rerun with --space " + task.spaceId,
    });
  } else {
    log("Logged in.");
    await goHome(home, loggedInUrl);
    const { editor, details } = P.mode === "article"
      ? await publishArticle(task, home)
      : await publishImageText(task, home);

    const keep = P.keep === "none" ? [] : P.keep === "all" ? "all" : [editor.label];
    await task.finish({ keep });
    emit({ status: "ok", mode: P.mode, spaceId: task.spaceId, kept: keep, ...details });
  }
} catch (err) {
  emit({
    status: "error",
    mode: P.mode,
    spaceId: task?.spaceId ?? null,
    message: err?.message || String(err),
  });
}
