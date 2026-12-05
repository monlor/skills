# Domain docs

How every `dev` mode consumes this project's domain documentation. These are fixed defaults: there is no setup step. A project can override them in `docs/src/agents/domain.mjs`; when that file exists, it wins.

## Before exploring, read these

Read the `.mjs` sources, never the built HTML.

- **`docs/src/glossary.mjs`** (`data.terms`), or
- **`docs/src/glossary/<context>.mjs`** if that folder exists: one file per context. Read each one relevant to the topic. `docs/index.html` is the map of contexts.
- **`docs/adr/`**: read ADRs (hand-written pages; print one's source draft with `node <project-docs>/scripts/docs.mjs source adr/NNNN-slug`) that touch the area you're about to work in. In multi-context repos, check each ADR's `links` and slug for the context it belongs to.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/dev domain-modeling` skill (reached via `/dev grill-with-docs` and `/dev improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved. If you find old `GLOSSARY.md`, `GLOSSARY-MAP.md` or `docs/adr/*.md` files, read them, and let `/dev domain-modeling` migrate them.

## File structure

Single-context repo (most repos):

```
/
├── docs/
│   ├── index.html                     ← generated overview
│   ├── adr/
│   │   ├── 0001-event-sourced-orders.html     ← hand-written page, no .mjs
│   │   └── 0002-postgres-for-write-model.html
│   └── src/
│       └── glossary.mjs
└── src/
```

Multi-context repo (presence of `docs/src/glossary/`):

```
/
├── docs/
│   ├── adr/                           ← all decisions; context named in slug or `links`
│   └── src/
│       └── glossary/
│           ├── ordering.mjs
│           └── billing.mjs
└── src/
```

After changing any source or ADR page, run the `project-docs` build so the pages and `docs/index.html` stay current.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in the glossary. Don't drift to synonyms the glossary explicitly avoids (`avoid`).

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/dev domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_
