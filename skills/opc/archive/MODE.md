---
name: archive
description: "Archive session learnings, debugging solutions, and deployment logs as searchable project notes under docs/src/archive/. Use when completing a significant task, resolving a tricky bug, deploying, or when the user says \"archive this\". Maintains a tag and category index for cross-session knowledge reuse."
---

# Archive Skill

Capture, index, and reuse project knowledge across sessions.

## When to Archive

- After completing a significant task (deploy, migration, major feature)
- After resolving a tricky debugging session
- When the user says "archive this"
- After any multi-step process with learnings worth preserving

## When to Consult Archives

- Before debugging infrastructure, deploy, or CI issues
- Before repeating a process done in a past session
- When encountering an error that may have been solved before

**Search**: `grep -ril "keyword" docs/src/archive/`
**Index**: `docs/index.html` lists every archive under "Notes"; `docs/src/archive/` holds the sources.

## Archive Workflow

1. List `docs/src/archive/` and grep for related existing archives
2. Write `docs/src/archive/YYYY-MM-DD-<slug>.mjs` with the `project-docs` skill (`kind: "note"`, see `references/TEMPLATE.md`)
3. Put the tags and category in `data` and in the `summary`, so they are searchable
4. If related archives exist, list their ids in `links`
5. Rebuild the docs with `project-docs`

## Lookup Workflow

1. Grep `docs/src/archive/` by keyword, tag or category
2. Read the matching `.mjs` source for detailed context
3. Apply learnings to current task

## Categories

- **infrastructure** — AWS, ECS, IAM, networking, secrets, CloudWatch
- **release** — TestFlight, versioning, Git Flow, CHANGELOG
- **debugging** — Bug fixes, error resolution, gotchas
- **feature** — Feature design, implementation notes
- **design** — UI/UX, icons, visual design

## Rules

- Keep entries concise but reproducible
- Focus on **problems, fixes, and exact commands**
- Use descriptive slugs (e.g., `cloudwatch-logging` not `session`)
- Always include `tags` and `category` in `data`, and optional `links` to related archives
- Never write `.md` files into the project

## Visual reply

Confirm an archive with a one-line terminal reply plus the page link. Archives are persistent docs, written with the `project-docs` skill. A lookup answer is a temporary page built with `answer-me-with-html`: call the Skill tool with "answer-me-with-html" and follow it, rendering to `$HOME/.agent-html/<project>/`.

Shape: a `tree` of the matching archives by category, then a table of the entry (tags, category, fix, command).

If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
