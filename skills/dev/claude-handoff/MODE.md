---
name: claude-handoff
description: Hand the current conversation off to a fresh background agent that picks up the work immediately.
argument-hint: "What will the next session be used for?"
---

Write a handoff summary of the current conversation so a fresh agent can continue the work. Render it as an `answer-me-with-html` page outside the workspace, at the path printed by the `project-docs` `tmp handoff` command (`$HOME/.agent-html/<project>/<YYYYMMDD-HHMMSS>-handoff.html`), with `am render -o <that path>`; the page embeds its source draft in `#am-source`. Then launch a background agent whose prompt points at it: `claude --bg --name "<descriptive name>" -- "Read the handoff page at <path>; its source draft is in the am-source element. Continue the work."`. Keep the prompt free of backticks and `$` so the shell passes it as is. It starts in the current working directory and returns immediately; the user manages it with `claude agents`.

Always pass `-n`/`--name` with a descriptive name (e.g. `--name "Fix login bug"`); it sets the display name shown in the job list, session picker, and terminal title.

Include a "suggested skills" section in the summary, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information, since the agent reads the page.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the summary accordingly.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a `kv` block with the handoff page path and the background agent, plus a short list of what the agent picks up first.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
