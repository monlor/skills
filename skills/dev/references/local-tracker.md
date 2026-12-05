# Local tracker

Every `dev` mode tracks work in files inside the project, as `project-docs` sources under `docs/src/`, built into pages under `docs/`. There is no remote issue tracker, no setup step and no `gh` / `glab` issue or label commands. A project can add extra rules in `docs/src/agents/issue-tracker.mjs`; when that file exists, read it too.

Read the `project-docs` skill and its source format before writing. Agents read and edit the `.mjs` sources; people read the pages. After every change, run the `project-docs` build.

## Where things live

| Thing | Source | Page |
|---|---|---|
| Spec | `docs/src/features/<feature>/spec.mjs` (kind `spec`, `data.tracker: "local"`) | `docs/features/<feature>/spec.html` |
| Architecture | `docs/src/features/<feature>/design/architecture.spec.mjs` (`arch-design`) | `docs/features/<feature>/design.html` |
| Implementation tickets | slices in `docs/src/features/<feature>/issues/issue-design.spec.mjs` (`issue-design`) | `docs/features/<feature>/issues.html` |
| Incoming reports (bugs, requests someone else raised) | `docs/src/triage/NNNN-<slug>.mjs` (kind `report`) | `docs/triage/NNNN-<slug>.html` |
| Wayfinder map | `docs/src/maps/<effort>.mjs` (kind `map`) | `docs/maps/<effort>.html` |
| Rejected requests | none: an am page written straight to `docs/out-of-scope/<concept>.html` (`kind: out-of-scope`) | `docs/out-of-scope/<concept>.html` |

Ticket slices: `id` is `<NN>-<slug>` numbered from `01` in dependency order; `blockedBy` lists slice ids; `acceptance: [{ text, check, done }]`; `completion` notes what was done; `status` holds the triage state; `comments: [{ date, author, text }]` holds the conversation, newest last. A ticket reference looks like `<feature>/<NN>-<slug>` (for example `checkout/03-refund-flow`).

## Word map

The modes were written for a remote tracker. Read their words as follows:

| A mode says | Do this |
|---|---|
| publish to the issue tracker / create an issue | add a slice to the feature's `issue-design.spec.mjs`, or write `spec.mjs`; for a report with no feature yet, write a `report` source |
| fetch the ticket / issue | read the slice or `report` source |
| issue number such as `#42` | a slice id (`<feature>/<NN>-<slug>`) or a report id (`triage/NNNN`) |
| label / triage label / apply a role | set `status` (state role) and `data.category` (`bug` / `enhancement`) |
| comment / triage notes / agent brief comment | append to `comments`, or write the brief into the slice fields / the report `body` |
| close the issue | slice: `completion: "complete"` and every `acceptance[].done` ticked (`status` stays as is; `complete` wins); report: `status: "wontfix"` |
| sub-issue / child issue / parent issue | slice in the same feature / ticket entry in a map's `data.tickets` / the feature spec |
| native blocking relationship | `blockedBy` |
| frontier query | entries whose `blockedBy` are all done and that are not yet claimed or done |
| external PRs as a request surface | not used: PRs are only reviewed with `code-review` |

After any change, bump the spec's `meta.version` and `meta.changes` where the format has them, then run the `project-docs` build.

## Triage states

The triage roles are used as-is, no mapping: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`; categories `bug` and `enhancement`. A report that turns `ready-for-agent` and belongs to a feature with an `issue-design` spec can also become a slice there; link the two with `data.feature` on the report and a comment on the slice.

## Wayfinding operations

Used by `/dev wayfinder`. The **map** is one source file; its **child** tickets are entries in its `data.tickets`.

- **Map**: `docs/src/maps/<effort>.mjs`. `body` holds the panels `## Destination`, `## Notes`, `## Decisions so far`, `## Not yet specified` (the fog) and `## Out of scope`.
- **Child ticket**: `{ id, title, type, status, blockedBy?: [], question, answer? }`. `id` is numbered from `01`; `type` is `research`, `prototype`, `grilling` or `task`; `status` is `open`, `claimed` or `resolved`.
- **Frontier**: `open` tickets whose `blockedBy` are all `resolved`; first in array order wins.
- **Claim**: set `status: "claimed"`, save and rebuild before any work.
- **Resolve**: set `status: "resolved"`, write `answer`, append a gist and link to Decisions so far, then rebuild.

## Legacy files

If the project has old Markdown trackers (`.scratch/<feature>/spec.md`, `issues/NN-slug.md`, `map.md`), convert each spec to `spec.mjs`, each issue to a slice (`Status:` → `status`, `Blocked by:` → `blockedBy`, `## Comments` → `comments`) and each map to a map source. Build, ask the user to check the pages, and delete the old files only after they agree.
