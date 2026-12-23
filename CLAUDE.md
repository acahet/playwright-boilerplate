# Claude Code guide

Follow [`AGENTS.md`](AGENTS.md). It points to `docs/ai/repository-guidelines.md`, the shared source
of truth for this repository, and lists the reusable skills in `.agents/skills/`.

Skills are available here as `/<name>` through generated copies of the canonical skills in `.claude/skills/`; the
`pom-reviewer` skill is also available as a subagent in `.claude/agents/`, next to the hand-written QA subagents below.
Never edit those generated files — edit the canonical `.agents/skills/<name>/SKILL.md` and run
`npm run ai:skills:sync`.

Keep Claude-only configuration (hooks, permissions, settings) in `.claude/`.

## Commit-time traceability

Draft raw specs without waiting for ticket metadata. When refactoring or preparing a commit,
preserve references and add known BR, TC or ticket references from context. Never guess.
Each staged spec needs one reference at commit time (see `docs/ai/repository-guidelines.md`).

## Project lessons

Before acting, read and apply the project lessons. This includes Automator (`test-writer`) before
writing specs and anyone fixing specs, including Maintainer (`test-maintainer`) if configured.

Resolve `troubleshootPath` from `config/project-profile.json` (`e2e/config/project-profile.json`
in a monorepo) relative to the repository root. Read the selected file and use the heading named by
`troubleshootSection` if set. Only when the path is unset, use `docs/ai/troubleshoot.md`.
If the file or section is missing or ambiguous, stop and ask for the correct location.
Never create a second lessons file or fall back from a configured path.

Draft lessons as three lines with **Rule** (one instruction), **Why** (failure mode) and
**Do this** (exact helper or pattern). Add an entry only in the resolved location after a human
explicitly confirms the draft.

## Subagent routing

Four task-specific subagents in `.claude/agents/` split the QA workflow. `name:` is the kebab-case
identifier used to invoke them; the nickname lives in `description:`. `bootstrap-repo` lets an
adopter change both the models and the nicknames.

Every subagent loads its skills in three ways, and `unit-tests/agents/agent-skills.test.ts` checks all three:

- **Preload.** The `skills:` frontmatter lists exactly the skills the body names, and Claude Code injects
  each one's generated `.claude/skills/<name>/SKILL.md` (the full canonical body) at startup.
- **Read first.** The first action is to read those `SKILL.md` files and `docs/ai/repository-guidelines.md`
  (plus the reference plan `docs/test-plans/example-order-checkout.md` for the two plan subagents). If a
  read fails or is cut short, the subagent stops and names the file. It never improvises and copies no
  plan layout but the reference plan's, which `setup:cleanup` and `boilerplate:update` protect.
- **Proof.** Every plan, review and report ends with `Skills applied: <comma-separated skill names>`.
  `scenario-reviewer` gives the verdict NEEDS REVISION to a plan that lacks this line, or whose sections
  or Scenario Matrix columns differ from Step C of `discover-test-scenarios`.

Every subagent preloads at least one skill: `doc-ingester` uses `ingest-functional-docs`, and
`test-writer` uses `autonomous-task`, `create-page-object`, `debug-test` and `pom-reviewer`. When you add
a skill to a subagent, add it to both `skills:` and the read-first list. `npm run setup:cleanup`
removes a pruned layer's skill from both lists, and `npm run layer:add` puts it back where the
boilerplate has it.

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
