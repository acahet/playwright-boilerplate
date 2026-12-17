# Claude Code guide

Follow [`AGENTS.md`](AGENTS.md). It points to `docs/ai/repository-guidelines.md`, the shared source
of truth for this repository, and lists the reusable skills in `.agents/skills/`.

Skills are available here as `/<name>` through generated stubs in `.claude/skills/`; the
`pom-reviewer` skill is also available as a subagent in `.claude/agents/`, next to the hand-written QA subagents below.
Never edit those generated files — edit the canonical `.agents/skills/<name>/SKILL.md` and run
`npm run ai:skills:sync`.

Keep Claude-only configuration (hooks, permissions, settings) in `.claude/`.

## Subagent routing

Four task-specific subagents in `.claude/agents/` split the QA workflow. `name:` is the kebab-case
identifier used to invoke them; the nickname lives in `description:`. `bootstrap-repo` lets an
adopter change both the models and the nicknames.

| Nickname     | Subagent (`name:`)    | Model    | Tools                               | Role                                                                    |
| ------------ | --------------------- | -------- | ----------------------------------- | ----------------------------------------------------------------------- |
| Indexer      | `doc-ingester`        | `haiku`  | Bash, Read, Glob                    | `npm run docs:ingest`, verify `docs/functional-analysis/md/`, PII check |
| Test Analyst | `scenario-discoverer` | `sonnet` | Read, Grep, Glob, Write             | Drafts the plan in `docs/test-plans/`, no specs                         |
| Gatekeeper   | `scenario-reviewer`   | `opus`   | Read, Grep, Glob (read-only)        | Audits gaps, mocks and a11y, then waits for human sign-off              |
| Automator    | `test-writer`         | `sonnet` | Read, Grep, Glob, Write, Edit, Bash | Only after approval: Zod, POMs, specs, `npm run verify:agent`           |

```mermaid
flowchart LR
    Docs["PDF / Word / MD Specs"] --> Ingest["Indexer (doc-ingester)<br/>Model: haiku<br/>docs:ingest + PII check"]
    Ingest --> Discover["Test Analyst (scenario-discoverer)<br/>Model: sonnet<br/>Drafts test plan"]
    Discover --> Review["Gatekeeper (scenario-reviewer)<br/>Model: opus (Read-Only)<br/>Audits gaps, mocks & a11y"]
    Review --> Gate{"Human Sign-Off<br/>Approve test plan"}
    Gate -- "Changes needed" --> Discover
    Gate -- "Approved" --> Write["Automator (test-writer)<br/>Model: sonnet / haiku<br/>Writes Zod, POMs & specs"]
    Write --> Verify["npm run verify:agent"]
    Verify --> Graphify["Refresh graphify-out/"]
```
