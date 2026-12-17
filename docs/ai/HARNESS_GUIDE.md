# Agent Harness Guide (1 page)

🇮🇹 [Leggi in italiano](HARNESS_GUIDE.it.md)

## 1. What Is This Agent Harness? (5-Layer Mental Model)

The harness is the set of rules, playbooks, indexes and checks that keep an AI assistant inside
this repo's conventions.

| #   | Layer                     | Plain-English analogy                              | Where it lives                                  |
| --- | ------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| 1   | **Constitution**          | The house rules nobody may break                   | `AGENTS.md`, `docs/ai/repository-guidelines.md` |
| 2   | **Modular Skills**        | Focused playbooks, opened only when needed         | `.agents/skills/*/SKILL.md`                     |
| 3   | **Local Knowledge Graph** | A searchable map of the real code and requirements | `graphify-out/`, `docs/functional-analysis/md/` |
| 4   | **Mechanical Guardrails** | A safety net that acts while the AI edits          | `.claude/settings.json` + `.claude/scripts/`    |
| 5   | **Verification Gate**     | The final health check before a human reviews      | `npm run verify:agent`                          |

1. **Constitution** — no XPath, no hard waits, strict Page Object Model, contract checks only
   through Playwright with Zod `.passthrough()`, desktop-only `320px` reflow check.
2. **Skills** — ISTQB/WCAG-grounded; small and task-scoped, so the prompt stays short and the AI
   stays on topic.
3. **Knowledge graph** — indexes the code and the functional specs (PDF/Word converted to
   Markdown with `markitdown`), so the AI looks up real Page Objects and requirements instead of
   guessing.
4. **Guardrails** — hooks block rule violations mid-edit, force a graph lookup first, and format
   the code on save.
5. **Gate** — lint, type check, format check, unit tests, guidelines check and the affected specs.

## 2. Which Skill Do I Start From?

Golden rule: **`discover-test-scenarios` → `review-scenarios` (human sign-off) → implement →
`review-branch`**.

| Situation                                               | Start with                                  |
| ------------------------------------------------------- | ------------------------------------------- |
| New or existing repo adopting this boilerplate          | `bootstrap-repo`                            |
| Previously pruned a layer (API, a11y, ZAP…) and need it | `add-layer`                                 |
| New feature or ticket, no plan yet                      | `discover-test-scenarios`                   |
| A test plan exists and must be checked                  | `review-scenarios` (then a human signs off) |
| Page with no page object yet                            | `create-page-object`                        |
| Spec with raw locators or hard-coded data               | `refactor-spec`                             |
| Test failing or flaky                                   | `debug-test`                                |
| Just wrote or changed page objects/specs                | `pom-reviewer`                              |
| Branch ready to merge                                   | `review-branch`                             |
| Not sure, want it done end to end                       | `autonomous-task`                           |

`delegate-to-claude` (Codex leading Claude) is not in this repo's `.agents/skills/` yet; add it
there before relying on it.

## Subagent Routing (Claude Code)

Four Claude Code subagents in `.claude/agents/` split the QA workflow; nicknames and models are configurable in `bootstrap-repo`.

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

## 3. How We Prevent Hallucinations

- **Grounding:** the AI searches `graphify-out/` and the ingested specs before it answers or edits.
- **Small, task-scoped skills:** less context, fewer invented steps.
- **Human sign-off on test plans** before any code is written.
- **Zod contract validation** (`.passthrough()`) on mocks, so a made-up response shape fails fast.
- **Hook and verify gates:** violations are blocked mid-edit and `npm run verify:agent` must pass.

## 4. 60-Second Architecture Pitch

"We test with Playwright and TypeScript, organised as a strict Page Object Model: locators,
actions and page classes are separate, so specs read like plain steps. Rules such as no XPath and
no hard waits are written once in a constitution. On top sits an agent harness: small skills guide
each job, a local knowledge graph lets the AI look up real code and requirements instead of
guessing, hooks stop mistakes while it edits, and one command, `npm run verify:agent`, checks
everything before a human reviews. People decide the plan; the AI does the repeatable work."
