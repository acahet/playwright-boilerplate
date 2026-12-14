# Setup walkthrough (English)

🇮🇹 [Italiano](SETUP.it.md) · [Back to the README](../../README.md)

Pick **one** playbook and follow it top to bottom. Every command is meant to be pasted as is.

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
3. UI page objects or API-only;
4. accessibility with axe-core (WCAG 2.1 AA) — if yes, run setup-a11y;
5. passive ZAP security scan — if yes, run setup-zap-passive;
6. whether to keep the graphify-out/ knowledge graph.
Show me the exact `npm run setup:cleanup -- ...` command with --dry-run and wait for my approval.
Then run it for real, run `npm run ai:skills:sync`, `npm run format` and `npm run verify:agent`,
and summarise what was kept and removed.
```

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

The `npm run` scripts (`ai:skills:sync`, `ai:skills:check`, `setup:cleanup`, `browser:check`,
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
UI vs API-only, accessibility (WCAG 2.1 AA) and passive ZAP, run setup-a11y / setup-zap-passive for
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

## What if something goes wrong?

| Symptom                                          | Fix                                                                                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `browser:check` says a browser binary is missing | Run the exact command it prints, e.g. `npx playwright install chromium`.                                                                     |
| `graphify: command not found`                    | Harmless: agents fall back to `.graphify/manifest.json` and `Glob`/`Grep`. Install later: `uv tool install graphifyy && graphify extract .`. |
| `ai:skills:check` fails after you edited a skill | Never edit generated files. Edit `.agents/skills/<name>/SKILL.md`, then run `npm run ai:skills:sync`.                                        |
| You kept modules you do not use                  | Re-run the pruning, e.g. `npm run setup:cleanup -- --no-zap --no-a11y --dry-run`, then again without `--dry-run`. It is idempotent.          |
