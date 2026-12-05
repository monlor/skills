# Resources Format

The resources doc is the curated set of trusted sources for this topic. It lives in `docs/src/resources.mjs` (kind `resources`) and is built into `docs/resources.html` by the `project-docs` build; agents read the `.mjs` source. Knowledge for explainers should be drawn from here, not from parametric guesses. Wisdom comes from the communities listed here.

## Structure

```js
// docs/src/resources.mjs
export default {
  kind: "resources",
  title: "Strength Training Resources",
  summary: "High-trust sources for programming and recovery",
  data: {
    sources: [
      { title: "Book: The Science and Practice of Strength Training by Zatsiorsky & Kraemer", url: "https://example.com", why: "Foundational text on programming and adaptation. Use for: periodisation, recovery, intensity zones." },
      { title: "Article: How Much Should I Train? by Greg Nuckols (Stronger By Science)", url: "https://example.com", why: "Evidence-based review of volume landmarks. Use for: weekly set targets per muscle group." },
      { title: "Community: r/weightroom", url: "https://reddit.com/r/weightroom", why: "High-signal subreddit, moderated against bro-science. Use for: programme critique, plateau troubleshooting." },
    ],
  },
  body: `## Wisdom (Communities)
Local: Tuesday strength class at {gym name}. Use for: real-time coaching feedback on lifts.

## Gaps
Areas the mission needs with no good resource yet.`,
};
```

Knowledge sources and communities go in `data.sources`; prefix communities with `Community:` in the title. Offline communities and the Gaps list go in `body`.

## Rules

- **High-trust only.** Prefer primary sources, recognised experts, peer-reviewed work, and communities with strong moderation. If a resource is marketing dressed as education, leave it out.
- **Annotate every entry.** A bare link is useless in three months. Fill `why` with one line: what it covers and when to reach for it.
- **Separate Knowledge from Wisdom.** Mirrors the philosophy in [SKILL.md](./SKILL.md). It is fine for a resource to appear in only one group.
- **Surface gaps explicitly.** If no good resource exists for an area the mission needs, write a `## Gaps` panel in `body` listing what is missing. This drives future search.
- **Prune ruthlessly.** A resource that turned out to be wrong, shallow, or off-mission should be removed, not buried. Better five sharp sources than thirty mediocre ones.
- **Record community preferences.** If the user has opted out of joining communities, note it here so future sessions don't keep proposing them.
