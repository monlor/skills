---
name: to-questionnaire
description: Turn a decision you can't fully answer into a questionnaire for someone else to fill in.
---

Turn something the user can't answer alone into a **questionnaire**: a page they hand to one person to fill in async, or fill out together over a meeting. The recipient holds knowledge the user lacks; the questionnaire pulls it out of them.

**Grill the send, not the subject.** Interview the user only about the _send_, which they can always answer: who it goes to, and what they need back. The questions in the page then target the **gap** between what the recipient knows and what the user needs.


1. **Who is it going to?** Ask, in one exchange, the recipient's role, expertise, and relationship to the user. This fixes the questionnaire's tone and how much context it must carry. Done when you know who the recipient is and what they know that the user doesn't.

2. **What do you need back?** Ask, in one exchange, the specific decisions or facts the user can't resolve alone and needs from this person. Done when you have a concrete list of what the user must walk away able to do or decide.

3. **Write the questionnaire.** Draft questions aimed at the gap from steps 1–2, following the Document structure below. Write it as a `project-docs` source, `docs/src/questionnaires/<slug>.mjs` (kind `questionnaire`, `status: "open"`, slug from the topic), run the `project-docs` build, and report the page path `docs/questionnaires/<slug>.html`. Done when the page builds and every item the user named in step 2 is covered by a question. The recipient answers on the page and sends back the Reply button's output; the user pastes it into the session, and the source flips to `status: "answered"`.

## Document structure

Frame the document as a **discovery questionnaire**: the user lacks context, the recipient holds it. Order questions most-important-first, since async means you may only get one pass, and group them into `##` panels by theme once there are more than a handful. Questions are `ask` panels, so the recipient picks answers and types comments on the page and returns them with the Reply button. Write the `body` using the template below.

<questionnaire-template>

```js
// docs/src/questionnaires/<slug>.mjs
export default {
  kind: "questionnaire",
  title: "<Questionnaire title>",
  summary: "Why this questionnaire exists and the decision riding on it",
  status: "open",
  body: `From [the user] to [the recipient]. How your answers will be used: [where they go].

## Context
One paragraph orienting a recipient who wasn't in the user's head. Enough to answer well, not a page.

## How to answer
Deadline and rough effort. Partial answers and "I don't know" are useful: flag anything you're unsure of rather than skipping it. Use the Reply button at the bottom to send your answers back.

## <Theme heading>
One \`##\` panel per theme, with its questions in it, most-important-first.

## Anything else?
A closing catch-all: anything we didn't ask that we should know?`,
};
```

Every question is one idea, never compound, written as an `ask` block inside its theme panel. Give 2 to 6 likely answers as options and always include a "Something else (add a comment)" option, since the recipient's typed comment travels with the Reply. Add a one-line _why this matters_ only where the question could be misread or invite a throwaway answer.

<question-example>
```ask
What load is the system expected to handle at launch? (Why this matters: it decides whether we provision for burst traffic now or defer it.)
- Under 100 requests per second | defer burst handling
- 100 to 1,000 requests per second | provision autoscaling
- Over 1,000 requests per second | needs load testing first
- Something else (add a comment)
```
</question-example>

</questionnaire-template>

## Visual reply

Every reply this skill gives the user (questions, findings, plans, progress, the final report) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as plain text, a numbered list or a chat code block.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: `ask` panels for the questions about the send (who, what you need back), then a page that previews the questionnaire.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
