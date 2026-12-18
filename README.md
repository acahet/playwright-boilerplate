# Playwright boilerplate

🇮🇹 [Leggi in italiano](README.it.md)

A ready-to-use starting point for end-to-end testing with [Playwright](https://playwright.dev) and
TypeScript. It gives you a clean project structure and proven conventions, so you can write tests
for your own application from day one instead of building the scaffolding first.

It runs out of the box: a tiny local demo app is included, so `npm test` passes without any
external account, database or server.

## New Here? Start Here (Step-by-Step)

Two paths, each a copy-paste walkthrough with exact commands, AI prompts and expected results:

- **Path A: Brand-New Project** — clone, install, bootstrap with your AI assistant, verify (5 steps).
- **Path B: Existing Playwright Repo or Monolith** — branch, copy the harness files without touching
  your tests, adapt, verify (6 steps).

👉 [Step-by-step guide (English)](docs/setup/SETUP.en.md) · [Guida passo-passo (Italiano)](docs/setup/SETUP.it.md)

🤖 **How the AI harness works and which skill to start from:** [Harness guide (English)](docs/ai/HARNESS_GUIDE.md) · [Guida all'harness (Italiano)](docs/ai/HARNESS_GUIDE.it.md)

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
   `npm run runs:compare` after it. See [Compare two runs](#compare-two-runs).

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
  ([guide](docs/setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)).

## Quick Start & Graphify Setup (No MCP)

Opening this repository in Claude Code, GitHub Copilot or Codex loads [AGENTS.md](AGENTS.md), the
Constitution in [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md) and every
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

Starter prompts (paste into your assistant):

1. **Plan** (`review-scenarios`):

   > Using `review-scenarios` and the `boundary-and-risk-analysis`, `state-transitions`, `test-pyramid-layers` and `accessibility-checks` skills, write a test plan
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

## Features

- **Three-file page objects**: locators, actions and the page class are kept apart, so specs read
  like plain steps.
- **Composed fixtures**: page objects and helpers are injected into tests through `mergeTests()`,
  with no setup code inside specs.
- **Log in once per browser**: a setup project signs in, saves the session, and every test reuses it.
- **Typed configuration**: environment variables are validated with [Zod](https://zod.dev) at
  startup, so a missing or malformed value fails fast with a clear message.
- **Cross-browser**: Chromium, Firefox and WebKit by default.
- **Quality tooling**: ESLint, Prettier, strict TypeScript, and a Husky pre-commit hook with
  lint-staged. The hook runs `npm run format` on staged files. CI runs it across the repository
  and fails with a diff if formatting changes tracked files, including on Copilot pull requests.
- **CI ready**: a GitHub Actions workflow for checks and browser tests.
- **AI-assistant friendly**: shared guidelines in [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md)
  and reusable [skills](#ai-assistant-skills) for Claude Code, GitHub Copilot and Codex.

## Requirements

- Node.js 22.18+ on the 22.x line, or Node.js 24+ (native TypeScript, no build step)
- npm

## Quick start

```sh
npm ci
npx playwright install --with-deps
npm test
```

Playwright starts the demo app on `http://127.0.0.1:4173`, signs in once per browser, and runs the
example specs (session reuse, sign-out and form validation) in all three browsers.

> The demo login only stores a display name in `localStorage`. It is a placeholder, not a secure
> authentication system.

## Scripts

| Command                                          | What it does                                                                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm test`                                       | Run all tests in all browsers, except `@destructive`                                                                                       |
| `npm run test:ci`                                | Like `npm test` plus `--forbid-only` (what CI runs)                                                                                        |
| `npm run test:changed` / `test:changed:main`     | Run only specs changed since `HEAD` / `main`                                                                                               |
| `npm run test:debug`                             | Run with the Playwright inspector (`--debug`)                                                                                              |
| `npm run test:smoke` / `test:regression`         | Run only the `@smoke` or `@regression` suite                                                                                               |
| `npm run test:destructive`                       | Run only the `@destructive` tests                                                                                                          |
| `npm run test:chromium` / `:firefox` / `:webkit` | Run tests in one browser                                                                                                                   |
| `npm run test:headed`                            | Run tests with a visible browser                                                                                                           |
| `npm run test:ui`                                | Open Playwright UI mode                                                                                                                    |
| `npm run test:list`                              | List tests without running them                                                                                                            |
| `npm run test:unit`                              | Run the `node:test` unit tests                                                                                                             |
| `npm run report`                                 | Open the last HTML report                                                                                                                  |
| `npm run runs:baseline` / `runs:compare`         | Keep the last run as the baseline, or compare the last run with it ([details](#compare-two-runs))                                          |
| `npm run guidelines:check`                       | Check the mechanical repository guidelines                                                                                                 |
| `npm run verify:agent`                           | Fail-fast gates: guidelines, types, lint, format, unit, changed specs                                                                      |
| `npm run ai:skills:sync` / `ai:skills:check`     | Generate, or verify, the AI skill entries for the enabled assistants                                                                       |
| `npm run setup:cleanup`                          | Prune unused assistants, browsers and capabilities ([details](#bootstrap-a-project-keep-only-what-you-use))                                |
| `npm run boilerplate:update`                     | In a bootstrapped project: take a newer boilerplate release ([guide](docs/setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)) |
| `npm run browser:check`                          | Check that the browsers `playwright.config.ts` uses are installed                                                                          |
| `npm run type:check`                             | Type-check with `tsc`                                                                                                                      |
| `npm run lint` / `lint:fix`                      | Lint with ESLint, optionally applying fixes                                                                                                |
| `npm run format` / `format:check`                | Format, or check formatting, with Prettier                                                                                                 |

### Compare two runs

Every local run also writes Playwright's JSON report to `test-runs/last-run.json` (ignored by git).
Keep a run you trust, for example the last green run on `main`, with `npm run runs:baseline`.
After a change, `npm run runs:compare` lists what changed, per test and browser project:
regressions and new failures first, then tests still failing, newly flaky, newly skipped or
missing, slower (at least 2x and 1 s slower), fixed and added. It exits with code 1 when a test
that passed now fails or a new test fails.

```bash
npm run runs:compare -- old.json new.json --slow-factor=1.5 --slow-min-ms=500 --no-fail
```

A missing test is lost coverage: confirm it was removed on purpose. When the two runs cover
different browser projects, the report says so first. CI passes its own `--reporter` list, so add
`json` there to compare CI runs.

## Test tags

Every UI test carries exactly one suite tag in the Playwright options: `{ tag: '@smoke' }` for the
quick critical checks or `{ tag: '@regression' }` for the rest. A test that changes shared data
also gets `'@destructive'` (`{ tag: ['@regression', '@destructive'] }`).

- `npm test` and the per-browser scripts skip `@destructive` tests.
- `npm run test:smoke`, `test:regression` and `test:destructive` run one tag. They go through
  `scripts/run-suite.mjs`, which applies the tag to the spec projects only: a plain `--grep` would also
  filter out the auth setup tests that every spec project depends on, and no session would be saved.
- The `spec-missing-suite-tag` guideline rule fails a UI test without exactly one suite tag.

## Project structure

```text
.
├── config/
│   └── project-profile.json   # Enabled AI assistants (and the choices made by setup:cleanup)
├── lib/
│   ├── api/            # HTTP status constants and failure classifications
│   ├── auth/           # Storage-state paths and setup helpers
│   ├── fixtures/       # Fixtures composed with mergeTests() (page objects)
│   └── reporting/      # Failure-reason types and labels for reports
├── src/
│   ├── config/
│   │   ├── environments/   # Parsed runtime configuration
│   │   └── schemas/        # Zod schemas for environment and users
│   ├── data/               # Test data: <domain>.data.ts (inputs and expected values)
│   ├── pages/<domain>/     # Page objects: <Name>Locators, <Name>Actions, <Name>Page
│   ├── shared/types/       # Shared TypeScript types
│   └── tests/
│       ├── setup/          # Per-browser authentication setup
│       └── ui/<domain>/    # UI specs
├── scripts/
│   ├── demo-server.mjs             # Local demo app used by the examples
│   └── run-suite.mjs               # Runs one tag suite without filtering the auth setup
├── docs/
│   └── ai/                         # Shared repository guidelines
├── unit-tests/             # node:test unit tests for the guideline rules
└── playwright.config.ts
```

Import paths use aliases: `@lib/*`, `@fixtures/*`, `@pages/*`, `@config/*`, `@shared/*` and `@data/*`.

## How a test looks

```ts
import { test, expect } from '@fixtures/base';

test('signs out of the example app', { tag: '@regression' }, async ({ examplePage }) => {
  await examplePage.do.open();
  await examplePage.do.signOut();
  await expect(examplePage.on.displayName).toBeVisible();
});
```

`examplePage.on` holds the locators and `examplePage.do` holds the actions. Both come from the
page object in `src/pages/example/`.

## Adapting it to your application

1. Copy `.env.example` to `.env`, then set `ENV=test` and `BASE_URL` to your application's URL.
   With `ENV=test`, the demo server is not started.
2. Replace the example page object in `src/pages/example/` with your own, keeping the
   Locators / Actions / Page split.
3. Update `src/tests/setup/auth.ui.setup.ts` with your real login flow. Assert that login succeeded
   before saving the state, and avoid fixed sleeps.
4. Register your page objects in `lib/fixtures/page-fixture.ts`.
5. Replace the example specs under `src/tests/ui/`.
6. Add users and settings through the Zod schemas in `src/config/schemas/`. Read credentials from
   environment variables or CI secrets and never commit them.

### Notes on authentication state

- The session is saved for each environment and browser under `.auth/<env>/<browser>.json`. It is
  regenerated on every run and ignored by Git.
- Playwright saves cookies and `localStorage`. If your application uses `sessionStorage`, you need
  to save and restore it yourself.
- Tests that change server-side account state should use a separate account per worker.

## Bootstrap a project (keep only what you use)

The template carries everything: three AI assistants, three desktop browsers, UI page objects, and
opt-in accessibility and ZAP security checks. Adopting it for one project means pruning it down.
The `bootstrap-repo` skill does that interactively, and `npm run setup:cleanup` applies the
result.

### Topologies

1. **Fresh standalone boilerplate**: you cloned this repository to start a new test project. Every
   step runs in place.
2. **Existing Playwright repo**: you already have a `playwright.config.*` and specs. The skill adapts
   to your paths and fixture file and does not rewrite your tests; move code to page objects later
   with `refactor-spec`.
3. **Monolith / frontend monorepo**: the AI configuration (`AGENTS.md`, `CLAUDE.md`, `.claude/`,
   `.github/`, `.agents/skills/`) stays at the root, Playwright lives in `e2e/` with its own scripts
   and config, and `webServer` starts the application.

### The `bootstrap-repo` prompt

Ask your assistant to run `bootstrap-repo` (`/bootstrap-repo` in Claude Code and Copilot,
`$bootstrap-repo` in Codex). It detects the topology, then asks, one question at a time:

1. **AI assistants**: `claude`, `copilot`, `codex`, or a subset such as `claude,copilot`.
2. **Browsers and mobile emulation**: `chromium` only, `chromium,firefox`, all desktop browsers, or
   desktop plus mobile (`Pixel 7` runs on Chromium, `iPhone 15` on WebKit).
3. **Capabilities**: UI page objects or API-only; accessibility (`setup-a11y` asks for your WCAG
   target and pins `@axe-core/playwright`); passive ZAP scanning (`setup-zap-passive` pins the ZAP
   version and image, and offers a local run and a GitHub workflow); the optional `graphify-out/`
   knowledge graph.

It then runs `setup:cleanup`, which also deletes the one-time skills `bootstrap-repo`, `setup-a11y`
and `setup-zap-passive`, runs `npm run ai:skills:sync`, and finishes with `npm run verify:agent`.

### `npm run setup:cleanup`

```sh
npm run setup:cleanup -- --agents=claude,copilot --layers=ui,api,contract,mobile --browsers=chromium,pixel-7
```

| Flag                | Effect                                                                                                                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--agents=<list>`   | Keep `claude`, `copilot`, `codex`, or a comma-separated subset. Deletes the rest (`.claude/` and `CLAUDE.md`; `.github/prompts/` and `.github/copilot-instructions.md`; `AGENTS.md` when only `claude` is kept).                                                                                       |
| `--browsers=<list>` | Keep `chromium`, `firefox`, `webkit`, `all-desktop`, `pixel-7`, `iphone-15`. Prunes `playwright.config.ts`, the CI browser matrix and the `test:<browser>` scripts.                                                                                                                                    |
| `--layers=<list>`   | Testing layers to keep: `ui`, `api`, `contract`, `a11y` (needs `ui`), `mobile` (needs `ui`), `zap-passive`, `zap-active`. Prunes the rest; without `ui` one `api` project remains and `--browsers` is rejected. Presets: `ui,api,contract,a11y` · `api,contract` · `ui,api,contract,a11y,zap-passive`. |
| `--api-only`        | Legacy alias for `--layers=api,contract`.                                                                                                                                                                                                                                                              |
| `--no-a11y`         | Removes the axe-core wiring, the a11y config and specs, and the `accessibility-checks` skill.                                                                                                                                                                                                          |
| `--no-zap`          | Removes `config/zap/`, `scripts/security/`, the ZAP workflow and the `ZAP_PROXY_URL` routing.                                                                                                                                                                                                          |
| `--no-graphify`     | Removes `graphify-out/`.                                                                                                                                                                                                                                                                               |
| `--dry-run`         | Lists every change without making it.                                                                                                                                                                                                                                                                  |

The selection is stored in [`config/project-profile.json`](config/project-profile.json)
(`aiAgents: "all"` by default). `npm run ai:skills:sync` and `ai:skills:check` read it, so they
only generate and verify the assistants you kept; `--agents=...` overrides it for one run.
`npm run browser:check` derives the required browsers from the `projects` in `playwright.config.ts`
and fails with the exact `npx playwright install <engines>` command when one is missing, so every
machine runs the same binaries. Add `--strict` to also fail on installed but unused engines.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes to `main`, on pull requests
and on demand. It type-checks, lints, checks the repository guidelines, runs the unit tests, checks formatting, checks that the AI skill entry points are
in sync, checks that the Playwright image tag matches the pinned `@playwright/test` version, runs all browser tests, and uploads the HTML report as an artifact. It needs no secrets or
external services.

## Versioning and releases

Versions follow [Semantic Versioning](https://semver.org) and are driven by
[Conventional Commits](https://www.conventionalcommits.org) on `main`, using
[release-please](.github/workflows/release.yml). Nothing is ever published to npm
(`"private": true`); a release is just a Git tag, a GitHub release and a changelog entry.

- `feat:` bumps the minor version, `fix:` the patch, and `feat!:` / `BREAKING CHANGE:` the major.
  `docs:` and `chore:` are listed in the changelog without forcing a release on their own.
- Run **Actions → Release → Run workflow** on `main` to open or update a **Release PR**.
  Until the first release, `bootstrap-sha` marks the commit that established the 1.0.0 baseline.
  Earlier breaking changes are excluded. The PR bumps `package.json` and updates
  [`CHANGELOG.md`](CHANGELOG.md) (Features, Bug Fixes, Documentation, Maintenance) and
  `boilerplateVersion` in [`config/project-profile.json`](config/project-profile.json).
- Prettier leaves the generated root changelog unchanged. Merging the Release PR updates
  `.release-please-manifest.json` on `main`, triggering **Release** to create the tag and GitHub
  release automatically. Only manual runs can open or update a Release PR. Repositories bootstrapped
  from this template can read `boilerplateVersion` to know which release they started from, and run
  `npm run boilerplate:update` to take a newer one ([Playbook D](docs/setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)).

> **Optional `RELEASE_PLEASE_TOKEN` secret.** Pull requests opened with the default `GITHUB_TOKEN`
> do not trigger other workflows, so CI checks would not run on the Release PR. Add a fine-grained
> personal access token as the `RELEASE_PLEASE_TOKEN` repository secret (`Contents: Read & write`,
> `Pull requests: Read & write`) to fix that. Without it, the workflow falls back to
> `GITHUB_TOKEN` and still works, but the Release PR gets no automatic checks.

The release workflow authenticates with the `RELEASE_PLEASE_TOKEN` secret (a 90-day PAT) so CI runs on
Release PRs. [`token-rotation-reminder.yml`](.github/workflows/token-rotation-reminder.yml) opens a
`token-rotation` issue 14 days before it expires; rotate the secret and close the issue.

## Optional capabilities

`main` is the single source of truth. Accessibility (axe-core) and passive ZAP scanning are opt-in
through the `setup-a11y` and `setup-zap-passive` skills, selected during the one-time
[`bootstrap-repo`](.agents/skills/bootstrap-repo/SKILL.md) run (and pruned by `npm run setup:cleanup`).

## AI assistant skills

Skills are step-by-step workflows that AI coding assistants can run on request. Each one is written
once in `.agents/skills/<name>/SKILL.md` and shared by every supported assistant.

| Skill                        | What it does                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------- |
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
[`CLAUDE.md`](CLAUDE.md). `bootstrap-repo` lets you change their models and nicknames.

For Claude Code, `.claude/settings.json` also adds two hooks: one blocks edits that break
mechanically checkable guidelines (such as XPath selectors), the other lints and formats each
TypeScript file after it is written. It also stops the assistant from reading or editing `.env`.

## Autonomous harness and verification pipeline

`autonomous-task` is the entry point for any feature, test or bugfix. It runs five phases in order:
Graphify lookup, reuse and implement, verify and self-heal, `pom-reviewer` review, Graphify
write-back.

| Piece                                      | What it does                                                                                                                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify:agent`                     | Fail-fast gates: guidelines, types, lint, format, unit tests, then only the changed specs                                                                                                                                                         |
| `scripts/harness/failure-extractor.ts`     | Turns a Playwright JSON report into one short summary per failed test (title, category, `file:line`, expected vs received). Feed it to the next fix attempt, not the raw report                                                                   |
| `scripts/harness/graphify-sync.ts`         | Lists the page objects, schemas, endpoints, data and troubleshooting notes a task changed, merges them into `.graphify/manifest.json` (skipped when `.graphify/` is missing), and runs `graphify update .` when `graphify-out/` and the CLI exist |
| PreToolUse guard (`.claude/settings.json`) | Claude Code blocks web search, web fetch and Playwright MCP navigation until the session has read or searched `.graphify/` (`.claude/scripts/enforce-graphify-first.mjs`)                                                                         |
| PreToolUse guard (`.claude/settings.json`) | Claude Code blocks `Write` over an existing `docs/test-plans/<feature>.<layer>.md` and tells the agent to read it and use `Edit` (`.claude/scripts/prevent-layer-rewrite.mjs`)                                                                    |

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
`unknown`. See [docs/test-plans/example-order-checkout.md](docs/test-plans/example-order-checkout.md)
for the reference output: the plan format of `discover-test-scenarios` (Step C), filled in. It is
protected: `setup:cleanup` never removes it and `boilerplate:update` restores it.

## Licence

MIT, see [LICENSE](LICENSE).

## Conventions

Coding conventions for page objects, fixtures, authentication, and API coverage are
in [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md). They are written for both
people and AI coding assistants.

Before opening a pull request, run:

```sh
npm run type:check && npm run lint && npm run format:check && npm test
```
