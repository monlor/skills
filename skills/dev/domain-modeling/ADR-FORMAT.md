# ADR Format

ADRs are narrative, written once and rarely edited, so they have no `.mjs` source. An ADR is an `answer-me-with-html` page written straight into `docs/adr/` with `kind: adr` in its frontmatter, numbered sequentially: `0001-slug.html`, `0002-slug.html`, etc. `docs/index.html` picks them up. Agents read an ADR's source draft with `node <project-docs>/scripts/docs.mjs source adr/NNNN-slug`.

Create the `docs/adr/` directory lazily: only when the first ADR is needed. Run the `project-docs` build after writing, so the overview lists it.

## Template

```bash
node <answer-me-with-html>/scripts/am.mjs render --no-open - -o docs/adr/0001-event-sourced-orders.html <<'AM_EOF'
---
title: Orders are event-sourced
subtitle: The Order write model stores events; read models are projections
kind: adr
status: accepted
date: 2026-10-14
---
{1-3 sentences: what's the context, what did we decide, and why.}
AM_EOF
```

To change an ADR later, edit one panel with `am patch docs/adr/0001-event-sourced-orders.html --panel "<title>"`, or render the whole draft again to the same path.

That's it. An ADR can be a single paragraph. The value is in recording *that* a decision was made and *why*, not in filling out sections.

## Optional fields and sections

Only include these when they add genuine value. Most ADRs won't need them.

- **`status`** (`proposed | accepted | deprecated | superseded`): useful when decisions are revisited. Pair `superseded` with a `## Superseded by` line in the old ADR that links the new one, and a `supersedes` line in the newer ADR's body.
- **`## Considered Options`** panel: only when the rejected alternatives are worth remembering
- **`## Consequences`** panel: only when non-obvious downstream effects need to be called out
- **`links`** (frontmatter, comma-separated): ids of related docs, such as the glossary or a design page

## Numbering

Scan `docs/adr/` for the highest existing number and increment by one.

## Migrating existing ADR Markdown

For each `docs/adr/NNNN-slug.md` (or `src/*/docs/adr/`), render `docs/adr/NNNN-slug.html` with the first heading as `title`, the status frontmatter as `status`, `kind: adr`, and the text as the panels. Keep the number. Build, ask the user to check the pages, then delete the old `.md` files once they agree.

## When to offer an ADR

All three of these must be true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will look at the code and wonder "why on earth did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

If a decision is easy to reverse, skip it: you'll just reverse it. If it's not surprising, nobody will wonder why. If there was no real alternative, there's nothing to record beyond "we did the obvious thing."

### What qualifies

- **Architectural shape.** "We're using a monorepo." "The write model is event-sourced, the read model is projected into Postgres."
- **Integration patterns between contexts.** "Ordering and Billing communicate via domain events, not synchronous HTTP."
- **Technology choices that carry lock-in.** Database, message bus, auth provider, deployment target. Not every library: just the ones that would take a quarter to swap out.
- **Boundary and scope decisions.** "Customer data is owned by the Customer context; other contexts reference it by ID only." The explicit no-s are as valuable as the yes-s.
- **Deliberate deviations from the obvious path.** "We're using manual SQL instead of an ORM because X." Anything where a reasonable reader would assume the opposite. These stop the next engineer from "fixing" something that was deliberate.
- **Constraints not visible in the code.** "We can't use AWS because of compliance requirements." "Response times must be under 200ms because of the partner API contract."
- **Rejected alternatives when the rejection is non-obvious.** If you considered GraphQL and picked REST for subtle reasons, record it; otherwise someone will suggest GraphQL again in six months.
