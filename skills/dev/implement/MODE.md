---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker (for the local tracker, read its slice in `docs/src/features/<feature>/issues/issue-design.spec.mjs`) and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with "dev" and args "tdd" where possible, at pre-agreed seams.

Before starting, check that every slice in its `blockedBy` has `completion: "complete"`; if not, say which blockers are open and ask whether to proceed.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, call the Skill tool with "dev" and args "code-review" to review the work.

When done, update the ticket the way the tracker does: on the local tracker, set the spec `status` to `building` if it is still `ready`, set the slice's `completion` (the status of the slice itself stays as is), tick its `acceptance[].done`, append a `comments` entry with the commit and anything the next ticket needs, bump `meta.version` and `meta.changes`, and run the `project-docs` build.

Commit your work to the current branch.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a `flow` of the ticket's slice with changed nodes marked `+` / `~`, a table of acceptance criteria with status, and a diff block or `src=` quote for the key change.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
