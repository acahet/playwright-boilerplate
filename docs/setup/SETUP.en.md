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
repository root (see the topology table in the [README](../../README.md#topologies)).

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
