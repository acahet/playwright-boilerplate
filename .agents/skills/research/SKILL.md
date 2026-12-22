---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Spin up a **background agent** to do the research, so you keep working while it reads. Start it with a fresh context window.

**Graphify gate**: this repo's `enforce-graphify-first` hook blocks WebSearch and WebFetch until `graphify-out/` or `.graphify/` has been queried in the same session. Tell the background agent to satisfy this gate before fetching anything from the web.

Its job:

1. **Orient locally first.** Read `graphify-out/GRAPH_REPORT.md` if it exists, or search `src/pages/`, `src/data/`, `lib/api/endpoints/` and `docs/troubleshooting.md` with Glob/Grep if no graphify index exists yet. This satisfies the graphify gate and grounds the research in what the repo already knows.
2. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it.
3. Write the findings to a single Markdown file in `docs/`, citing each claim's source. Use a descriptive kebab-case name (e.g. `docs/playwright-tracing-api.md`).
