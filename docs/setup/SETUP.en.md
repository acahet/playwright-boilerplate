# Setup walkthrough (English)

🇮🇹 [Italiano](SETUP.it.md) · [Back to the README](../../README.md)

Pick **one** playbook (C comes later, once A or B is done) and follow it top to bottom. Every command is meant to be pasted as is.

|                     | Playbook A                     | Playbook B                                                      |
| ------------------- | ------------------------------ | --------------------------------------------------------------- |
| You are…            | starting a new test repository | adding the harness to an existing Playwright repo or a monolith |
| Time                | ~10 minutes                    | ~20 minutes                                                     |
| Your existing tests | none                           | stay untouched                                                  |

Prerequisites: Node.js 22.x (22.18+) or 24+, npm, git, and one AI assistant (GitHub Copilot, Claude Code or Codex).
Optional: [`uv`](https://docs.astral.sh/uv/) for the local tools in A3.

---

## Playbook A — Brand-new test repository (5 steps)

### A1. Clone and enter the folder

```sh
git clone https://github.com/acahet/playwright-boilerplate.git my-qa-repo && cd my-qa-repo && rm -rf .git && git init
```

You now have the boilerplate with a fresh, empty git history.

### A2. Install dependencies and create `.env`

```sh
npm ci && cp .env.example .env
```

Expected: `npm ci` ends without errors. The default `.env` runs the bundled demo app, so you need
no edits yet.

### A3. Optional local tools

```sh
uv tool install graphifyy && uv tool install "markitdown[all]"
```

`graphify` builds the knowledge graph agents query (`graphify extract .`); `markitdown` converts
Word/PDF specifications to Markdown. Skip this step if you do not have `uv`: everything still works
(agents fall back to the CLI-free `.graphify/manifest.json` index and to `Glob`/`Grep`).

### A4. Run the bootstrap with your AI assistant

Open the `my-qa-repo` folder in Copilot, Claude Code or Codex and paste:

```text
Run the bootstrap-repo skill (/bootstrap-repo in Claude Code and Copilot, $bootstrap-repo in Codex).
This is a fresh standalone boilerplate. Ask me one question at a time, in this order:
1. which AI assistants to keep (claude, copilot, codex, or a subset);
2. which browsers and mobile emulation to keep (chromium, firefox, webkit, all-desktop, pixel-7, iphone-15);
3. which Testing Layers to keep (show me the full checklist first):
   - ui — Browser UI end-to-end tests (src/pages/, POMs, pom-reviewer)
   - api — Direct HTTP/REST API functional tests (APIRequestContext, src/models/)
   - contract — Consumer contract & mock-drift checks (Zod .passthrough() + fulfillWithContract)
   - a11y — WCAG 2.1 AA accessibility checks (axe-core; requires ui) — if kept, run setup-a11y
   - mobile — Mobile viewport emulation (Pixel 7, iPhone 15; requires ui)
   - zap-passive — CI-safe OWASP ZAP passive scan — if kept, run setup-zap-passive
   - zap-active — Staging-only ZAP active scan + multi-role IDOR checks;
4. whether to keep the graphify-out/ knowledge graph.
Show me the exact `npm run setup:cleanup -- ...` command with --dry-run and wait for my approval.
Then run it for real, run `npm run ai:skills:sync`, `npm run format` and `npm run verify:agent`,
and summarise what was kept and removed.
```

Concrete `--layers` presets the assistant will build the command from:

```sh
npm run setup:cleanup -- --layers=ui,api,contract,a11y                # full-stack web app
npm run setup:cleanup -- --layers=api,contract                        # API only, no browser (old --api-only)
npm run setup:cleanup -- --layers=ui,api,contract,a11y,zap-passive    # plus CI passive security scan
```

`--api-only` still works as an alias for `--layers=api,contract`. `a11y` and `mobile` require `ui`.

When it finishes, the unused assistants, browsers, capabilities and the one-time skills
(`bootstrap-repo`, `setup-a11y`, `setup-zap-passive`) are deleted, and your choices are stored in
`config/project-profile.json`. Run `npx playwright install <engines>` if the assistant tells you a
browser is missing.

### A5. Verify

```sh
npm run verify:agent && npx playwright test
```

Expected: every gate (browser check, guidelines, type check, lint, format, unit tests, changed
tests) passes with exit code 0, and Playwright reports all tests passed. Then commit:

```sh
git add -A && git commit -m "chore: bootstrap from playwright-boilerplate"
```

---

## Playbook B — Existing Playwright repository or monolith (6 steps)

### B1. Safety first

From the root of **your** repository, with a clean working tree:

```sh
git status --short && git checkout -b chore/add-ai-qa-harness
```

`git status --short` must print nothing. Everything below can now be undone with
`git checkout - && git branch -D chore/add-ai-qa-harness`.

### B2. Copy the harness files

Clone the boilerplate next to your repository, then copy **only** these paths. In a monolith,
`cd e2e` first for `scripts/`, `config/` and the package files; the AI configuration stays at the
repository root (see the [topology table](#topologies)).

```sh
BP=../playwright-boilerplate
git clone https://github.com/acahet/playwright-boilerplate.git "$BP"
mkdir -p docs scripts
cp -r "$BP/.agents" "$BP/.claude" .
cp -r "$BP/docs/ai" docs/
cp -r "$BP/scripts/harness" scripts/
cp "$BP/scripts/sync-ai-skills.ts" "$BP/scripts/check-ai-skills.ts" "$BP/scripts/check-browser-install.ts" scripts/
cp "$BP/scripts/ai-agents.ts" "$BP/scripts/json.ts" "$BP/scripts/check-guidelines.mjs" "$BP/scripts/guideline-rules.mjs" scripts/
cp -r "$BP/config" . && cp "$BP/AGENTS.md" "$BP/CLAUDE.md" .
```

> ⚠️ **Do NOT overwrite** your `src/`, `tests/`, `package.json`, `playwright.config.*` or `.env`.
> The commands above never touch them. Do not copy those files from the boilerplate.

The `npm run` scripts (`ai:skills:sync`, `ai:skills:check`, `setup:cleanup`, `layer:add`, `browser:check`,
`guidelines:check`, `verify:agent`) live in the boilerplate's `package.json`: add the ones you want
to **your** `package.json` by hand, pointing at the files you copied.

The scripts use native TypeScript. In the package that owns `scripts/`, merge `"#scripts/*": "./scripts/*"` into the `imports` field of `package.json`. If that package uses CommonJS, give `scripts/` its own ESM package scope with `{"type":"module","imports":{"#scripts/*":"./*"}}` in `scripts/package.json`.

### B3. Link external specifications and the frontend (optional)

Add these to your `.env` (relative paths resolve from the Playwright repository root):

```sh
FUNCTIONAL_DOCS_DIR=../functional-docs
DOMAIN_REPOS=frontend=../my-frontend
```

`FUNCTIONAL_DOCS_DIR` points to specifications or acceptance criteria; `DOMAIN_REPOS` takes
comma-separated `<domain>=<relative/path>` pairs for the application source. The
`discover-test-scenarios` skill reads both. Convert Word/PDF files first with
`markitdown spec.docx > spec.md` (installed in A3).

> This repository has no `docs:ingest` script and no `FRONTEND_REPO_DIR` variable; use the two
> variables above.

### B4. Paste the adaptation and pruning prompt

```text
Run the bootstrap-repo skill (/bootstrap-repo in Claude Code and Copilot, $bootstrap-repo in Codex).
This is an EXISTING Playwright repository (or a monolith: put Playwright under e2e/ and keep the AI
configuration at the root). Do not rewrite my existing tests, src/, package.json scripts or
playwright.config.* beyond what the skill requires. Map the skill to my real paths (testDir, the file
that calls mergeTests/test.extend). Ask me one question at a time about assistants, browsers/mobile,
the Testing Layers checklist (ui, api, contract, a11y, mobile, zap-passive, zap-active), run setup-a11y / setup-zap-passive for
what I accept, show me `npm run setup:cleanup -- ... --dry-run` and wait for approval, then run it so
the unused files and the one-time setup skills are deleted. Finish with `npm run ai:skills:sync`.
```

### B5. Verify zero regressions

```sh
npm run verify:agent && npx playwright test
```

Replace `npx playwright test` with your usual test command if it differs. Expected: the gates pass
and the **same tests pass as before** on `main`. If any existing test fails, `git stash` or reset
the branch and compare before changing anything.

### B6. Commit and review

```sh
git add -A && git commit -m "chore: add AI QA harness" && git diff --stat main...HEAD
```

The diff should show only harness files, never your existing specs.

---

## Playbook C — Growing Your Suite Over Time (Start With `ui` Only, Add Layers Later)

For a project that bootstraps lean today and adopts more testing layers later. The layers you did
not keep (`api`, `contract`, `a11y`, `mobile`, `zap-passive`, `zap-active`) are restorable at any
time: `setup:cleanup` records your active layers, `boilerplateRepo` and `boilerplateVersion` in
`config/project-profile.json` and never deletes `scripts/harness/add-layer.mjs` or the `add-layer`
skill. Your existing `src/`, tests and `playwright.config.*` are never overwritten.

### C1. Day one: bootstrap with `ui` only

Do A1–A3, then paste in your AI assistant:

```text
Run the bootstrap-repo skill. Keep only the ui Testing Layer, chromium as the only browser, and the
AI assistants I name. Show me the `npm run setup:cleanup -- ... --dry-run` command and wait for my
approval, then run it, run `npm run ai:skills:sync`, `npm run format` and `npm run verify:agent`.
```

The command it runs is equivalent to:

```sh
npm run setup:cleanup -- --layers=ui --browsers=chromium
```

Commit the result. `config/project-profile.json` now contains `"layers": ["ui"]`.

### C2. Months later: add layers

Make sure the working tree is clean, then paste:

```text
We started with UI only. Run the add-layer skill ($add-layer in Codex, /add-layer in Claude Code and
Copilot) to add accessibility and contract testing. Preview with --dry-run, wait for my approval,
restore the layers without overwriting my existing tests or config, run the setup skill each layer
needs, then run `npm run verify:agent`.
```

The assistant runs the equivalent of:

```sh
git status --short && git checkout -b chore/add-a11y-contract-layers
npm run layer:add -- --layers=a11y,contract --dry-run
npm run layer:add -- --layers=a11y,contract
```

Expected: the output lists `added <file>` for each restored file, `kept existing <file>` for
anything you already have, and ends with the wiring still to do. Only files missing from your
repository are copied, from the boilerplate at the tag `playwright-boilerplate-v<boilerplateVersion>`
(override with `--ref`). `a11y` and `mobile` need `ui`; `ui` is added for you if it is not active.

The boilerplate is read from `--source <path-or-url>`, else `BOILERPLATE_SOURCE` in `.env`, else
`boilerplateRepo` in the profile. For a local checkout:

```sh
npm run layer:add -- --layers=a11y,contract --source ../playwright-boilerplate
```

### C3. Wire the new layers in

The `a11y` layer restores the `setup-a11y` skill; run it so the axe fixture and the `@a11y` suite are
added to your existing `lib/fixtures/base.ts` and config instead of replacing them:

```text
Run the setup-a11y skill for this repository. Keep my existing fixtures and specs, and only add the
axe wiring. Then run `npm run format` and `npm run verify:agent`.
```

`zap-passive` and `zap-active` restore `setup-zap-passive` the same way. `contract` needs no setup
skill: import `fulfillWithContract` in the specs that mock routes.

### C4. Verify and commit

```sh
npm install && npm run ai:skills:sync && npm run format && npm run verify:agent
git add -A && git commit -m "chore: add a11y and contract layers"
```

`npm run layer:add` already ran `ai:skills:sync`; run it again only after editing a skill.
`config/project-profile.json` now contains `"layers": ["ui", "a11y", "contract"]`.

---

## Playbook D — Take a Newer Boilerplate Release

For a project bootstrapped from this boilerplate that wants a newer release. The update applies only
the boilerplate's own changes between the release recorded in `config/project-profile.json`
(`boilerplateVersion`) and the target, with a three-way merge: your edits are kept, and lines that
both sides changed become conflict markers. Layers and assistants your project pruned stay out, and so
do new files inside them. `CHANGELOG.md`, the profile and generated skill entry points are never
patched, and `package.json` keeps your own version.

### D1. Preview

```sh
git status --short && git checkout -b chore/boilerplate-update
npm run boilerplate:update -- --check
```

The check lists **Added**, **Updated** and **Skipped** paths without writing to the project.
Updated includes deletions and the old paths of renames. Use `--dry-run` for the original
line-by-line preview. If no eligible changes remain, both previews and the real update print
`Already up to date — no changes required.` and leave the recorded version unchanged.
Add `--to <version>` for a release other than the newest, and
`--source <path-or-url>` to read a local clone (default: `BOILERPLATE_SOURCE`, then
`boilerplateRepo`).

**Project bootstrapped before `boilerplate:update` existed?** Run the command once from the target
release, then delete the copy (Node 22.18 or newer):

```sh
git fetch https://github.com/acahet/playwright-boilerplate.git tag playwright-boilerplate-v<to> --no-tags
git show playwright-boilerplate-v<to>:scripts/harness/update-boilerplate.ts > update-boilerplate.ts
node update-boilerplate.ts --to <to> --dry-run
```

### D2. Apply, resolve, verify

```sh
npm run boilerplate:update
git diff --name-only --diff-filter=U   # files with conflict markers, if any
npm install && npm run ai:skills:sync && npm run format && npm run verify:agent
git add -A && git commit -m "chore: update to boilerplate <to>"
```

Keep project-specific values (URLs, browsers, your scripts) when you resolve a conflict, and take the
boilerplate's change to shared tooling. Read the release notes of the target for steps that need a
decision. With an assistant, ask: _"Run the update-boilerplate skill for this repository."_

---

## What if something goes wrong?

| Symptom                                          | Fix                                                                                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `browser:check` says a browser binary is missing | Run the exact command it prints, e.g. `npx playwright install chromium`.                                                                     |
| `graphify: command not found`                    | Harmless: agents fall back to `.graphify/manifest.json` and `Glob`/`Grep`. Install later: `uv tool install graphifyy && graphify extract .`. |
| `ai:skills:check` fails after you edited a skill | Never edit generated files. Edit `.agents/skills/<name>/SKILL.md`, then run `npm run ai:skills:sync`.                                        |
| You kept modules you do not use                  | Re-run the pruning, e.g. `npm run setup:cleanup -- --layers=ui,api,contract --dry-run`, then again without `--dry-run`. It is idempotent.    |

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
- **AI-assistant friendly**: shared guidelines in [docs/ai/repository-guidelines.md](../../docs/ai/repository-guidelines.md)
  and reusable [skills](../ai/HARNESS_GUIDE.md#ai-assistant-skills) for Claude Code, GitHub Copilot and Codex.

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

| Command                                          | What it does                                                                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                       | Run all tests in all browsers, except `@destructive`                                                                                     |
| `npm run test:ci`                                | Like `npm test` plus `--forbid-only` (what CI runs)                                                                                      |
| `npm run test:changed` / `test:changed:main`     | Run only specs changed since `HEAD` / `main`                                                                                             |
| `npm run test:debug`                             | Run with the Playwright inspector (`--debug`)                                                                                            |
| `npm run test:smoke` / `test:regression`         | Run only the `@smoke` or `@regression` suite                                                                                             |
| `npm run test:destructive`                       | Run only the `@destructive` tests                                                                                                        |
| `npm run test:chromium` / `:firefox` / `:webkit` | Run tests in one browser                                                                                                                 |
| `npm run test:headed`                            | Run tests with a visible browser                                                                                                         |
| `npm run test:ui`                                | Open Playwright UI mode                                                                                                                  |
| `npm run test:list`                              | List tests without running them                                                                                                          |
| `npm run test:unit`                              | Run the `node:test` unit tests                                                                                                           |
| `npm run report`                                 | Open the last HTML report                                                                                                                |
| `npm run runs:baseline` / `runs:compare`         | Keep the last run as the baseline, or compare the last run with it ([details](#compare-two-runs))                                        |
| `npm run guidelines:check`                       | Check the mechanical repository guidelines                                                                                               |
| `npm run verify:agent`                           | Fail-fast gates: guidelines, types, lint, format, unit, changed specs                                                                    |
| `npm run ai:skills:sync` / `ai:skills:check`     | Generate, or verify, the AI skill entries for the enabled assistants                                                                     |
| `npm run setup:cleanup`                          | Prune unused assistants, browsers and capabilities ([details](#bootstrap-a-project-keep-only-what-you-use))                              |
| `npm run boilerplate:update`                     | In a bootstrapped project: take a newer boilerplate release ([guide](../setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)) |
| `npm run browser:check`                          | Check that the browsers `playwright.config.ts` uses are installed                                                                        |
| `npm run type:check`                             | Type-check with `tsc`                                                                                                                    |
| `npm run lint` / `lint:fix`                      | Lint with ESLint, optionally applying fixes                                                                                              |
| `npm run format` / `format:check`                | Format, or check formatting, with Prettier                                                                                               |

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

The selection is stored in [`config/project-profile.json`](../../config/project-profile.json)
(`aiAgents: "all"` by default). `npm run ai:skills:sync` and `ai:skills:check` read it, so they
only generate and verify the assistants you kept; `--agents=...` overrides it for one run.
`npm run browser:check` derives the required browsers from the `projects` in `playwright.config.ts`
and fails with the exact `npx playwright install <engines>` command when one is missing, so every
machine runs the same binaries. Add `--strict` to also fail on installed but unused engines.

## Continuous integration

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs on pushes to `main`, on pull requests
and on demand. It type-checks, lints, checks the repository guidelines, runs the unit tests, checks formatting, checks that the AI skill entry points are
in sync, checks that the Playwright image tag matches the pinned `@playwright/test` version, runs all browser tests, and uploads the HTML report as an artifact. It needs no secrets or
external services.

## Versioning and releases

Versions follow [Semantic Versioning](https://semver.org) and are driven by
[Conventional Commits](https://www.conventionalcommits.org) on `main`, using
[release-please](../../.github/workflows/release.yml). Nothing is ever published to npm
(`"private": true`); a release is just a Git tag, a GitHub release and a changelog entry.

- `feat:` bumps the minor version, `fix:` the patch, and `feat!:` / `BREAKING CHANGE:` the major.
  `docs:` and `chore:` are listed in the changelog without forcing a release on their own.
- Run **Actions → Release → Run workflow** on `main` to open or update a **Release PR**.
  Until the first release, `bootstrap-sha` marks the commit that established the 1.0.0 baseline.
  Earlier breaking changes are excluded. The PR bumps `package.json` and updates
  [`CHANGELOG.md`](../../CHANGELOG.md) (Features, Bug Fixes, Documentation, Maintenance) and
  `boilerplateVersion` in [`config/project-profile.json`](../../config/project-profile.json).
- Prettier leaves the generated root changelog unchanged. Merging the Release PR updates
  `.release-please-manifest.json` on `main`, triggering **Release** to create the tag and GitHub
  release automatically. Only manual runs can open or update a Release PR. Repositories bootstrapped
  from this template can read `boilerplateVersion` to know which release they started from, and run
  `npm run boilerplate:update` to take a newer one ([Playbook D](../setup/SETUP.en.md#playbook-d--take-a-newer-boilerplate-release)).

> **Optional `RELEASE_PLEASE_TOKEN` secret.** Pull requests opened with the default `GITHUB_TOKEN`
> do not trigger other workflows, so CI checks would not run on the Release PR. Add a fine-grained
> personal access token as the `RELEASE_PLEASE_TOKEN` repository secret (`Contents: Read & write`,
> `Pull requests: Read & write`) to fix that. Without it, the workflow falls back to
> `GITHUB_TOKEN` and still works, but the Release PR gets no automatic checks.

The release workflow authenticates with the `RELEASE_PLEASE_TOKEN` secret (a 90-day PAT) so CI runs on
Release PRs. [`token-rotation-reminder.yml`](../../.github/workflows/token-rotation-reminder.yml) opens a
`token-rotation` issue 14 days before it expires; rotate the secret and close the issue.

## Optional capabilities

`main` is the single source of truth. Accessibility (axe-core) and passive ZAP scanning are opt-in
through the `setup-a11y` and `setup-zap-passive` skills, selected during the one-time
[`bootstrap-repo`](../../.agents/skills/bootstrap-repo/SKILL.md) run (and pruned by `npm run setup:cleanup`).

## Conventions

Coding conventions for page objects, fixtures, authentication, and API coverage are
in [docs/ai/repository-guidelines.md](../../docs/ai/repository-guidelines.md). They are written for both
people and AI coding assistants.

Before opening a pull request, run:

```sh
npm run type:check && npm run lint && npm run format:check && npm test
```
