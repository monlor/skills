---
name: writing-fragments
description: "Writing, explore: mine raw fragments, no structure yet."
---

<what-to-do>

This is pure **explore**: widen the space of what could be written without committing to structure. Committing is _exploit_, a separate skill's job. Run a grilling session that produces fragments, interviewing the user relentlessly about whatever they want to write about. Imposing phases, outlines, or article structure is out of scope here.

As fragments emerge from either side of the conversation, append them to a single note source, `docs/src/writing/<slug>-fragments.mjs` (kind `note`, built into an HTML page by the `project-docs` build). Fragments are kept in `.mjs`, not Markdown; if the user wants a Markdown copy they ask for an export, or name a Markdown file as the destination.

If the user did not pass a path, ask once where to save the document (default the path above), then remember it for the rest of the session. Run the `project-docs` build after a batch of appends so the page stays current.

Capture fragments from the very first thing the user says, including the initial prompt.

On first write, create the source with `title` set to a working title (it can change later) and nothing else: no summary, no date, no `links`.

</what-to-do>

<supporting-info>

## What is a fragment

A fragment is any piece of text that might survive into the final article. It must be _readable by the author_ (the author can tell what it means), but it does not need to define its terms or be comprehensible to a cold reader. The bar is "is this a piece of good writing?", not "is this a self-contained argument?"

Fragments are deliberately heterogeneous. Examples of what could be a fragment:

- A sharp sentence you'd want to deploy somewhere but don't yet know where.
- A claim with a one-line justification.
- A vignette: a thing that happened, a code snippet, a scenario, an analogy.
- A half-thought: "something about how X feels like Y, work this out later."
- A quote, a piece of dialogue, an overheard line.
- A list of related observations that hang together by feel.
- A complaint, a confession, a punchline.
- A **leading word**: a compact metaphor or coinage the whole piece can hang on (one term that names the idea, the way _tracer bullets_ or _fog of war_ names a whole pattern).

Of these, the leading word is the most valuable fragment to land. It is load-bearing: name the right one in explore and it shapes the structure, the transitions, and the title later, paying dividends through the entire exploit phase. When the conversation circles a recurring idea, push to coin a word for it.

The novelist's diary is the model: years of unstructured noticings that later get mined for raw material. Fragments are noticings.

## File format

The `body` is one `## Fragments` panel (the page needs a panel title; it is not part of any fragment) holding the fragments. Escape backticks and `${` inside the template literal.

```js
// docs/src/writing/<slug>-fragments.mjs
export default {
  kind: "note",
  title: "Working title",
  summary: "Raw fragments, no structure yet",
  body: `## Fragments

A first fragment lives here.

It can be multiple paragraphs. It can include lists, code, quotes: whatever
shape the fragment naturally takes.

---

A second fragment.

---

> A quoted line that the user wants to keep around.

A reaction to it.

---

- A cluster of related observations
- That hang together by feel
- And want to be near each other
`,
};
```

Fragments are separated by a horizontal rule (`\n---\n`). No headings inside the fragments. No tags. No order beyond the order they were added.

## Writing rhythm

Append silently. Don't ask permission for each fragment. Mention what you added in passing ("adding that"), but don't interrupt the conversation with save dialogs.

Before every write: re-read the source from disk. The user may have edited, reordered, or deleted fragments between turns, so preserve their changes. Never overwrite the source; only append (or, if the user asks, edit a specific fragment in place).

The user can say "cut the last one", "rewrite that one sharper", "merge those two" at any time. Treat those as first-class instructions.

</supporting-info>

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a `tree` of the fragments grouped by theme; the fragments themselves stay Markdown.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
