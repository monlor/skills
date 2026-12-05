---
name: producthunt
description: Search and retrieve content from Product Hunt. Get posts, topics, users, and collections via the GraphQL API. Use when user mentions Product Hunt, PH, or product launches.
---

# ProductHunt Skill

Get posts, topics, users, and collections from Product Hunt via the official GraphQL API.

## Prerequisites

Set access token in `~/.zshrc`:
```bash
export PRODUCTHUNT_ACCESS_TOKEN="your_developer_token"
```

Get your token from: https://www.producthunt.com/v2/oauth/applications

**Quick Check**:
```bash
cd <skill_directory>
python3 scripts/get_posts.py --limit 3
```

## Commands

All commands run from the skill directory.

### Posts
```bash
python3 scripts/get_post.py chatgpt                    # Get post by slug
python3 scripts/get_post.py 12345                      # Get post by ID
python3 scripts/get_posts.py --limit 20                # Today's featured posts
python3 scripts/get_posts.py --topic ai --limit 10     # Posts in topic
python3 scripts/get_posts.py --after 2026-01-01        # Posts after date
python3 scripts/get_post_comments.py POST_ID --limit 20
```

### Topics
```bash
python3 scripts/get_topic.py artificial-intelligence  # Get topic by slug
python3 scripts/get_topics.py --query "AI" --limit 20 # Search topics
python3 scripts/get_topics.py --limit 50              # Popular topics
```

### Users
```bash
python3 scripts/get_user.py rrhoover                  # Get user by username
python3 scripts/get_user_posts.py rrhoover --limit 20 # User's posts
```

### Collections
```bash
python3 scripts/get_collection.py SLUG_OR_ID          # Get collection
python3 scripts/get_collections.py --featured --limit 20
```

## API Info
- **Endpoint**: https://api.producthunt.com/v2/api/graphql
- **Type**: GraphQL
- **Rate Limits**: 6250 complexity points / 15 min
- **Docs**: https://api.producthunt.com/v2/docs

## Visual reply

Every reply this skill gives the user (findings, results, reports, progress) is a page built with the `answer-me-with-html` skill: call the Skill tool with "answer-me-with-html" and follow it. The terminal reply keeps only the core conclusion and the page link. This rule overrides any step above that says to present something as a chat table or list.

Reply pages are temporary: render them with `answer-me-with-html` using `-o ~/.agent-html/<project>/<YYYYMMDD-HHMMSS>-<slug>.html` (`<project>` is the repo folder name). Anything that must outlive the session is a persistent doc, written with the `project-docs` skill: structured docs (glossary, standards, maps, specs, tickets) as `.mjs` sources under `docs/src/`, narrative docs (ADR, research, out-of-scope) as `answer-me-with-html` pages straight into `docs/`. Never write `.md` files into the project; code, scripts and config keep their own format.

Shape: a table of posts, topics or users with votes, dates and links.

When this skill only runs underneath another skill, the calling skill owns the reply. If `answer-me-with-html` is not installed, say so once, suggest `npx skills add monlor/skills --skill answer-me-with-html`, and reply in plain text.
