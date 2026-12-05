---
name: implement-spec
description: "Implement the result of /to-spec and /to-tickets in code."
---

You have been provided a spec. This spec should have tickets associated with it, describing how to implement the spec.

This project tracks work locally: read [../references/local-tracker.md](../references/local-tracker.md) for where specs, tickets and reports live and how this mode's tracker words (issue, label, comment, close) map onto those files.

The goal is the entire spec implemented on a single **integration branch**, with every ticket resolved on the local tracker.

The tickets are not a list of steps. They are a **task graph** with blocking relationships between them. This means there is always a **frontier** of tickets which are ready to be grabbed.

The orchestrator (you) is the only one who edits the tracker sources (`spec.mjs`, `issue-design.spec.mjs`) and runs the `project-docs` build. Implementer and merger subagents never touch them, so parallel worktrees cannot conflict on those files. You track the frontier from `blockedBy` plus your own record of merged tickets.

Communication to and from subagents should be sparse. Communicate primarily through **context pointers**: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.

**Implementer subagents** should be run in the background where possible for maximum concurrency.

## Steps

1. Read the spec and tickets to understand the task graph. For the local tracker these are `docs/src/features/<feature>/spec.mjs` and the slices (`blockedBy`, `status`, `completion`) in `issues/issue-design.spec.mjs`; read the `.mjs`, not the HTML.

2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. Ensure the exploration subagent can save files - it should save its notes as a page outside the repo (an `answer-me-with-html` page under `~/.agent-html/<project>/`), accessible by all future subagents. This lets **implementer subagents** focus on implementation rather than exploration.

3. Create the integration branch. Set the spec `status` to `building`. If the user asks for a PR, open a draft PR after the first merge in step 5 (a branch with no commits ahead of main can't open one), marked as closing the spec and tickets.

4. Use **implementer subagents** to implement each ticket, each in its own worktree on its own branch. Each implementer subagent:
   - confirms its worktree is based on the integration branch before starting, and resets onto it if not;
   - calls the Skill tool with "dev" and args "tdd" to build the ticket;
   - merges the integration branch tip into its own branch before reporting done

5. Once an **implementer subagent** completes, merge its work to the integration branch with a **merger subagent**. Then mark that slice on the tracker yourself (`completion: "complete"`, `acceptance[].done` ticked, a `comments` entry, `meta.version` and `meta.changes` bumped, `project-docs` build) and commit it on the integration branch, so `issues.html` always shows the current frontier.

6. If this changes the **frontier** of available tickets, kick off more **implementer subagents** to work on the new tickets. This allows for maximum concurrency.

7. Once all tickets are complete, call the Skill tool with "dev" and args "code-review" on the integration branch. Fix all issues raised by the code review in a single **implementer subagent**.

8. If a draft PR exists, mark it ready for review. Either way, set the spec `status` to `done` (bump version, rebuild) once every slice is complete, and report the integration branch.

9. Clean up all **implementer subagent** worktrees.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a `flow` of the ticket task graph with the current frontier marked `*`, a status table per ticket (ok / warn / no), and a callout with the integration branch and review result.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
