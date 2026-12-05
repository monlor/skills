# Glossary Format

The glossary is the canonical language for this teaching workspace. It lives in `docs/src/glossary.mjs` (kind `glossary`) and is built into `docs/glossary.html` by the `project-docs` build. All explainers, exercises, and learning records should adhere to its terminology. Agents read the `.mjs` source, never the HTML. Building it is itself part of learning: compressing a concept into a tight definition is evidence the user understands it.

## Structure

```js
// docs/src/glossary.mjs
export default {
  kind: "glossary",
  title: "Strength Training Glossary",
  summary: "One or two sentence description of the topic this glossary covers.",
  data: {
    terms: [
      { term: "Hypertrophy", meaning: "Muscle growth driven by mechanical tension and metabolic stress over repeated training sessions.", avoid: ["Bulking", "getting big"] },
      { term: "Progressive overload", meaning: "Systematically increasing the demand on a muscle over time, via load, volume, or intensity.", avoid: ["Pushing harder", "levelling up"] },
      { term: "RPE (Rate of Perceived Exertion)", meaning: "A 1-10 self-rating of how hard a set felt, where 10 is failure and 8 means two reps left in the tank.", avoid: ["Effort score", "intensity rating"] },
    ],
  },
};
```

Each term has `term`, `meaning`, optional `avoid` (aliases to avoid) and optional `note` (for ambiguity resolutions).

## Rules

- **Add a term only when the user understands it.** The glossary is a record of compressed knowledge, not a dictionary the user reads to learn. If the user has just been introduced to a concept, wait until they can use it correctly before promoting it here.
- **Be opinionated.** When several words exist for the same concept, pick the best one and list the rest as aliases to avoid. This is how language compresses.
- **Keep definitions tight.** One or two sentences. Define what the term IS, not what it does or how to do it.
- **Use the glossary's own terms inside definitions.** Once a term is in the glossary, prefer it everywhere, including inside other definitions. This is what makes complex terms easier to grasp later.
- **Group by cluster** when natural clusters emerge (e.g. split into `docs/src/glossary/anatomy.mjs` and `docs/src/glossary/programming.mjs`, or prefix the `note`). A flat list is fine when terms cohere.
- **Flag ambiguities explicitly.** If a term is used loosely in the wider field, put the resolution in `note`: "In this workspace, 'set' always means a working set; warm-ups are tracked separately."
- **Revise as understanding deepens.** A definition the user wrote in week one may be wrong by week six. Update in place; do not leave stale entries.
