---
name: loop-me
description: Grill me about specs for the workflows I want to build, within this workspace.
argument-hint: "A workflow to design, or nothing to go find one"
---

Run a stateful `/dev grilling` session whose only output is **workflow** specs. Use the grilling discipline (relentless, a round of questions at a time, a recommended answer attached to each) aimed at the vocabulary and goal below. Create, edit, and delete specs as the grilling resolves things.

## The loop lens

A **loop** is a recurring pattern in the user's life: their career, their week, their morning, a single repeated activity. Picturing a life as loops within loops reveals how predictable its activities really are, which is what makes them worth **delegating**. Use the lens to find loops worth specifying, and propose ones the user hasn't noticed.

A **workflow** is the spec of one loop, made real. You run a workflow on a loop: the loop is its running instantiation. Workflows live in `docs/src/workflows/*.mjs` (kind `workflow`, built into `docs/workflows/*.html` by the `project-docs` build) and are the source of truth.

## Vocabulary

A shared language, reached for only when a workflow calls for it: never a checklist. **Mandate nothing structural**: a workflow needs no AI, no checkpoint, and no schedule unless the grilling shows it does.

- **Trigger**: what fires each run, an **event** (a new email, a new issue) or a **schedule** (every morning). Event-triggering is usually the more efficient.
- **Checkpoint**: a human-in-the-loop point where the user is asked to verify or decide. Some workflows have none and run autonomously; some use no AI at all.
- **Push right**: defer the checkpoint as far as it will go. Do maximal work before involving the human, so they are asked once, late, with everything prepared.
- **Brief**: what a checkpoint presents, a tight, decision-ready summary (what was produced, why, and a link down to the asset itself), never the raw output. The user reads a brief, not a draft. Speed of review is imperative.

## Definition of done

A workflow spec is done when an implementer agent could build it without asking a single question. Grill until then; nothing is done while a question remains.

## The workspace

- `docs/src/workflows/<slug>.mjs`: one spec per workflow (kind `workflow`, `status` `draft` or `active`; draw the flow with `flow` or `sequence`). Run the `project-docs` build after each change.
- `docs/src/notes.mjs` (kind `note`): raw notes on the user's world, the tools they use, the channels they process, and their own terminology for both. When it is empty or thin, interview them about their world before specifying anything. Sharpen fuzzy terms into canonical ones as they surface, and record them here.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: follow the round format of the grilling primitive (one `ask` per question), plus a `flow` of the workflow as it is specified so far.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
