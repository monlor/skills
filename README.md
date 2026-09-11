# monlor/skills

个人 Agent Skills 仓库，通过 [Skills CLI](https://github.com/vercel-labs/skills) 安装到 Codex、Claude Code 等支持的 agent。

## 快速安装

需要安装 Node.js 和 npm（包含 `npx`）。在目标项目目录运行：

```bash
npx skills add monlor/skills
```

CLI 会让你选择 skill 和目标 agent，默认安装到当前项目。仓库目前只有基础结构和新增模板，尚无可安装的 skill；加入首个 `skills/<名称>/SKILL.md` 并推送后，上述命令即可安装。

```bash
# 查看仓库中可安装的 skill，不执行安装
npx skills add monlor/skills --list

# 安装指定 skill 到当前项目的 Codex
npx skills add monlor/skills --skill my-skill --agent codex

# 将仓库全部 skill 全局安装到 Codex，跳过交互
npx skills add monlor/skills --skill '*' --agent codex --global --yes
```

将 `my-skill` 替换为实际名称；其他 agent 可按需替换，例如 `claude-code`。`--all` 会安装到所有 agent，若只安装到 Codex，请使用上面的 `--skill '*' --agent codex`。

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

2. 编辑 `SKILL.md`：`name` 与目录名称一致，使用小写字母、数字和连字符，最长 64 个字符；`description` 说明能力和适用场景。完成正文中的占位内容，仅加入需要的资源，并从正文链接参考文件。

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
