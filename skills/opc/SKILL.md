---
name: opc
description: 一人公司（One Person Company）工具箱：产品与市场调研、增长、品牌素材与会话沉淀，按意图路由到内置的 mode 执行。Use when 用户要做需求调研（挖真实用户的功能请求和抱怨）、查 Reddit / Twitter(X) / Product Hunt、做 SEO / GEO（让网站被 Google 和 ChatGPT、Perplexity 等 AI 搜索收录）、找并比价域名、用 AI 生成或编辑图片、做 logo / favicon / banner / 封面图，或要把本次会话的经验、排障过程、部署记录存档以便以后复用。
argument-hint: "[mode] [需求]"
---

# OPC

一人公司的统一入口，内容来自 ReScienceLab 的 opc-skills。每个 mode 是本目录下的一个子目录，说明写在 `<mode>/MODE.md`。你只做三件事：选 mode、读它的 `MODE.md`、照它执行。

本次参数：`$ARGUMENTS`。第一个词是下表里的 mode 名（如 `seo-geo`、`reddit`）时直接用它，其余部分是需求；否则按意图选 mode，整段参数（为空时用用户最近一条消息）都是需求。

## 1. 选 mode

取最具体的一行。

| 用户在做什么 | mode | 需要的密钥 |
|---|---|---|
| 做需求调研：从 Reddit、X、GitHub、YouTube、LinkedIn、Amazon 挖真实的功能请求、抱怨和问题，出调研报告 | `requesthunt` | `REQUESTHUNT_API_KEY` |
| 查 Reddit：帖子、评论、subreddit、用户 | `reddit` | 无 |
| 查 Twitter / X：用户、推文、回复、粉丝、社区、趋势 | `twitter` | `TWITTERAPI_API_KEY` |
| 查 Product Hunt：帖子、话题、用户、合集、竞品发布 | `producthunt` | `PRODUCTHUNT_ACCESS_TOKEN` |
| 优化网站的 SEO 与 GEO：关键词、schema、AI 搜索引擎收录、审计 | `seo-geo` | 可选 `DATAFORSEO_*` |
| 起域名、查可用性、比价、找优惠码 | `domain-hunter` | 可选注册商 API |
| 生成或编辑图片（文生图、改图、2K / 4K） | `nanobanana` | `GEMINI_API_KEY` |
| 做 logo、图标、favicon、吉祥物（含去背景、转 SVG） | `logo-creator` | `GEMINI_API_KEY`、`REMOVE_BG_API_KEY`、`RECRAFT_API_KEY` |
| 做 banner、header、封面图、GitHub / Twitter 头图 | `banner-creator` | `GEMINI_API_KEY` |
| 把本次经验、排障、部署记录存档，或查以前的存档 | `archive` | 无 |

典型接力：`requesthunt` 找需求 → `domain-hunter` 起名 → `logo-creator` 与 `banner-creator` 做品牌素材 → `seo-geo` 做上线推广。`logo-creator` 与 `banner-creator` 依赖 `nanobanana` 出图；`domain-hunter` 会借用 `twitter` 和 `reddit` 查品牌名。

缺密钥时先告诉用户要设置哪个环境变量和去哪里申请，不要猜、不要把密钥写进文件或回复。

## 2. 执行 mode

读 `${CLAUDE_SKILL_DIR}/<mode>/MODE.md`（没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录），完整照它执行。在 `MODE.md` 里：

- 相对路径（`scripts/`、`references/`、`templates/`、`examples/`）都指 mode 目录；
- `<skill_dir>` 指该 mode 的目录，`<nanobanana_skill_dir>`、`<twitter_skill_directory>`、`<reddit_skill_directory>` 指本目录下同名 mode 的目录；
- `$ARGUMENTS` 指需求部分；
- 正文里提到别的 skill 或 mode（“use the nanobanana skill”）指本目录的同名 mode：call the Skill tool with "opc" and args "<mode>"，或直接读同目录的 `<mode>/MODE.md`；
- `/opc <mode>` 是用户可直接输入的命令。

## 可视化回复

回复由所执行的 mode 负责（通过 `answer-me-with-html` 出页面）。本文件只在问用户选哪个 mode 时回复：用 `answer-me-with-html` 的 `ask` 面板，候选不超过 3 个。

Shape：`ask` 面板列候选 mode，每个写一句它会产出什么。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
