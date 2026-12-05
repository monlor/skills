---
name: improve-codebase-architecture
description: Scan a codebase for deepening opportunities, present them as an answer-me-with-html report page, then grill through whichever one you pick.
---

# Improve Codebase Architecture

Surface architectural friction and propose **deepening opportunities**: refactors that turn shallow modules into deep ones. The aim is testability and AI-navigability.

This command is _informed_ by the project's domain model and built on a shared design vocabulary:

- Call the Skill tool with "dev" and args "codebase-design" for the architecture vocabulary (**module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**) and its principles (the deletion test, "the interface is the test surface", "one adapter = hypothetical seam, two = real"). Use these terms exactly in every suggestion, and don't drift into "component," "service," "API," or "boundary."
- The domain language in the glossary (`docs/src/glossary.mjs`, or `docs/src/glossary/` in a multi-context repo) gives names to good seams; ADRs in `docs/adr/` record decisions this command should not re-litigate.

## Process

### 1. Explore

**Scope before you scan: YAGNI.** Deepening a module pays off by making future changes to it easier, so put extra weight on the parts of the codebase that have recently changed. Decide *where* to look before you look:

- If the user named a direction (a module, a subsystem, a pain point), take it, and skip the inference below.
- Otherwise, walk back a good stretch of the commit history (`git log --oneline`) to find the codebase's hot spots, the files and areas that keep coming up, and let those paths pull your attention first. If the changes are scattered with no clear hot spot, widen the net.

Read the project's domain glossary (`docs/src/glossary.mjs`) and any ADRs (`docs/adr/`) in the area you're touching first. Read the `.mjs` sources, not the built HTML; an ADR page has no `.mjs`, so print its source with `node <project-docs>/scripts/docs.mjs source adr/NNNN-slug`.

Then spawn a sub-agent to walk the codebase. Don't follow rigid heuristics; explore organically and note where you experience friction:

- Where does understanding one concept require bouncing between many small modules?
- Where are modules **shallow**, with an interface nearly as complex as the implementation?
- Where have pure functions been extracted just for testability, but the real bugs hide in how they're called (no **locality**)?
- Where do tightly-coupled modules leak across their seams?
- Which parts of the codebase are untested, or hard to test through their current interface?

Apply the **deletion test** to anything you suspect is shallow: would deleting it concentrate complexity, or just move it? A "yes, concentrates" is the signal you want.

### 2. Present candidates as an HTML report

Build the report with the `answer-me-with-html` skill (call the Skill tool with "answer-me-with-html"); do not hand-write HTML. Use the `sheet` template. The lead gives the top recommendation in one sentence.

For each candidate, write one panel (two when the diagram needs room) with:

- **Files**: which files/modules are involved
- **Problem**: why the current architecture is causing friction
- **Solution**: plain English description of what would change
- **Benefits**: explained in terms of locality and leverage, and how tests would improve
- **Before / After diagram**: one `flow` (or `tree` for file layout) with change markers: `-` for the shallow modules and seams that go, `+` for the deepened module, `~` for what changes. The page adds the Before / After switch itself; do not draw two diagrams.
- **Recommendation strength**: one of `Strong`, `Worth exploring`, `Speculative`, in the panel `meta`

Add one comparison table across all candidates (strength, locality gain, leverage gain, test impact) with ok / warn / no status words.

End the report with a **Top recommendation** callout: which candidate you'd tackle first and why.

**Use the glossary vocabulary for the domain, and the `/dev codebase-design` vocabulary for the architecture.** If the glossary defines "Order," talk about "the Order intake module," not "the FooBarHandler," and not "the Order service."

**ADR conflicts**: if a candidate contradicts an existing ADR, only surface it when the friction is real enough to warrant revisiting the ADR. Mark it clearly in the panel (a `callout warn`: _"contradicts ADR-0007, but worth reopening because…"_). Don't list every theoretical refactor an ADR forbids.

Do NOT propose interfaces yet. Close the page with an `ask` panel: "Which of these would you like to explore?", one option per candidate, the top recommendation marked `*`.

### 3. Grilling loop

Once the user picks a candidate, call the Skill tool with "dev" and args "grilling" to walk the decision tree with them: constraints, dependencies, the shape of the deepened module, what sits behind the seam, what tests survive.

Side effects happen inline as decisions crystallize; call the Skill tool with "dev" and args "domain-modeling" to keep the domain model current as you go:

- **Naming a deepened module after a concept not in the glossary?** Add the term to `docs/src/glossary.mjs` and run the `project-docs` build. Create the source lazily if it doesn't exist.
- **Sharpening a fuzzy term during the conversation?** Update the glossary source right there.
- **User rejects the candidate with a load-bearing reason?** Offer an ADR, framed as: _"Want me to record this as an ADR (`docs/adr/NNNN-<slug>.html`) so future architecture reviews don't re-suggest it?"_ Only offer when the reason would actually be needed by a future explorer to avoid re-suggesting the same thing; skip ephemeral reasons ("not worth it right now") and self-evident ones.
- **Want to explore alternative interfaces for the deepened module?** Call the Skill tool with "dev" and args "codebase-design" and use its design-it-twice parallel sub-agent pattern.

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: the report in step 2. During the grilling loop, follow the round format of the grilling primitive.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
