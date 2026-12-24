# Agent Harness Guide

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

## How to use it

Once the project is set up, pick the line that matches what you have in hand and follow its recipe.
You start a skill by typing `/<skill>` in Claude Code or Copilot, or `$<skill>` in Codex. You can
also describe the task in plain words and the assistant picks the skill.

| You have…                                           | Recipe                                                     |
| --------------------------------------------------- | ---------------------------------------------------------- |
| A specification as PDF, Word, Excel or PowerPoint   | [1. From a document to tests](#1-from-a-document-to-tests) |
| A ticket or user story, no document                 | [2. From a story to tests](#2-from-a-story-to-tests)       |
| Tests that already exist and you want them reviewed | [3. Review existing tests](#3-review-existing-tests)       |
| A test plan someone else wrote                      | [4. Review a test plan](#4-review-a-test-plan)             |
| A failing or flaky test                             | [5. Fix a failing test](#5-fix-a-failing-test)             |
| A question: is it worth automating?                 | [6. Decide what to automate](#6-decide-what-to-automate)   |
| One screen to check for accessibility or security   | [7. Check one screen](#7-check-one-screen)                 |
| A finished branch                                   | [8. Before a pull request](#8-before-a-pull-request)       |
| A project to keep up to date or extend              | [9. Maintain the project](#9-maintain-the-project)         |

Every recipe that writes tests stops twice for a person: once to approve the plan, once to approve
an automation decision. No answer is not an approval.

### 1. From a document to tests

1. **Convert the document to Markdown.** Install the converter once with
   `uv tool install "markitdown[all]"`, then convert each file into one folder:

   ```sh
   mkdir -p ../functional-docs
   markitdown checkout-spec.pdf  > ../functional-docs/checkout-spec.md
   markitdown checkout-rules.docx > ../functional-docs/checkout-rules.md
   markitdown price-table.xlsx   > ../functional-docs/price-table.md   # each sheet becomes a table
   ```

   Open the result and check it. A scanned PDF has no text to extract and comes out nearly empty:
   run it through OCR first. Keep these files out of the repository when they hold customer data.

2. **Tell the skills where the documents are.** Add `FUNCTIONAL_DOCS_DIR=../functional-docs` to
   `.env`. If you also have the application's code, add `DOMAIN_REPOS=frontend=../my-frontend`.

3. **Draft the plan.** Run `/discover-test-scenarios` and name the feature, for example
   "checkout with a discount code". It reads the documents, finds the page objects and fixtures you
   can reuse, and writes `docs/test-plans/<feature>.md`. When the documents have no testable
   acceptance criteria, it writes them first with `acceptance-criteria`.

4. **Deepen the plan where it matters** (optional; each skill adds to the same plan):
   - `/boundary-and-risk-analysis` for fields, rules and limits;
   - `/state-transitions` for statuses and workflows;
   - `/accessibility-checks` and `/security-tests` for the screens and data involved;
   - `/test-pyramid-layers` to put each case on the cheapest layer that proves it.

5. **Gate the plan.** Run `/review-scenarios docs/test-plans/<feature>.md` until it says READY.
   Read the plan, then add `Approved-By: human` to its header yourself.

6. **Implement.** Run `/autonomous-task docs/test-plans/<feature>.md`. It writes the page objects,
   fixtures and specs, runs `npm run verify:agent`, fixes its own failures (at most 5 attempts) and
   has `pom-reviewer` check the result.

7. **Check what changed.** Run `npm run runs:baseline` on a green run before step 6, and
   `npm run runs:compare` after it. See [Compare two runs](../setup/SETUP.en.md#compare-two-runs).

### 2. From a story to tests

1. Run `/acceptance-criteria` with the story pasted in. It returns criteria numbered `AC-1`,
   `AC-2`… and marks anything it had to guess as `unknown`. Answer those before going on.
2. Continue with step 3 of [recipe 1](#1-from-a-document-to-tests), pasting the criteria instead of
   pointing at documents.

### 3. Review existing tests

| What you want to know                                 | Run                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------- |
| Do these page objects and specs follow the POM rules? | `/pom-reviewer src/pages/checkout src/tests/ui/checkout`       |
| Fix a spec that has raw locators or hard-coded data   | `/refactor-spec src/tests/ui/checkout.spec.ts`                 |
| Is everything on this branch fine to merge?           | `/review-branch <branch>`                                      |
| What is in this GitHub pull request, and is it ready? | `/investigate-pr <number>`                                     |
| Are the tests on the right layer (unit, API or UI)?   | `/test-pyramid-layers` on the folder or the plan               |
| Is the suite paying off? Flaky rate, run time, upkeep | `/automation-roi` (see [recipe 6](#6-decide-what-to-automate)) |

`pom-reviewer` and `review-branch` only report; nothing changes until you ask for the fixes.

### 4. Review a test plan

Run `/review-scenarios docs/test-plans/<plan>.md`. It checks completeness, test data, merge
coherence and whether each case can be automated, and ends with READY, NEEDS ATTENTION or BLOCKED
and an `Evidence still needed` list.

### 5. Fix a failing test

1. Run `/debug-test <spec path>` and paste the error. It classifies the failure, reproduces it
   narrowly and fixes the cause without loosening an assertion.
2. Run `/log-test-error` to record the cause and fix in `docs/troubleshooting.md`.
3. When a whole run went red, `npm run runs:compare` shows which tests regressed, which are new
   failures and which were already failing.

### 6. Decide what to automate

Run `/automation-roi` with the candidate tests or a plan. It writes a recommendation to
`docs/automation-decisions/<topic>.md` with the break-even point and the metrics to watch, then
stops. Nothing is automated until a person sets `Approved-By: human` and `Status: Approved` in that
file; `autonomous-task` checks it.

### 7. Check one screen

- `/accessibility-checks` with the screen or story: barriers per surface (keyboard, focus, screen
  reader, zoom). Automated axe checks are the `a11y` layer.
- `/security-tests` with the feature: who may do what, refusals to expect, sessions and input.
  Automated passive scanning is the `zap-passive` layer.

### 8. Before a pull request

1. `/review-branch <branch>`: the checks plus a review against this repository's rules.
2. `/pr-description-writer`: a short description, and it flags unrelated changes in the diff.
3. `/safe-rename` before renaming or changing any value that more than one file uses.

### 9. Maintain the project

- `/add-layer`: bring back a layer the bootstrap removed, such as `a11y` or `api`.
- `npm run boilerplate:update` (or `/update-boilerplate`): take a newer boilerplate release
  ([guide](../setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)).

## Quick Start & Graphify Setup (No MCP)

Opening this repository in Claude Code, GitHub Copilot or Codex loads [AGENTS.md](../../AGENTS.md), the
Constitution in [docs/ai/repository-guidelines.md](../../docs/ai/repository-guidelines.md) and every
`.agents/skills/*` workflow, with no plugin setup. Graphify is the official CLI, not an MCP server.

First-time clone setup:

```sh
npm ci
npx playwright install
cp .env.example .env
uv tool install graphifyy && graphify extract . && graphify hook install
npm run verify:agent
```

`graphify extract .` writes the knowledge graph to `graphify-out/` (`GRAPH_REPORT.md`,
`graph.json`). Agents query it with `graphify query`, `graphify path` and `graphify explain`, and
`graphify update .` refreshes it (`graphify-sync.ts` runs it for you when the CLI is installed).

### Keeping the index small

**Already have `graphify-out/` or `.graphify/manifest.json`?** Audit before you change anything:

```sh
node scripts/harness/graphify-sync.ts --audit   # read-only Keep / Slim down / Remove table
node scripts/harness/graphify-sync.ts --prune   # apply it, after a person confirmed the table
```

A plain sync leaves a manifest in the older schema untouched. It also holds `graphify update .` while
the graph contains ignored paths, because that command drops their nodes without asking. The Git
hooks from `graphify hook install` and a manual `graphify update .` bypass this check: run the audit
before you add or extend `.graphifyignore`. Once the index is clean, a sync drops deleted files on its own.

**Fresh repository?** Run `node scripts/harness/graphify-sync.ts --init` to create the CLI-free index.

[`.graphifyignore`](../../.graphifyignore) uses `.gitignore` syntax and is read by both the CLI and
`graphify-sync.ts`. By default it excludes:

- dependencies and lockfiles: `node_modules/`, `package-lock.json`, `pnpm-lock.yaml`;
- run output, auth state and the graph itself: `test-results/`, `playwright-report/`,
  `allure-results/`, `test-runs/`, `.auth/`, `graphify-out/`, `.graphify/`;
- generated copies of `.agents/skills/`: `.claude/skills/`, `.claude/agents/pom-reviewer.md`,
  `.github/prompts/`;
- images, videos and `*.zip` archives.

`.graphify/manifest.json` holds `{ "version": 2, "entries": [...] }` with one flat entry per line, so
searching it for a path or export returns whole entries:

| Entry                                                                                     | Fields                                                |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `page`, `locators`, `actions`, `fixture`, `helper`, `schema`, `data`, `endpoint`, `setup` | `path`, `type`, `domain`, `exports`, `uses`, `usedBy` |
| `spec`                                                                                    | `path`, `type`, `domain`, `tags`, `uses`              |
| `lesson` (from `docs/ai/troubleshoot.md` or `troubleshootPath`)                           | `id`, `type`, `rule`, `appliesTo`                     |

- **Reuse lookup:** search by `domain` or `exports`, then open only the matching files. Locator keys,
  endpoint paths and spec bodies are not stored.
- **Impact analysis:** `usedBy` lists the direct dependants of a file; follow it for indirect ones. Specs
  link to the page objects they receive through fixtures, not only to what they import.
- `appliesTo` holds the files a lesson names in backticks, or `*` when it names none.

Starter prompts (paste into your assistant):

1. **Plan** (`discover-test-scenarios`):

   > Using `discover-test-scenarios` and the `boundary-and-risk-analysis`, `state-transitions`, `test-pyramid-layers` and `accessibility-checks` skills, write a test plan
   > in `docs/test-plans/<feature>.md` for this requirement: `<paste requirement>`. Quote every oracle,
   > mark unknowns, and follow the reference plan `docs/test-plans/example-order-checkout.md`.

2. **Implement** (`autonomous-task`):

   > Use `autonomous-task` to implement `docs/test-plans/<feature>.md`: page objects, fixtures and
   > specs, verified with `verify:agent` and reviewed with `pom-reviewer`.

3. **Diagnose** (`debug-test`):

   > Use `debug-test` on `<spec path>`. Run it with `--reporter=json`, summarise it with
   > `node scripts/harness/failure-extractor.ts`, and fix the cause without loosening any assertion.

How the guardrails work (Claude Code hooks in `.claude/settings.json`; the same rules also run in
`npm run guidelines:check`, the pre-commit hook and CI for every assistant):

- **Guard files are protected.** A `PreToolUse` hook blocks edits to the guard files (hooks,
  `.claude/settings.json`, guideline rules, `.husky/`).
- **POM rules are enforced as you write.** A `PreToolUse` hook rejects edits that break mechanical
  rules, such as raw locators in specs or XPath selectors.
- **Graph first.** Web search, web fetch and browser navigation are blocked until the session has
  read or searched `graphify-out/` (or `.graphify/`), or run `graphify query`, `path` or `explain`.
  On a fresh clone with neither directory nothing is blocked: the hook prints a hint to run
  `uv tool install graphifyy && graphify extract .` and to search `src/` with `Glob`/`Grep` meanwhile.
  `.graphify/manifest.json` stays as the CLI-free fallback index.

## AI assistant skills

Skills are step-by-step workflows that AI coding assistants can run on request. Each one is written
once in `.agents/skills/<name>/SKILL.md` and shared by every supported assistant.

| Skill                        | What it does                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `ingest-functional-docs`     | Converts local specifications to Markdown and flags possible personal data            |
| `design-review`              | Interviews the team about a design and records decisions                              |
| `grilling`                   | Tests assumptions in a plan or idea through questions                                 |
| `investigate`                | Diagnoses hard bugs and performance regressions                                       |
| `research`                   | Checks primary sources and records the findings                                       |
| `create-page-object`         | Builds a page object and its first spec from the live application                     |
| `pom-reviewer`               | Reviews page objects and specs against the Page Object Model rules                    |
| `refactor-spec`              | Moves raw locators and interactions from a spec into page objects                     |
| `review-branch`              | Reviews a local branch's diff, runs the checks, and reports findings                  |
| `investigate-pr`             | Gathers a GitHub PR's diff, reviews and CI status before a review                     |
| `pr-description-writer`      | Drafts a PR description and flags unrelated changes in the diff                       |
| `debug-test`                 | Triages a failing or flaky test and fixes the cause                                   |
| `log-test-error`             | Diagnoses a test failure and records it in `docs/troubleshooting.md`                  |
| `safe-rename`                | Changes a shared value after finding every place that uses it                         |
| `discover-test-scenarios`    | Drafts a test plan from a feature, ticket or functional documents                     |
| `review-scenarios`           | Reviews test-plan documents for completeness and automation readiness                 |
| `autonomous-task`            | Runs a feature, test or bugfix end to end through the harness below                   |
| `boundary-and-risk-analysis` | Picks the test technique and depth for a function, by risk                            |
| `state-transitions`          | Derives tests from a state or workflow model                                          |
| `test-pyramid-layers`        | Places each test on a layer and tags it                                               |
| `automation-roi`             | Recommends what to automate and whether it pays off; waits for human sign-off         |
| `accessibility-checks`       | Checks a screen or story for accessibility barriers                                   |
| `acceptance-criteria`        | Writes acceptance criteria and tests for a story, and states the verdict              |
| `security-tests`             | Plans security tests and reports findings, without exploits                           |
| `bootstrap-repo`             | One-time: configures the boilerplate for a project, then removes what it does not use |
| `setup-a11y`                 | Opt-in: wires axe-core with a pinned, shared WCAG rule set                            |
| `setup-zap-passive`          | Opt-in: pins OWASP ZAP and adds a passive-alert gate                                  |
| `add-layer`                  | Adds a testing layer the bootstrap pruned, without overwriting existing files         |
| `update-boilerplate`         | Takes a newer boilerplate release in a bootstrapped project                           |

After adding or editing a skill, run `npm run ai:skills:sync`. It generates the entry points for
each assistant: `.claude/skills/` and `.claude/agents/` for Claude Code, `.github/prompts/` for
Copilot, and the skill list in `AGENTS.md` for Codex. Only the assistants enabled in
`config/project-profile.json` are generated. Never edit those generated files by hand.

For Claude Code, `.claude/agents/` also holds four hand-written QA subagents (`doc-ingester`,
`scenario-discoverer`, `scenario-reviewer`, `test-writer`); see the routing table in
[`CLAUDE.md`](../../CLAUDE.md). `bootstrap-repo` lets you change their models and nicknames.

For Claude Code, `.claude/settings.json` also configures hooks: one blocks edits that break
mechanically checkable guidelines (such as XPath selectors), the other lints and formats each
TypeScript file after it is written. It also stops the assistant from reading or editing `.env`.

## Autonomous harness and verification pipeline

`autonomous-task` is the entry point for any feature, test or bugfix. It runs five phases in order:
Graphify lookup, reuse and implement, verify and self-heal, `pom-reviewer` review, Graphify
write-back.

| Piece                                      | What it does                                                                                                                                                                                                                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify:agent`                     | Fail-fast gates: guidelines, types, lint, format, unit tests, then only the changed specs                                                                                                                                                                                                |
| `scripts/harness/failure-extractor.ts`     | Turns a Playwright JSON report into one short summary per failed test (title, category, `file:line`, expected vs received). Feed it to the next fix attempt, not the raw report                                                                                                          |
| `scripts/harness/graphify-sync.ts`         | Lists the entries a task changed, rebuilds the slim `.graphify/manifest.json` (skipped when `.graphify/` is missing), prints a before/after summary, and runs `graphify update .` when `graphify-out/` and the CLI exist. Existing indexes are [audited first](#keeping-the-index-small) |
| PreToolUse guard (`.claude/settings.json`) | Claude Code blocks web search, web fetch and Playwright MCP navigation until the session has read or searched `.graphify/` (`.claude/scripts/enforce-graphify-first.mjs`)                                                                                                                |
| PreToolUse guard (`.claude/settings.json`) | Claude Code blocks `Write` over an existing `docs/test-plans/<feature>.<layer>.md` and tells the agent to read it and use `Edit` (`.claude/scripts/prevent-layer-rewrite.mjs`)                                                                                                           |

```sh
PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/report.json \
  npx playwright test <spec> --grep-invert @destructive --reporter=json
node scripts/harness/failure-extractor.ts test-results/report.json
node scripts/harness/graphify-sync.ts --markdown
```

The self-heal loop allows at most 5 attempts; after that the agent stops and reports instead of
loosening a test. `.graphify/` is a local directory read with ordinary file tools; it is not
committed here, and the agent falls back to `grep` and `glob` when it is missing.

### From test plan to implementation

The QA practice skills shape a plan in `docs/test-plans/`; `review-scenarios` gates it; only a
READY plan that a person approved reaches `autonomous-task`. Whether a set is worth automating is a
separate recommendation in `docs/automation-decisions/`, also approved by a person.

```mermaid
flowchart LR
  Z[PDF, Word, Excel] -- markitdown --> A[Story or test basis]
  A --> Q[discover-test-scenarios<br/>entry flows and plan]
  Q --> F
  A --> K[acceptance-criteria<br/>criteria AC-n]
  K --> B[boundary-and-risk-analysis<br/>technique and depth]
  B --> C[state-transitions<br/>states and transitions]
  B --> D[accessibility-checks<br/>barrier checks]
  B --> S[security-tests<br/>security conditions]
  C --> E[test-pyramid-layers<br/>layer and tag]
  D --> E
  S --> E
  E --> R[automation-roi<br/>what pays off]
  R --> M[docs/automation-decisions/*.md]
  M --> N{human sign-off}
  E --> F[docs/test-plans/*.md]
  F --> G{review-scenarios}
  G -- NEEDS ATTENTION / BLOCKED --> F
  G -- READY --> P{human sign-off}
  P -- Approved-By: human --> H[autonomous-task]
  N -- Approved-By: human --> H
  H --> I[verify:agent + pom-reviewer + graphify-sync]
  I --> J[runs:compare<br/>against a baseline]
```

| Skill / command              | Input                     | Output                                                                      |
| ---------------------------- | ------------------------- | --------------------------------------------------------------------------- |
| `markitdown <file>`          | PDF, Word, Excel file     | Markdown in `FUNCTIONAL_DOCS_DIR`                                           |
| `discover-test-scenarios`    | Feature, ticket, docs     | `docs/test-plans/<feature>.md` with reusable entry flow, already reviewed   |
| `acceptance-criteria`        | Story or requirement      | Testable criteria `AC-n`, their tests, and the acceptance verdict           |
| `boundary-and-risk-analysis` | Requirement, rule, field  | Risk, technique, boundary cases (on / just inside / just outside), oracles  |
| `state-transitions`          | Lifecycle or workflow     | State model, allowed and forbidden transitions, guard boundaries            |
| `accessibility-checks`       | Screen, control or story  | Barrier checks per surface                                                  |
| `security-tests`             | Feature with assets       | Security conditions traced to a requirement or threat, refusals expected    |
| `test-pyramid-layers`        | Conditions from the above | Layer (`unit-tests/`, `src/models/`, `src/tests/ui/`) and tag               |
| `automation-roi`             | Candidate sets of tests   | `docs/automation-decisions/<topic>.md`, Proposed until a person approves    |
| `review-scenarios`           | A plan file               | READY / NEEDS ATTENTION / BLOCKED / NEEDS REVISION, `Evidence still needed` |
| `autonomous-task`            | A READY plan or a request | Implemented, verified and indexed change                                    |
| `npm run runs:compare`       | Baseline and last run     | Regressions, new failures, flaky, missing and slower tests                  |

Every practice skill quotes oracles verbatim from the test basis and marks missing inputs
`unknown`. See [docs/test-plans/example-order-checkout.md](../../docs/test-plans/example-order-checkout.md)
for the reference output: the plan format of `discover-test-scenarios` (Step C), filled in. It is
protected: `setup:cleanup` never removes it and `boilerplate:update` restores it.
