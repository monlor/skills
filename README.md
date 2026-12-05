# monlor/skills

个人 Agent Skills 仓库，通过 [Skills CLI](https://github.com/vercel-labs/skills) 安装到 Codex、Claude Code 等支持的 agent。

**设计目标：可视化，万物 HTML。** 目标项目里只生成 `.mjs` 源文件和 `.html` 页面，不写 Markdown 文档：

- **持久文档**：术语表、ADR、spec、架构、Issue、调研等写成 `docs/src/**/*.mjs`，由 [`project-docs`](skills/project-docs/SKILL.md) 构建到 `docs/`，`docs/index.html` 一页纵观全部设计文档。架构用 [`arch-design`](skills/arch-design/SKILL.md)，Issue 切片用 [`issue-design`](skills/issue-design/SKILL.md)。
- **临时页面**：回复、计划、评审、诊断、handoff 由 [`answer-me-with-html`](skills/answer-me-with-html/SKILL.md) 渲染到 `~/.agent-html/<project>/`，终端只留结论和链接。
- **幻灯片 / PPT 与展示页**：[`visual-explainer`](skills/visual-explainer/SKILL.md) 手写高保真 HTML（幻灯片、diff 与计划评审、项目回顾），PPT 可再导出 `.pptx`。

**按场景打包：** agent 只看到 16 个 skill。[`dev`](skills/dev/SKILL.md)（开发全流程，含 Matt 的 36 个开发 skill 与 `git-commit`）、[`write`](skills/write/SKILL.md)（写作与学习）和 [`emil-designer`](skills/emil-designer/SKILL.md)（界面设计工程，含 Emil Kowalski 的 15 个 skill）、[`opc`](skills/opc/SKILL.md)（一人公司工具箱，含 opc-skills 的 10 个 skill）和 [`taste`](skills/taste/SKILL.md)（反 AI 味前端美学，含 Taste Skill 的 12 个 skill）按意图路由到内部的 mode，也可以直接输入 `/opc seo-geo`、`/dev tdd`、`/write writing-shape`、`/emil-designer animate`、`/taste redesign-skill`；`answer-me-with-html`、`project-docs`、`visual-explainer` 是各场景共用的输出层；[`ego-browser`](skills/ego-browser/SKILL.md) 是独立的浏览器自动化工具；[`impeccable`](skills/impeccable/SKILL.md) 是独立的前端设计工具（24 条命令：shape、critique、audit、polish、live 等）；[`excalidraw-diagram-generator`](skills/excalidraw-diagram-generator/SKILL.md) 是独立的 Excalidraw 图表生成工具（输出 `.excalidraw` 文件）；[`visual-plan`](skills/visual-plan/SKILL.md) 是独立的可视化计划工具（默认本地 MDX，不上传）；[`darwin-skill`](skills/darwin-skill/SKILL.md) 是独立的 skill 优化工具（评分、爬山改进、成果卡片）；[`graphify`](skills/graphify/SKILL.md) 是独立的代码与文档知识图谱工具（需另装 `uv tool install graphifyy`）；[`baoyu-post-to-wechat`](skills/baoyu-post-to-wechat/SKILL.md) 是独立的微信公众号发布工具（API、Chrome CDP，或复用 Ego Lite 登录态的 `ego` 方式）。

新增或修改 skill 时遵守 [AGENTS.md](AGENTS.md) 的约定。

## 快速安装

需要安装 Node.js 和 npm（包含 `npx`）。在目标项目目录运行：

```bash
npx skills add monlor/skills
```

CLI 会让你选择 skill 和目标 agent，默认安装到当前项目。`dev`、`write`、`emil-designer` 和 `opc` 都依赖 `answer-me-with-html` 输出页面、依赖 `project-docs` 写持久文档，要装在同一目录下；全部 skill 一起装最省事：`npx skills add monlor/skills --skill '*'`。页面渲染需要 Node.js 20+。

```bash
# 查看仓库中可安装的 skill，不执行安装
npx skills add monlor/skills --list

# 安装指定 skill 到当前项目的 Codex
npx skills add monlor/skills --skill my-skill --agent codex

# 将仓库全部 skill 全局安装到 Codex，跳过交互
npx skills add monlor/skills --skill '*' --agent codex --global --yes
```

将 `my-skill` 替换为实际名称；其他 agent 可按需替换，例如 `claude-code`。`--all` 会安装到所有 agent，若只安装到 Codex，请使用上面的 `--skill '*' --agent codex`。

## 收录的 skill

| 来源 | skill | 改动 |
|---|---|---|
| 本仓库 | `dev`、`write`、`project-docs`，以及 `dev` 下的 `arch-design`、`issue-design` | 场景包路由、文档总览与构建、架构钻取页、Issue 切片页 |
| [qingyuna/answer-me-with-html](https://github.com/qingyuna/answer-me-with-html) | `answer-me-with-html` | 原样收录，是全部 skill 的页面输出层 |
| [citrolabs/ego-lite](https://github.com/citrolabs/ego-lite) | `ego-browser` | 原样收录；需另装 ego 浏览器与 `ego-browser` CLI |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | `excalidraw-diagram-generator` | 原样收录；追加输出位置与「Visual reply」节 |
| [BuilderIO/skills](https://github.com/BuilderIO/skills) | `visual-plan` | 收录 `SKILL.md` 与 `references/`；默认改为上游的 local-files 本地模式，计划写到 `~/.agent-html/<project>/plans/`，不发布到托管服务；预览用 `npx @agent-native/core` |
| [leonxlnx/taste-skill](https://github.com/leonxlnx/taste-skill) | 12 个 skill 作为 mode 收进 `taste`：`taste-skill`、`redesign-skill`、`soft-skill`、`minimalist-skill`、`brutalist-skill`、`gpt-tasteskill`、`image-to-code-skill`、`imagegen-frontend-web`、`imagegen-frontend-mobile`、`brandkit`、`stitch-skill`、`output-skill`；不收旧版 v1 / v2-experimental | `SKILL.md` → `MODE.md`，追加「Visual reply」节 |
| [alchaincyf/darwin-skill](https://github.com/alchaincyf/darwin-skill) | `darwin-skill` | 收录 `SKILL.md`、`references/`、`scripts/`、`templates/`；删掉版本自检一节，追加「可视化回复」节 |
| [safishamsi/graphify](https://github.com/safishamsi/graphify)（PyPI `graphifyy` 0.9.90） | `graphify` | 收录包内 Claude 版 `skill.md` 与 `references/`；追加「Visual reply」节；CLI 需另装 |
| [JimLiu/baoyu-skills](https://github.com/JimLiu/baoyu-skills) | `baoyu-post-to-wechat` | 整包收录；新增 Ego Lite 发布方式（`scripts/wechat-ego.ts`）与方式路由 `scripts/wechat-post.ts`；EXTEND.md 查找兼容被沙箱改写的 `$HOME`；追加「Visual reply」节；依赖用 `bun install` 安装 |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | `git-commit`，作为 mode 收进 `dev` | 删掉 `license`、`allowed-tools`，追加「Visual reply」节 |
| [nicobailon/visual-explainer](https://github.com/nicobailon/visual-explainer) | `visual-explainer` | 去掉 Pi 扩展与 MCP 服务；输出改到 `~/.agent-html/<project>/`；`pptx/` 自带依赖清单，用于导出 PPT |
| [ReScienceLab/opc-skills](https://github.com/ReScienceLab/opc-skills) | 上游全部 10 个 skill，作为 mode 收进 `opc`：调研与情报（`requesthunt`、`reddit`、`twitter`、`producthunt`）、增长（`seo-geo`、`domain-hunter`）、品牌素材（`nanobanana`、`logo-creator`、`banner-creator`）、`archive` | 每个 mode 追加「Visual reply」节；`archive` 的存档从 `.archive/*.md` 改为 `docs/src/archive/*.mjs`；未收录示例 PNG |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | 上游全部 15 个 skill，作为 mode 收进 `emil-designer`：动画（`animate`、`animate-expo`、`review-animations`、`improve-animations`、`find-animation-opportunities`、`animation-performance`、`animation-vocabulary`）、设计与手感（`emil-design-eng`、`apple-design`、`mobile-native`、`break-ui`、`prototype`）、库与语言（`pick-ui-library`、`ask-sonner`、`write-swift`） | 每个 mode 追加「Visual reply」节；`improve-animations` 的计划从 `plans/*.md` 改为 `docs/src/animation-plans/*.mjs` |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 上游除 `deprecated/`、`ask-matt`、`setup-matt-pocock-skills` 外的 36 个 skill，作为 mode 收进 `dev`（31 个）和 `write`（5 个）；不用 GitHub issue，spec、ticket、分诊都写进项目 `docs/` | 每个 skill 追加「Visual reply」节；原本写入项目的 Markdown（术语表、ADR、spec、ticket、调研、规范等）改为 `docs/src` 的 `.mjs`；`to-spec` 接 `arch-design`，`to-tickets` 接 `issue-design`；`grilling` 每轮问题用 `ask` 面板 |

来源版本与许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

**同步上游：** `node scripts/sync-upstream.mjs` 检查全部上游是否有新版本，加 `--apply` 一键更新可自动同步的 skill（来源清单在 [upstream.json](upstream.json)，规则见 [AGENTS.md](AGENTS.md)）。

## 仓库结构

```text
skills/
└── <skill-name>/
    ├── SKILL.md              # 必需：元数据和使用说明
    ├── scripts/              # 按需添加：可执行辅助脚本
    ├── references/           # 按需添加：详细参考资料
    └── assets/               # 按需添加：输出使用的资源
templates/
└── SKILL.md.template         # 新增模板，不会被识别为可安装 skill
```

Skills CLI 直接从 GitHub 发现并安装 `SKILL.md`，本仓库不需要 `package.json` 或 npm 发布流程。不要在仓库根目录放置 `SKILL.md`，以免影响多个 skill 的发现。

## 新增 skill

1. 在仓库根目录复制模板，替换路径中的 `my-skill`：

   ```bash
   mkdir -p skills/my-skill
   cp templates/SKILL.md.template skills/my-skill/SKILL.md
   ```

2. 编辑 `SKILL.md`：保留模板末尾的「可视化回复」节并写明页面形状；`name` 与目录名称一致，使用小写字母、数字和连字符，最长 64 个字符；`description` 说明能力和适用场景。完成正文中的占位内容，仅加入需要的资源，并从正文链接参考文件。

3. 检查本地发现结果，再在独立临时项目中试装：

   ```bash
   npx skills add . --list
   ```

   ```bash
   repo_dir="$PWD"
   test_dir="$(mktemp -d)"
   (
     cd "$test_dir" || exit 1
     npx skills add "$repo_dir" --skill my-skill --agent codex --copy --yes
   )
   ```

   检查临时目录中的 `.agents/skills/my-skill/SKILL.md` 及其资源。试装使用项目范围；不要添加 `--global`。发现和复制成功不代表 skill 的实际工作效果已经验证，还应使用代表性任务检查指令和脚本。

4. 提交并推送完成的 skill 到 GitHub，随后使用 `npx skills add monlor/skills --list` 验证远程发现结果。分享入口仍然是 `npx skills add monlor/skills`。

导入第三方 skill 时保留其许可证和来源说明。
