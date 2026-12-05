---
name: domain-modeling
description: Build and sharpen a project's domain model. Use when discussing codebase terminology, writing or editing the glossary, or recording or editing an ADR.
---

# Domain Modeling

Actively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing the glossary and decisions down the moment they crystallise. (Merely *reading* `docs/src/glossary.mjs` for vocabulary is not this skill: that's a one-line habit any skill can do. This skill is for when you're changing the model, not just consuming it.)

## File structure

Docs are written with the `project-docs` skill: `.mjs` sources under `docs/src/`, built into HTML pages under `docs/`. Read the `.mjs` sources, never the HTML. Read the project-docs source format before writing.

Most repos have a single context:

```
/
├── docs/
│   ├── index.html                    ← generated overview
│   ├── glossary.html                 ← generated
│   ├── adr/0001-event-sourced-orders.html   ← hand-written page, no .mjs
│   ├── adr/0002-postgres-for-write-model.html
│   └── src/
│       └── glossary.mjs              ← the glossary (kind `glossary`)
└── src/
```

If `docs/src/glossary/` exists (one `.mjs` per context), the repo has multiple contexts. `docs/index.html` is the map of contexts, and each context's `relations` field says how it relates to the others:

```
/
├── docs/
│   ├── adr/                          ← all decisions; name the context in the slug or `links`
│   └── src/
│       └── glossary/
│           ├── ordering.mjs
│           └── billing.mjs
└── src/
```

Create files lazily: only when you have something to write. If no glossary source exists, create `docs/src/glossary.mjs` when the first term is resolved. If no `docs/adr/` exists, create it when the first ADR is needed. ADRs are `answer-me-with-html` pages written straight into `docs/adr/` (no `.mjs`; see [ADR-FORMAT.md](./ADR-FORMAT.md)). After every change to a source file or ADR page, run the `project-docs` build.

### Migrating existing Markdown

If the repo still has `GLOSSARY.md`, `GLOSSARY-MAP.md` or `docs/adr/*.md` (also `src/*/docs/adr/`), migrate them when you first touch them: write the equivalent `.mjs` source (or, for ADRs, the page in `docs/adr/`), run the `project-docs` build, then ask the user to confirm the pages look right and delete the old `.md` files. Do not delete before the user agrees. A `GLOSSARY-MAP.md` is replaced by one `docs/src/glossary/<context>.mjs` per context; `docs/index.html` becomes the map.

## During the session

### Challenge against the glossary

When the user uses a term that conflicts with the existing language in the glossary, call it out immediately. "Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?"

### Sharpen fuzzy language

When the user uses vague or overloaded terms, propose a precise canonical term. "You're saying 'account': do you mean the Customer or the User? Those are different things."

### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: "Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?"

### Update the glossary inline

When a term is resolved, update the glossary source (`docs/src/glossary.mjs`, or the context's file) right there and rebuild. Don't batch these up: capture them as they happen. Use the format in [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

The glossary should be totally devoid of implementation details. Do not treat it as a spec, a scratch pad, or a repository for implementation decisions. It is a glossary and nothing else.

### Offer ADRs sparingly

Only offer to create an ADR when all three are true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

If any of the three is missing, skip the ADR. Use the format in [ADR-FORMAT.md](./ADR-FORMAT.md), and rebuild after writing it.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a table of terms (term, meaning, avoid), an `er` block when the terms form a model, and a callout for each ADR proposed or recorded.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
