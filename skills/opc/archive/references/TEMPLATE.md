# Archive Template

Use this template when creating `docs/src/archive/YYYY-MM-DD-<slug>.mjs`.

```js
export default {
  kind: "note",
  title: "{Title}",
  summary: "One-line description of what was accomplished. [tags: keyword1, keyword2] [category: debugging]",
  date: "YYYY-MM-DD",
  links: ["archive/other-archive-slug"],   // optional: related archive ids
  data: {
    tags: ["keyword1", "keyword2", "keyword3"],
    category: "infrastructure | release | debugging | feature | design",
  },
  body: `## Context
- **Branch**: {branch name}
- **Version**: {if applicable}
- **Related Issue**: {if applicable}

## Issues Encountered & Solutions

### 1. {Issue Title}
- {Description of the problem}
- **Fix**: {How it was resolved}

## Key Changes
{Code snippets, config changes, or commands that were critical}

## Lessons Learned
{Optional: insights for future reference}`,
};
```

## Fields

- **tags**: searchable keywords for `grep -ril "keyword" docs/src/archive/`
- **category**: one of `infrastructure`, `release`, `debugging`, `feature`, `design`
- **links**: ids of related archives, for example `archive/2026-10-14-cloudwatch-logging`
