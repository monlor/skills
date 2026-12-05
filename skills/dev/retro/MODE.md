---
name: retro
description: "Conduct a retrospective on a coding session."
---

The user has asked for a **retrospective**. You are suggesting improvements to the coding agent's **environment** to improve future runs.

## Steps

1. Call the Skill tool with "write" and args "writing-for-agents" for the writing style guide.

2. Read the primary sources for the session the user specifies. This may mean searching through session logs on this machine. If the user doesn't specify a session, default to the current one.

3. Look for candidates for improvement in these categories.

- **Navigation**: how easy was it for the agent to find the right files? Are there hidden dependencies between files? Would a **navigation pointer** make it easier? _Use when_ the session took a long time to find a piece of information.
- **Automated checks**: are there automated checks that could catch errors the agent made? Linting, typing, tests, filesystem linters? Read the repo's own check command first (its `package.json`/build-tool `lint`/`check` scripts, its CI workflow), so a check that already exists but sits unwired or silently broken is the finding, not a reinvention. A repo with no **guardrail** (no pre-commit hook and no CI job running its lint/typecheck/test command) is itself a finding: an un-linted repo is a standing missed opportunity, not a neutral default. _Use when_ the agent made a mistake an automated check could have caught, or the repo has no guardrail at all.
- **Coding standards**: should the **reviewer agent** be given a new rule to enforce? Should an existing rule be removed or clarified? Classify the violation first: a **mechanical** one (a fixed syntactic pattern, a banned API, an import shape, a file-location rule) gets a deterministic check, full stop: a custom rule in the repo's own linter, a new pre-commit hook, or a new CI job, whichever the repo's language and existing guardrail make cheapest. Default to building the check over writing the rule. Reserve the coding standards doc (`docs/src/standards.mjs`, a `rules` entry with `id`, `rule`, `why`, `check`) for genuine **judgement calls** (cross-file consistency, "matches the surrounding style," anything no guardrail could ever substitute for). _Use when_ the reviewer agent failed to catch a mistake.
- **Global AGENTS.md**: are there any steering instructions that should be moved to coding standards (or automated checks) instead? _Use when_ the AGENTS.md file is particularly large - in the repo OR the user's global scope.
- **Tool economy**: did the agent make expensive tool calls that could be streamlined? Is there any custom tooling (CLI's, MCP's) that is particularly token-inefficient? _Use when_ the agent made an expensive tool call.
- **No-ops**: look for instructions in steering files that don't modify the agent's behavior. _Use when_ the steering files are large and unwieldy.
- **Information access**: look for opportunities to increase the agent's access to information. Teeing dev server logs, readonly access to third-party services. _Use when_ a crucial piece of information was not available to the agent.

4. Present these candidates to the user, in order of severity.

## Reference

### Implementation vs Review

Remember that all work goes through two stages: implementation and review. The implementation agent has the most **context pressure**. They are responsible for exploration, writing code, and debugging failures.

The review agent has the least context pressure - it receives a diff, so no exploration needed. It often does not need to write code or debug.

This means that the review agent should be responsible for imposing coding standards, not the implementation agent.

### Files

You have access to several files in the repo:

- `CLAUDE.md`/`AGENTS.md`: these files are pushed to the context window of any agent working in this repo. They should be used incredibly sparingly, usually only for **navigation pointers** to other files.
- `docs/src/standards.mjs`: this source is read during review, not implementation. Edit the `.mjs` and run the `project-docs` build. Add **navigation pointers** to other docs if it grows past 1,000 lines.
- Docs (`docs/src/*.mjs`, built into `docs/*.html` with the `project-docs` skill): use docs as references files, pointed to by other files. Look for existing docs before writing new ones.
- Skills: use skills for docs (since their description goes into the agent's context window), or for user-invoked commands. Follow the advice in the `writing-for-agents` skill.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a `timeline` of what went sideways in the session, and a table of proposed environment changes (change, kind: check / standard / pointer / tooling, effort).

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
