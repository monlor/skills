---
name: openmontage
description: 用 OpenMontage（开源 agentic 视频制作系统，12 条制作管线、100+ 工具）从一句需求做出完整视频：解说动画、纪念片、口播、产品演示、播客切片、配音本地化等，也能按参考视频或已有素材制作。首次使用自动拉取并安装上游。Use when 用户要做视频、短视频、解说视频、动画、剪辑素材、克隆某个参考视频的风格，或提到 OpenMontage。
argument-hint: "[视频需求 | 参考视频链接]"
---

# OpenMontage

把视频制作交给上游 [OpenMontage](https://github.com/calesthio/OpenMontage)：它用 YAML 管线清单加阶段导演 skill 驱动 agent，Python 只做工具和存档。本 skill 只负责拉取、安装和接入，不复制上游文件（约 90 MB，AGPL-3.0）。

本次需求：`$ARGUMENTS`

## 1. 安装上游

~~~bash
OM="$(bash "${CLAUDE_SKILL_DIR}/scripts/bootstrap.sh" | tail -1)"
~~~

没有 `CLAUDE_SKILL_DIR` 时用本文件所在目录。脚本把固定版本拉到 `~/.openmontage`（可用 `OPENMONTAGE_HOME` 改），跑 `make setup`，复制 `.env.example` 为 `.env`。已装好则秒回。依赖 Python 3.10+、Node、FFmpeg；缺哪个，按脚本报错告诉用户装法，不要替用户装系统软件。网络偶尔断，脚本已重试 5 次。

`.env` 里的 API key 全部可选。不要替用户填 key；用户要用付费 provider 时，让用户自己写进 `$OM/.env`。

## 2. 照上游指南执行

读 `$OM/AGENT_GUIDE.md` 并完整遵守，其中的路径都相对 `$OM`，命令在 `$OM` 里运行（用 `$OM/.venv/bin/python`）。要点：

- 所有视频需求必须走管线，不要自己写脚本直接调 API。
- 先 preflight（`make preflight`），再选管线，每个阶段先读对应的导演 skill。
- 用户先给了参考视频：读 `skills/meta/video-reference-analyst.md`。需求含糊：读 `skills/meta/onboarding.md`。
- 付费调用前说明工具、provider、模型和理由；换 provider 或模型前先问用户。

## 3. 与本仓库的衔接

上游的产物和进度在 `$OM/projects/` 下，这是视频工程，不是本仓库约定的文档，保持原样。仅这几处按本仓库约定调整：

- 上游每次要用户选方案、批准阶段的地方，用 `answer-me-with-html` 的 `ask` 面板（每页不超过 5 个）；终端只放结论与链接。
- 用户要看制作计划、成本、分镜或评审，也出临时页面，不在目标项目里写 `.md`。
- 视频成片留在 `$OM` 的工程目录里，回复里给绝对路径。用户要放进当前项目时再复制。
- 不修改 `$OM` 里的上游文件；`bootstrap.sh` 检测到本地改动会拒绝切换版本。

## 验证

1. `bash scripts/bootstrap.sh --no-setup` 输出安装路径，`git -C "$OM" rev-parse HEAD` 等于脚本里的 `REV`。
2. `make -C "$OM" preflight` 能列出可用工具。
3. `make -C "$OM" demo` 无需 key 渲染出样片。

任何一步失败，报告失败命令、错误输出和缺少的依赖，不要换路径继续。

## 可视化回复

给用户的每条回复（提问、制作方案、阶段审批、交付报告）都用 `answer-me-with-html` skill 生成临时页面：调用 Skill 工具 "answer-me-with-html" 并按它执行，用 `-o "$HOME/.agent-html/$(basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")/$(date +%Y%m%d-%H%M%S)-<slug>.html"` 写到项目外，终端只回复核心结论与页面链接。

Shape：`ask` 面板选管线 / provider / 渲染运行时；`flow` 画管线阶段；表格列成本与工具计划；`callout` 报阻塞。

未安装 `answer-me-with-html` 时说明一次，建议执行 `npx skills add monlor/skills --skill answer-me-with-html`，再用纯文本回复。
