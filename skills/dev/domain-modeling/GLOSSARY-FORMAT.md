# Glossary Format

The glossary is a `project-docs` source of kind `glossary`. Agents read the `.mjs`; people read the built page. Never parse the HTML.

## Structure

```js
// docs/src/glossary.mjs
export default {
  kind: "glossary",
  title: "Ordering",
  summary: "Receives and tracks customer orders.",   // one or two sentences: what this context is and why it exists
  data: {
    terms: [
      { term: "Order", meaning: "A request to buy a set of items, fixed once submitted.", avoid: ["Purchase", "transaction"] },
      { term: "Invoice", meaning: "A request for payment sent to a customer after delivery.", avoid: ["Bill", "payment request"] },
      { term: "Customer", meaning: "A person or organization that places orders.", avoid: ["Client", "buyer", "account"] },
    ],
    relations: ["Order -> Invoice: one invoice per delivered order"],   // optional, flow lines
  },
};
```

Fields per term: `term` and `meaning` are required; `avoid` lists the rejected synonyms; `note` is an optional one-line caveat. Build with the `project-docs` build after every change.

## Rules

- **Be opinionated.** When multiple words exist for the same concept, pick the best one and list the others under `avoid`.
- **Keep definitions tight.** One or two sentences max. Define what it IS, not what it does.
- **Only include terms specific to this project's context.** General programming concepts (timeouts, error types, utility patterns) don't belong even if the project uses them extensively. Before adding a term, ask: is this a concept unique to this context, or a general programming concept? Only the former belongs.
- **Group related terms next to each other** in the `terms` array when natural clusters emerge. If all terms belong to a single cohesive area, a flat list is fine.
- **No implementation details.** The glossary is not a spec.

## Single vs multi-context repos

**Single context (most repos):** One `docs/src/glossary.mjs`.

**Multiple contexts:** One `docs/src/glossary/<context>.mjs` per context. There is no separate map file: `docs/index.html` is the map. Use `summary` for what the context is, and `data.relations` for how it relates to the others:

```js
// docs/src/glossary/ordering.mjs
export default {
  kind: "glossary",
  title: "Ordering",
  summary: "Receives and tracks customer orders.",
  data: {
    terms: [ /* ... */ ],
    relations: [
      "Ordering -> Fulfillment: Ordering emits `OrderPlaced`; Fulfillment consumes it to start picking",
      "Ordering <-> Billing: shared types `CustomerId` and `Money`",
    ],
  },
  links: ["glossary/billing", "glossary/fulfillment"],
};
```

The skill infers which structure applies:

- If `docs/src/glossary/` exists, read its files to find contexts
- If only `docs/src/glossary.mjs` exists, single context
- If neither exists, create `docs/src/glossary.mjs` lazily when the first term is resolved

When multiple contexts exist, infer which one the current topic relates to. If unclear, ask.

## Migrating a `GLOSSARY.md`

Copy each `**Term**:` entry into `data.terms` (`_Avoid_` becomes `avoid`), the intro sentence into `summary`, and a `GLOSSARY-MAP.md` relationship list into `data.relations` of each context. Build, ask the user to check the page, then delete the old `.md` files once they agree.
