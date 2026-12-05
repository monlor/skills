---
name: to-tickets
description: Break a spec into a set of tracer-bullet tickets, each declaring its blocking edges, designed and reviewed as a drill-down issue page with issue-design on top of the arch-design architecture, then published to the configured tracker (the built issues page locally, or native blocking links on a real tracker).
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

This project tracks work locally: read [../references/local-tracker.md](../references/local-tracker.md) for where specs, tickets and reports live and how this mode's tracker words (issue, label, comment, close) map onto those files.

The tickets are designed with the `issue-design` skill: call the Skill tool with "dev" and args "issue-design" and follow it for the spec format, the checks and the build. `issue-design` slices on top of an `arch-design` architecture (`docs/src/features/<feature-slug>/design/architecture.spec.mjs` and `docs/features/<feature-slug>/design.html`), so each ticket's slice diagram reuses the interfaces, domain models and tables the design already defines. If there is no architecture spec, stop and tell the user to run `/dev to-spec` (which builds it) or the `arch-design` skill first. Do not fall back to plain-text tickets.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

Write the slices as the `issue-design` draft spec (`docs/src/features/<feature-slug>/issues/issue-design.spec.mjs`; slice `id` is `<NN>-<slug>`, `status` is the triage role, `completion` starts `not-started`): each ticket points `arch` at the architecture steps it covers, marks what it adds or modifies (`New` / `Mod`), and records its `blockedBy` edges. Then run the design check and the code check of `issue-design` (`--outline`) and fix the slicing until every open architecture step is covered or excluded with a reason. Do not build the HTML yet.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 4. Quiz the user

Present the proposed breakdown from the `--outline` result as a page (see Visual reply): a `flow` of the tickets and their blocking edges, then a table with one row per ticket. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first
- **What it delivers**: the end-to-end behaviour this ticket makes work
- **Architecture steps covered** and the elements it adds or modifies, with the outline's coverage and code check results

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it?
- Should any tickets be merged or split further?

Put each question in its own `ask` panel. Iterate until the user approves the breakdown: after each change, rerun `--outline` and show the new page.

### 5. Publish the tickets

Build the approved spec with `issue-design` (its build and browser check steps) to get `docs/features/<feature-slug>/issues.html` (and run the `project-docs` build so `docs/index.html` lists it), then publish the tickets: the built `issues.html` is the publication. Slices are numbered from `01` in dependency order (blockers first), each with the fields of the local ticket template below. No per-ticket files and no `.md` output. Change a ticket in the spec (bump `meta.version` and `meta.changes`) and rebuild.

Work the **frontier**: any ticket whose blockers are all done. For a purely linear chain that means top to bottom.

Do NOT close or modify any parent issue.

<local-ticket-template>

One slice in the issue-design spec:

- `id`: `<NN>-<slug>`; `title`: the ticket title
- `outcome`: the end-to-end behaviour this ticket makes work, from the user's perspective, not a layer-by-layer implementation list
- `blockedBy`: the ids of the tickets that gate this one, or empty (can start immediately)
- `status`: `ready-for-agent`; `completion`: `not-started`
- `acceptance`: `[{ text, check, done: false }]`, one per acceptance criterion

</local-ticket-template>



Avoid specific file paths or code snippets: they go stale fast. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: the outline for approval is the page described in step 4. The final report is a small page: a `kv` block with the `issues.html` path and the published ticket links, a table of the build and browser checks, and the next frontier ticket. `issues.html` is the main visual; do not repeat it on the report page.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
