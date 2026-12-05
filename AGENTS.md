# AGENTS.md

本仓库的 skill 设计目标是**可视化，万物 HTML**（思路参考 Thariq 的 [The Unreasonable Effectiveness of HTML](https://x.com/trq212/status/2052809885763747935)）：用户看到的每条回复和每份文档都是 HTML，终端只留结论和链接；目标项目里只生成 `.html` 页面和结构化文档的 `.mjs` 源文件，不写 `.md` 文档。

## 两类页面

| 类型 | 内容 | 位置 | 负责的 skill |
|---|---|---|---|
| 持久（结构化） | 术语表、编码规范、路线图、spec、架构设计、Issue、分诊报告、skill 配置：agent 要反复读写其中的字段 | 源文件 `docs/src/**/*.mjs`，页面 `docs/**/*.html`，总览 `docs/index.html` | `project-docs`（架构与 Issue 由 `arch-design`、`issue-design` 定义 spec 格式） |
| 持久（叙述） | ADR、调研、不做的事：写一次，很少再改 | 直接渲染成 `docs/**/*.html`（`answer-me-with-html` 页，frontmatter 带 `kind`），没有 `.mjs`；总览同样收录 | `project-docs` 校验，`answer-me-with-html` 渲染 |
| 临时 | 回复、提问轮次、评审、诊断、handoff、报告 | `~/.agent-html/<project>/<时间>-<slug>.html` | `answer-me-with-html` |
| 临时（计划） | 实现计划、UI / 原型评审 | `~/.agent-html/<project>/plans/<时间>-<slug>/`（MDX，本地预览） | `visual-plan` |
| 临时（高保真） | 幻灯片 / PPT、展示页、diff 与计划评审、项目回顾 | 同上；PPT 另导出同名 `.pptx` | `visual-explainer` |

不使用 GitHub / GitLab issue：spec、ticket、分诊报告、wayfinder 地图都是 `docs/src/` 下的源文件，约定见 [skills/dev/references/local-tracker.md](skills/dev/references/local-tracker.md)，没有配置步骤。PR 正文仍是 Markdown。

判断标准：下个月还会有人或 agent 打开它，就是持久文档。临时页面里定下的结论要写回持久文档。结构化文档：agent 读 `.mjs`，人读 HTML，HTML 是生成物，不手改。叙述型文档没有 `.mjs`：HTML 内嵌源草稿，用 `am patch` 改，agent 用 `docs.mjs source <id>` 读。

## 结构：按工作场景打包

对 agent 只暴露 16 个 skill：五个场景包、三个共享输出层，加独立工具 `ego-browser`、`impeccable`、`openmontage`、`excalidraw-diagram-generator`、`visual-plan`、`darwin-skill`、`graphify` 与 `baoyu-post-to-wechat`。场景包里的每项能力是一个 mode：`skills/<包>/<mode>/MODE.md`（不叫 `SKILL.md`，以免 Cursor 等递归扫描的 agent 把它当成独立 skill）。

| skill | 类型 | 内容 |
|---|---|---|
| `dev` | 场景包 | 开发全流程：规划（grill、术语、调研、wayfinder、triage）、设计（spec、ticket、`arch-design`、`issue-design`）、构建、交付、工程配置、会话交接 |
| `write` | 场景包 | 写作三段、`writing-for-agents`、`teach` |
| `emil-designer` | 场景包 | 界面设计工程：动画（构建、评审、审计、性能、词汇）、`emil-design-eng`、`apple-design`、`mobile-native`、`break-ui`、`prototype`、库选择、Sonner、Swift |
| `opc` | 场景包 | 一人公司工具箱：需求调研（`requesthunt`）、Reddit / X / Product Hunt 查询、`seo-geo`、域名、AI 生图、logo 与 banner、会话存档 |
| `taste` | 场景包 | 反 AI 味前端美学（Taste Skill）：艺术指导与检测（`taste-skill`）、重设计、柔和 / 极简 / 粗野风格、先出图再写码、移动端概念图、品牌板、Stitch `DESIGN.md`、完整输出 |
| `answer-me-with-html` | 共享层 | 临时回复页 |
| `project-docs` | 共享层 | 持久文档 |
| `visual-explainer` | 共享层 | 幻灯片 / PPT / 高保真展示页 |
| `openmontage` | 独立工具 | 视频制作：不收录上游（约 90 MB、AGPL-3.0），首次使用由 `scripts/bootstrap.sh` 把固定版本拉到 `~/.openmontage` 并安装，再照上游 `AGENT_GUIDE.md` 走 12 条管线 |
| `excalidraw-diagram-generator` | 独立工具 | 自然语言生成 `.excalidraw` 图表（流程图、架构图、泳道、ER、时序等），带模板与加图标、加箭头脚本 |
| `darwin-skill` | 独立工具 | skill 自动优化：9 维 rubric 评分、爬山式改进（git 棘轮）、独立 judge 盲评、成果卡片；自带 `references/`、`scripts/`、`templates/` |
| `graphify` | 独立工具 | 把代码、文档、论文、图片、视频建成可查询的知识图谱（社区检测、god node、`query` / `path` / `explain`）；CLI 由 `uv tool install graphifyy` 另装，产物在 `graphify-out/` |
| `baoyu-post-to-wechat` | 独立工具 | 微信公众号发布：文章与贴图，方式 `api` / `remote-api` / `browser`（Chrome CDP）/ `ego`（Ego Lite，复用已登录的 mp.weixin.qq.com）；`scripts/wechat-post.ts` 按 `--method` 或 EXTEND.md `default_publish_method` 路由；Bun 脚本，依赖在 `scripts/` 下 `bun install` |
| `visual-plan` | 独立工具 | 计划的可视化评审页（架构图、线框、原型、文件图、待决问题）；默认本地 MDX，经 `npx @agent-native/core` 本地预览，不上传 |
| `impeccable` | 独立工具 | 前端界面设计：24 条命令（shape、critique、audit、polish、bolder、live 等）加检测引擎；自带 `reference/`、`scripts/`、`agents/`，整包原样放着，不拆 mode |

- 规划类 mode 跟着场景走：开发的规划在 `dev` 里；以后新增 `design` 等场景包时，各自带自己的规划 mode，不拆公共的 plan 包。
- mode 之间互相调用写成 “call the Skill tool with "<包>" and args "<mode>"”，用户命令写成 `/<包> <mode>`。包的 `SKILL.md` 负责把它解析成读 `<mode>/MODE.md`。
- 新增能力：属于某个场景就放进对应包，加 `MODE.md` 并在包的 `SKILL.md` 路由表加一行；被所有场景共用的输出层才做成独立 skill。新场景包照 [skills/dev/SKILL.md](skills/dev/SKILL.md) 的结构写。

## 可视化约定

- 每个 mode 的 `MODE.md` 和独立 skill 的 `SKILL.md`（`answer-me-with-html`、`visual-explainer`、`visual-plan`、`ego-browser` 除外；场景包的 `SKILL.md` 只在问用户选 mode 时回复）末尾有一节「Visual reply」（中文 skill 为「可视化回复」）：回复交给 `answer-me-with-html` skill 渲染，并写一行 `Shape:` 说明该 skill 的页面用哪些组件（`flow`、`sequence`、`er`、`tree`、`timeline`、表格、`callout`、`ask`）。新增 mode 或 skill 从 [templates/SKILL.md.template](templates/SKILL.md.template) 复制，保留这一节。
- skill 不在目标项目写 `.md` 文档：持久内容写成 `docs/src/` 下的 `.mjs`，用 `project-docs` 构建；代码、脚本和配置保持原格式。例外只有工具或平台规定的 Markdown：`AGENTS.md` / `CLAUDE.md`、包的 `README.md`、课程脚手架的 `readme.md`、远程 tracker 上的 issue 与 PR 正文，它们只放指向 `docs/` 的链接。
- 临时回复页用 `answer-me-with-html` 渲染到 `~/.agent-html/<project>/`，不进项目。
- 需要用户做决定时用 `ask` 面板，每页不超过 5 个。
- 设计类产出用 `arch-design`（`docs/features/<feature>/design.html`），拆单类产出用 `issue-design`（`docs/features/<feature>/issues.html`，依赖 `arch-design` 的 spec；本地 tracker 就是它）。用这两个 skill 时只改 spec，不改 viewer 模板。
- 页面要能双向交互：需要用户回答或调整时，提供回复 / 复制按钮，让结果能粘回对话（`answer-me-with-html` 的 `ask` 与回复按钮已具备）。
- 普通回复不手写 HTML / CSS / SVG；`answer-me-with-html` 的组件表达不了时才嵌入 ```html 块。需要交互（滑块、拖拽排序、对比多个方案）、原型或一次性编辑器时，改用 `visual-explainer` 手写整页 HTML，页面末尾必须有“复制为 prompt / JSON”按钮，让操作结果能粘回对话。
- 用户要幻灯片、PPT、汇报材料，或明确要更精美的展示页时，改用 `visual-explainer`：它手写整页 HTML，按自带模板与设计规则出图，PPT 先出 HTML 幻灯片再导出 `.pptx`。普通回复仍用 `answer-me-with-html`。

## 第三方 skill

- `mattpocock/skills` 的 skill 是 `dev` / `write` 的 mode（`skills/<包>/<name>/MODE.md`，映射见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。改动只做可视化适配（回复页、`docs/src` 的 `.mjs` 文档代替 Markdown 文件）和打包改写（`SKILL.md` → `MODE.md`、删掉 `agents/`、Skill 工具调用与 `/命令` 改成包加 mode 的写法），其余行为跟随上游。同步上游时先 diff 上游版本，再重放这两类改动，并更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 的版本号。
- `emilkowalski/skills` 的 skill 是 `emil-designer` 的 mode（`skills/emil-designer/<name>/MODE.md`，附属的 `RECIPES.md`、`AUDIT.md`、`PICKER.md` 等原样放在 mode 目录里，映射见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。改动只有三类：`SKILL.md` → `MODE.md` 并删掉 `disable-model-invocation`，末尾追加「Visual reply」，`improve-animations` 的计划改写成 `docs/src/animation-plans/` 的 `.mjs`；正文里对其他 mode 的引用由包的 `SKILL.md` 解析，不改正文。该上游的行文保留原样，不套用 Matt 的破折号规则。同步时先 diff 上游，再重放这三类改动，并更新版本号。根目录的 `performance-cheatsheet.md` 与 `.pl` 未收录。
- `ReScienceLab/opc-skills` 的 10 个 skill 是 `opc` 的 mode（`skills/opc/<name>/MODE.md`，`scripts/`、`references/`、`templates/`、`examples/` 原样放在 mode 目录里，映射见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。改动只有三类：`SKILL.md` → `MODE.md`，末尾追加「Visual reply」，`archive` 的存档改写成 `docs/src/archive/` 的 `.mjs`；跨 skill 引用由包的 `SKILL.md` 解析。上游是 Apache-2.0，保留 `skills/opc/LICENSE`。同步时先 diff 上游，再重放这三类改动，并更新版本号。示例 PNG 未收录。
- `answer-me-with-html` 原样收录，更新时整体替换目录并保留 `LICENSE`。
- `ego-browser` 来自 `citrolabs/ego-lite` 的 `skills/ego-browser/`，原样收录，更新时整体替换目录并保留 `LICENSE`。它是浏览器工具，不是场景包 mode，也不渲染回复页。
- `impeccable` 来自 `pbakaus/impeccable` 的 `skill/`（Apache-2.0），保持上游目录结构：引擎二进制按 `reference/*.md` 路径读取参考文件，所以不拆成 `MODE.md`。改动只有：`SKILL.src.md` 重命名为 `SKILL.md` 并替换模板占位符，去掉 `allowed-tools`，补「Bundled subagents」与「Visual reply」两节，`reference/degraded/` 由 `agents/` 正文生成。`PRODUCT.md`、`DESIGN.md`、`.impeccable/` 是引擎读写的格式，算工具规定的 Markdown 例外。同步上游时重新替换占位符并重放这些改动。
- `openmontage` 是本仓库自写的接入层，不含上游代码：`scripts/bootstrap.sh` 里的 `REV` 固定上游版本，升级时改 `REV`、更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)，并核对 `AGENT_GUIDE.md` 的路径与命令是否仍成立。
- `excalidraw-diagram-generator` 来自 `github/awesome-copilot` 的 `skills/excalidraw-diagram-generator/`（MIT），原样收录，只在 `SKILL.md` 末尾追加「Output location」与「Visual reply」；更新时整体替换目录、保留 `LICENSE`，再重放这两节。它是独立工具，不是场景包 mode。
- `visual-plan` 来自 `BuilderIO/skills` 的 `skills/visual-plan/`（MIT），收录 `SKILL.md` 与 `references/`，不收 `README.md`。改动只有两处：`SKILL.md` 的「Repo default: local-files mode」（默认走上游 local-files 模式，计划写到 `~/.agent-html/<project>/plans/`，不发布到托管 Plan 服务，除非用户明确要求），以及 `references/connection.md` 开头的覆盖说明。它自己产出评审页，所以不带「Visual reply」，也不再叠一页 `answer-me-with-html`。同步上游时 diff 后重放这两处。
- `visual-explainer` 来自 `nicobailon/visual-explainer` 的 `plugins/visual-explainer/`，去掉 Pi 扩展与 MCP 服务；改动只有输出路径（`~/.agent-html/<project>/`）、与 `answer-me-with-html` 的分工、PPT 导出方式（`pptx/package.json` 本地安装依赖）、不写 Markdown 附件。同步上游时 diff 后重放这些改动。
- `leonxlnx/taste-skill`（MIT）的 12 个 skill 是 `taste` 的 mode（`skills/taste/<上游目录名>/MODE.md`，`scripts/`、`library/`、`references/`、`assets/` 原样放在 mode 目录里，映射见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。不收旧版 `taste-skill-v1`、`taste-skill-v2-experimental`，不收 `evals/`。改动只有：`SKILL.md` → `MODE.md`，末尾追加「Visual reply」。同步由 `scripts/sync-upstream.mjs` 完成。
- `darwin-skill` 来自 `alchaincyf/darwin-skill`（MIT），收录 `SKILL.md`、`LICENSE`、`references/`、`scripts/`、`templates/*.html`、`test-prompts.json`，不收 `README*`、`assets/`、`docs/`、`showcase.html`、示例 PNG。改动只有：删掉「版本自检」一节（本目录不是上游克隆），末尾追加「可视化回复」。它是独立工具，不是场景包 mode。
- `graphify` 来自 PyPI 包 `graphifyy` 的 `graphify/skill.md`（Apache-2.0 或 MIT 任选，保留 `LICENSE`、`LICENSE-MIT`、`NOTICE`），收录为 `SKILL.md`，附 `references/`（取自包内 `skills/claude/references/`）。改动只有末尾追加「Visual reply」。`graphify-out/`（含 `GRAPH_REPORT.md`）是工具规定的输出格式，算 Markdown 例外。同步上游时 `pip download graphifyy --no-deps` 取新版 wheel，整体替换这两处，再重放这一节。不运行 `graphify install`（它会改 agent 配置）。
- `baoyu-post-to-wechat` 来自 `JimLiu/baoyu-skills` 的 `skills/baoyu-post-to-wechat/`（MIT，保留 `LICENSE`，改动记在包内 `NOTICE`）。改动有：新增 `scripts/wechat-ego.ts`、`scripts/wechat-ego-runner.mjs`（Ego Lite 发布）、`scripts/wechat-post.ts`（方式路由）、`references/ego-posting.md` 与测试；`scripts/wechat-extend-config.ts` 的 EXTEND.md 查找在 `$HOME` 路径之后再试系统账户 home；`SKILL.md` 补 `ego` 方式与「Visual reply」节；其余上游脚本不动。`upstream.json` 里是 `manual`：同步时 diff 上游，再重放这些改动，验证跑 `scripts/` 下的 `bun test`。
- `git-commit` 是 `dev` 的 mode（`skills/dev/git-commit/MODE.md`），来自 `github/awesome-copilot` 的 `skills/git-commit/`（MIT）。改动只有：删掉 `license`、`allowed-tools`，末尾追加「Visual reply」。
- 上游文字规范沿用：Matt 的 skill 正文不用破折号（em-dash）。

## 一键同步上游

`upstream.json` 记录每个第三方来源（仓库或 PyPI 包）、已收录的版本，以及怎么映射到本仓库。

~~~bash
node scripts/sync-upstream.mjs                 # 检查全部上游，只报告，不写文件
node scripts/sync-upstream.mjs taste-skill     # 只检查某一个
node scripts/sync-upstream.mjs --apply         # 把可自动同步的更新写进 skills/ 并更新 upstream.json 的 rev
~~~

- 自动重放的改动：`SKILL.md` → `MODE.md`、去掉的 frontmatter 键、删除的章节、末尾的「Visual reply」/「可视化回复」节（沿用当前文件里的那一节，首次收录用默认模板）。上游删除的文件会一并删除。
- 只检查不覆盖（`manual`）：`mattpocock-skills`、`impeccable`、`visual-explainer`、`visual-plan`、`openmontage`、`baoyu-post-to-wechat`，以及 `improve-animations`（emil）、`archive`（opc）。脚本只报告新版本，上游检出在 `~/.cache/skills-sync/<id>`；照上文各条的“改动”说明手工重放，再改 `upstream.json` 的 `rev`。
- 每次 `--apply` 之后：更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 的 Revision 行，跑下面的验证，看 `git diff`。新增上游或新增 mode 时，先在 `upstream.json` 加条目，再用 `--apply --force` 做首次收录。

## 验证

~~~bash
npx skills add . --list
node skills/answer-me-with-html/scripts/am.mjs render --no-open - <<'AM_EOF'
---
title: smoke
---
## A Flow
```flow
A -> B: ok
```
AM_EOF
node --test skills/dev/issue-design/scripts/test-build.mjs
node --test skills/dev/arch-design/scripts/test-issues.mjs
node --test skills/project-docs/scripts/test-docs.mjs
npm install --prefix skills/visual-explainer/pptx --no-package-lock --no-audit --no-fund
node skills/visual-explainer/pptx/export.mjs skills/visual-explainer/templates/slide-deck.html /tmp/ve-smoke.pptx
grep -rln 'GLOSSARY\.md\|\.scratch/' skills   # 应无结果
~~~
