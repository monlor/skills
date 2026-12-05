---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a research doc in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Spin up a **background agent** to do the research, so you keep working while it reads.

Its job:

1. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it.
2. Write the findings as a single `answer-me-with-html` page, `docs/research/<slug>.html` (frontmatter `kind: research`, no `.mjs`). Cite each claim's source in a `## Sources` table with the columns `Source` (a link), `Used for` (the claim), one row per claim. Put the narrative in the other panels.
3. Run the `project-docs` build so `docs/index.html` lists the page, and say where the page is.

```markdown
---
title: Stripe webhook retries
subtitle: How long and how often Stripe retries failed webhooks
kind: research
date: 2026-10-14
---
## Findings
...

## Sources
| Source | Used for |
|---|---|
| [Stripe docs: Webhooks](https://docs.stripe.com/webhooks) | Live mode retries for up to three days with exponential backoff |
```

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a callout with the answer, a table of claims with their primary source, and a `kv` block with the paths of the research source and its page.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
