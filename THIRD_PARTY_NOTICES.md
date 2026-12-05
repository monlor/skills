# Third-party notices

## mattpocock/skills

- Source: https://github.com/mattpocock/skills
- Revision: `49dd158` (2026-10-09)
- License: MIT (declared in the upstream `package.json`), Copyright (c) Matt Pocock
- Imported: every skill outside `skills/deprecated/` except `ask-matt` (its flow map is summarised in `skills/dev/SKILL.md`) and `setup-matt-pocock-skills` (its local-tracker and domain-docs templates became the fixed defaults `skills/dev/references/local-tracker.md` and `domain-docs.md`; the GitHub / GitLab trackers and label setup were dropped), regrouped by work scenario as modes of two bundles: `skills/<bucket>/<name>/SKILL.md` became `skills/dev/<name>/MODE.md` or `skills/write/<name>/MODE.md`.
- Mapping: `write` holds `writing-fragments`, `writing-beats`, `writing-shape`, `writing-for-agents` and `teach`; every other imported skill is under `dev`.
- Modified: each `SKILL.md` gained a "Visual reply" section; Markdown files the skills wrote into the target project (glossary, ADRs, specs, tickets, maps, research, coding standards, tracker config, teach and loop-me workspaces) are now `.mjs` sources under `docs/src/` built into HTML by `project-docs`, and temporary documents (handoff) are HTML pages under `~/.agent-html/`; `to-spec` builds an `arch-design` page; `to-tickets` designs tickets with `issue-design`; `grilling` asks each round as `ask` panels; `improve-codebase-architecture` renders its report with `answer-me-with-html` (its `HTML-REPORT.md` was removed); `code-review`, `implement-spec`, `to-spec`, `to-tickets`, `triage` and `wayfinder` point at the local tracker reference instead of a configured remote tracker, and `triage` works on `report` sources under `docs/src/triage/`. Bundling: `agents/openai.yaml` was dropped, `disable-model-invocation` lines were removed, "call the Skill tool with X" became "call the Skill tool with \"dev\" (or \"write\") and args X", and `/X` commands became `/dev X` or `/write X`.

## emilkowalski/skills

- Source: https://github.com/emilkowalski/skills
- Revision: `2d22863` (2026-10-11)
- License: MIT, Copyright (c) 2026 Emil Kowalski, see [skills/emil-designer/LICENSE](skills/emil-designer/LICENSE)
- Imported: all 15 skills under `skills/`, each as a mode of one bundle: `skills/<name>/SKILL.md` became `skills/emil-designer/<name>/MODE.md`, with companion files (`RECIPES.md`, `AUDIT.md`, `PLAN-TEMPLATE.md`, `STANDARDS.md`, `CATALOG.md`, `PICKER.md`, `API.md`) kept beside it. Not imported: the root `README.md`, `performance-cheatsheet.md` and `.pl`.
- Mapping: `emil-designer` holds `emil-design-eng`, `animate`, `animate-expo`, `review-animations`, `improve-animations`, `find-animation-opportunities`, `animation-performance`, `animation-vocabulary`, `apple-design`, `mobile-native`, `break-ui`, `prototype`, `pick-ui-library`, `ask-sonner` and `write-swift`.
- Modified: `disable-model-invocation` lines were removed (the bundle `SKILL.md` says when `prototype` and `pick-ui-library` may run); each `MODE.md` gained a "Visual reply" section; `improve-animations` writes its plans as `docs/src/animation-plans/NNN-slug.mjs` (`project-docs` notes) instead of `plans/*.md`. References to other skills inside a mode resolve to sibling modes through the bundle `SKILL.md`.

## qingyuna/answer-me-with-html

- Source: https://github.com/qingyuna/answer-me-with-html
- Revision: `af0239c`
- License: MIT, see [skills/answer-me-with-html/LICENSE](skills/answer-me-with-html/LICENSE)
- Imported unchanged from `skills/answer-me-with-html/`.

## nicobailon/visual-explainer

- Source: https://github.com/nicobailon/visual-explainer
- Revision: `7163c3e` (2026-08-28), version 0.11.0
- License: MIT, Copyright (c) 2025 Nico Bailon, see [skills/visual-explainer/LICENSE](skills/visual-explainer/LICENSE)
- Imported: `plugins/visual-explainer/` without `extension.ts` (Pi), `mcp/` and `.claude-plugin/`.
- Modified: `SKILL.md` gained routing against `answer-me-with-html`, a workflow table for `commands/`, an output location under `~/.agent-html/<project>/` and a PPT / PPTX section; Pi and MCP instructions and Markdown companions were removed; `pptx/package.json` was added so `export.mjs` installs its dependencies locally.

## citrolabs/ego-lite

- Source: https://github.com/citrolabs/ego-lite (`skills/ego-browser/`)
- Revision: `dca7003` (2026-09-17), skill version 2.0.0
- License: MIT, Copyright (c) 2026 CitroLabs, see [skills/ego-browser/LICENSE](skills/ego-browser/LICENSE)
- Imported unchanged. The skill drives the ego browser app and its `ego-browser` CLI, which are installed separately (see `skills/ego-browser/references/install.md`).

## pbakaus/impeccable

- Source: https://github.com/pbakaus/impeccable
- Revision: `2f98774` (2026-10-14), engine 0.1.14
- License: Apache-2.0, see [skills/impeccable/LICENSE](skills/impeccable/LICENSE). `reference/ios.md` and `reference/android.md` are distilled from ehmo/platform-design-skills (MIT, ehmo), per the upstream NOTICE.
- Imported: `skill/` (`SKILL.src.md`, `reference/`, `scripts/`, `agents/`) as `skills/impeccable/`.
- Modified: `SKILL.src.md` became `SKILL.md` with template placeholders filled in (`${CLAUDE_SKILL_DIR}/scripts`, `/impeccable` prefix, `ask` panel instruction), `allowed-tools` removed, and "Bundled subagents" and "Visual reply" sections added; `reference/degraded/` generated from the `agents/` bodies. The launcher downloads the engine binary on first run, as upstream does.

## calesthio/OpenMontage

- Source: https://github.com/calesthio/OpenMontage
- Revision: `e45f5b1` (2026-10-12)
- License: GNU AGPL-3.0
- Not redistributed: `skills/openmontage/` only holds a launcher (`SKILL.md`, `scripts/bootstrap.sh`) that clones the pinned revision into `~/.openmontage` on the user's machine. No upstream file is copied into this repository.

## ReScienceLab/opc-skills

- Source: https://github.com/ReScienceLab/opc-skills
- Revision: `d1949b2` (2026-10-14)
- License: Apache-2.0, see [skills/opc/LICENSE](skills/opc/LICENSE)
- Imported: all 10 skills under `skills/`, each as a mode of one bundle: `skills/<name>/SKILL.md` became `skills/opc/<name>/MODE.md`, with `scripts/`, `references/`, `examples/` and `templates/` kept beside it. Not imported: the root files (`README.md`, `CHANGELOG.md`, `skills.json`, `.claude-plugin/`, `.factory/`, `.hal/`, `.agents/`, `scripts/`, `skill-logos/`), each skill's `.claude-plugin/` and `.factory-plugin/` metadata, `archive/hooks/`, and the example PNG images of `banner-creator` and `logo-creator`.
- Mapping: `opc` holds `requesthunt`, `reddit`, `twitter`, `producthunt`, `seo-geo`, `domain-hunter`, `nanobanana`, `logo-creator`, `banner-creator` and `archive`.
- Modified: each `MODE.md` gained a "Visual reply" section; `archive` writes `docs/src/archive/<date>-<slug>.mjs` notes (`project-docs`, `kind: "note"`) instead of `.archive/*.md`. Cross-skill references (`<nanobanana_skill_dir>` and the like) resolve to sibling modes through the bundle `SKILL.md`.

## github/awesome-copilot

- Source: https://github.com/github/awesome-copilot (`skills/excalidraw-diagram-generator/`)
- Revision: `d75c3f5` (2026-10-15)
- License: MIT, Copyright GitHub, Inc., see [skills/excalidraw-diagram-generator/LICENSE](skills/excalidraw-diagram-generator/LICENSE)
- Imported: the whole skill directory (`SKILL.md`, `references/`, `scripts/`, `templates/`) as `skills/excalidraw-diagram-generator/`.
- Modified: `SKILL.md` gained "Output location" and "Visual reply" sections; everything else is unchanged.
- Also imported: `skills/git-commit/` (same revision) as `skills/dev/git-commit/MODE.md`, a mode of `dev`. Modified: `license` and `allowed-tools` frontmatter removed; a "Visual reply" section appended.

## BuilderIO/skills

- Source: https://github.com/BuilderIO/skills (`skills/visual-plan/`)
- Revision: `33bd81c` (2026-09-20)
- License: MIT, Copyright (c) 2026 Builder.io, see [skills/visual-plan/LICENSE](skills/visual-plan/LICENSE)
- Imported: `SKILL.md` and `references/` as `skills/visual-plan/`. Not imported: the skill's `README.md` (it links to media outside the skill) and the other skills in the repository.
- Modified: `SKILL.md` gained a "Repo default: local-files mode" section that makes the upstream local-files privacy mode the default (plans are written under `~/.agent-html/<project>/plans/`, nothing is published to the hosted Plans app unless the user asks), and `references/connection.md` gained a one-paragraph override note. The rest is unchanged. Local preview uses `npx @agent-native/core@latest plan local ...`, which is installed from npm on first run, and opens the hosted Plan UI against a localhost bridge.

## alchaincyf/darwin-skill

- Source: https://github.com/alchaincyf/darwin-skill
- Revision: `8a8b662` (2026-09-18), skill version 2.1
- License: MIT, Copyright (c) 2026 alchaincyf, see [skills/darwin-skill/LICENSE](skills/darwin-skill/LICENSE)
- Imported: `SKILL.md`, `references/`, `scripts/`, `templates/*.html` and `test-prompts.json` as `skills/darwin-skill/`. Not imported: `README.md`, `README_EN.md`, `assets/`, `docs/`, `showcase.html`, `templates/result-card.png`.
- Modified: the "版本自检" section was removed (the directory is not an upstream clone); a "可视化回复" section was appended.

## safishamsi/graphify

- Source: https://github.com/safishamsi/graphify, taken from the PyPI wheel `graphifyy` 0.9.91
- License: Apache-2.0 or MIT, at the user's choice, see [skills/graphify/LICENSE](skills/graphify/LICENSE), [LICENSE-MIT](skills/graphify/LICENSE-MIT) and [NOTICE](skills/graphify/NOTICE)
- Imported: `graphify/skill.md` as `skills/graphify/SKILL.md` and `graphify/skills/claude/references/` as `skills/graphify/references/`. The `graphify` CLI is not included; install it with `uv tool install graphifyy`.
- Modified: a "Visual reply" section was appended.

## leonxlnx/taste-skill

- Source: https://github.com/leonxlnx/taste-skill
- Revision: `f624f37` (2026-10-14)
- License: MIT, Copyright (c) 2026 Leonxlnx, see [skills/taste/LICENSE](skills/taste/LICENSE)
- Imported: 12 of the 14 skills under `skills/`, each as a mode of one bundle: `skills/<name>/SKILL.md` became `skills/taste/<name>/MODE.md` (`taste-skill`, `gpt-tasteskill`, `redesign-skill`, `soft-skill`, `minimalist-skill`, `brutalist-skill`, `stitch-skill`, `output-skill`, `image-to-code-skill`, `imagegen-frontend-web`, `imagegen-frontend-mobile`, `brandkit`), with companion files (`scripts/`, `library/`, `references/`, `assets/`, `DESIGN.md`) kept beside it. Not imported: the legacy `taste-skill-v1` and `taste-skill-v2-experimental`, `taste-skill/evals/`, the root README, sponsors' assets and the site.
- Modified: each `MODE.md` gained a "Visual reply" section. Kept in sync by `scripts/sync-upstream.mjs`.

## baoyu-post-to-wechat

- Source: https://github.com/JimLiu/baoyu-skills (`skills/baoyu-post-to-wechat/`)
- Revision: `bf1ff07` (2026-11-19, skill version 1.118.2)
- License: MIT, Copyright (c) 2026 Jim Liu, see [skills/baoyu-post-to-wechat/LICENSE](skills/baoyu-post-to-wechat/LICENSE)
- Imported: the whole skill (`SKILL.md`, `references/`, `scripts/`) as `skills/baoyu-post-to-wechat/`; upstream scripts unchanged except the EXTEND.md lookup in `scripts/wechat-extend-config.ts` (falls back to the OS account home when `$HOME` is a sandbox).
- Modified: added the Ego Lite method (`scripts/wechat-ego.ts`, `scripts/wechat-ego-runner.mjs`, `references/ego-posting.md`), the method router `scripts/wechat-post.ts`, their tests, `ego` in the setup references, and a "Visual reply" section in `SKILL.md`. Details in [skills/baoyu-post-to-wechat/NOTICE](skills/baoyu-post-to-wechat/NOTICE). Sync by hand (`manual` in `upstream.json`).

## MIT License text

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
