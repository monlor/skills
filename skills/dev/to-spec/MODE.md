---
name: to-spec
description: "Turn the current conversation into a spec, write it to the project's local tracker, and build its drill-down architecture page with arch-design: no interview, just synthesis of what you've already discussed."
---

This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.

This project tracks work locally: read [../references/local-tracker.md](../references/local-tracker.md) for where specs, tickets and reports live and how this mode's tracker words (issue, label, comment, close) map onto those files.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Check with the user that these seams match their expectations.

3. Write the spec using the template below as a `project-docs` source: `docs/src/features/<feature-slug>/spec.mjs` (kind `spec`, `summary`: one sentence for the overview, `status: "ready"`, `data.tracker: "local"`). Map each template section to a `body` panel; the user stories are one numbered list panel. The spec file is the publication; there is no remote issue to create and no triage label to apply. `implement` / `implement-spec` move `status` on to `building` and `done`.

4. Turn the spec into a design page: call the Skill tool with "dev" and args "arch-design" and follow it, with the spec as the design source (`meta.source` points at `docs/src/features/<feature-slug>/spec.mjs`). It writes `docs/src/features/<feature-slug>/design/architecture.spec.mjs` and builds `docs/features/<feature-slug>/design.html`: the business flows, the swimlanes, and per step the interfaces, domain models, tables and external systems the spec decided on. Use the same `<feature-slug>` as the spec. The spec stays the source of truth for behaviour; the design page is the source `/dev to-tickets` slices against. If the spec changes later, update the design spec and rebuild (arch-design raises `meta.version`).

5. Run the `project-docs` build so `spec.html` and `docs/index.html` are current.

<spec-template>

Sections of the `body` (`## ` panels):

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: the seams check in step 2 is a page with a `flow` of the proposed seams and an `ask` panel to confirm them. The final report is a small page: a `kv` block with the `spec.html` link, the tracker link and the `design.html` path, and a table of the arch-design build and browser checks. `design.html` is the main visual; do not repeat it on the report page.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
