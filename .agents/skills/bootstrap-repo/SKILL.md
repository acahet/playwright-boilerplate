---
name: bootstrap-repo
description: One-time, interactive bootstrap that adopts this Playwright boilerplate for a project and prunes everything the project does not use — detects the topology (fresh boilerplate, existing Playwright repo, or monolith/frontend monorepo), asks which AI assistants, browsers and mobile emulation, and capabilities (UI page objects or API-only, accessibility, passive ZAP, graphify) to keep, runs setup-a11y / setup-zap-passive for the opted-in ones, then self-cleans with scripts/harness/cleanup-bootstrap.mjs. Use when the user asks to bootstrap, adopt, initialise or slim down this boilerplate in a new or existing repository.
---

# Bootstrap a repository from this boilerplate

One-time. It ends by deleting itself and the other setup skills, so the project keeps only what it uses. Ask in the user's language (English or Italian), one question at a time with `ask_user`, and never choose for the user. Stop if a question is unanswered. Record nothing outside `config/project-profile.json`.

## Step 1 — Detect the topology

Inspect before asking: `playwright.config.*`, `package.json`, `git ls-files | head`, workspace files (`pnpm-workspace.yaml`, `workspaces` in `package.json`, `nx.json`, `turbo.json`) and whether an application (`src/`, `app/`, `apps/`) sits beside the tests. State the topology you found and ask the user to confirm it.

| Topology                         | Signs                                                                                      | What changes                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fresh standalone boilerplate** | `scripts/harness/cleanup-bootstrap.mjs` and the demo app are present, no real product code | Run every step below in place.                                                                                                                                                                                                                                                                                                                                                   |
| **Existing Playwright repo**     | A `playwright.config.*` and specs already exist outside this boilerplate                   | Adapt to its paths; **do not rewrite its tests**. Copy `scripts/`, `.agents/skills/`, `docs/ai/` and `config/` in, point the scripts at the existing config and fixtures (`testDir`, the file that calls `mergeTests`/`test.extend`), and move code only through `refactor-spec` later.                                                                                          |
| **Monolith / frontend monorepo** | A product app or workspaces at the root, no standalone test project                        | Keep the AI configuration (`AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`, `.agents/skills/`, `docs/ai/`) at the **root**. Isolate Playwright in `e2e/` (its own `package.json`, `playwright.config.ts`, `src/`, `lib/`, `scripts/`, `config/`) and wire `webServer` to start the app (`command`, `url`, `reuseExistingServer: !process.env.CI`). Run npm scripts from `e2e/`. |

In the monorepo case, prefix every path below with `e2e/` except the AI configuration files, and add `e2e` scripts to the root `package.json` that delegate (`npm --prefix e2e run …`).

## Step 2 — Ask and configure the project profile

Ask these in order. Each answer maps to one `cleanup-bootstrap.mjs` flag.

1. **AI assistants** — `claude`, `copilot`, `codex`, or a subset such as `claude,copilot` → `--agents=…` (`all` keeps everything).
2. **Browsers and mobile emulation** — `chromium` only, `chromium,firefox`, `all-desktop`, or desktop plus mobile (`pixel-7` → chromium, `iphone-15` → webkit) → `--browsers=…`. A `chromium`-only project has no use for Firefox or WebKit binaries, CI jobs or scripts.
3. **Capabilities** — ask each separately:
   - **UI page objects or API-only?** API-only → `--api-only` (mutually exclusive with `--browsers` and implies no accessibility): it removes `src/pages/`, the UI specs, the auth setup and the `pom-reviewer` skill, relaxes the UI POM rules by removing the paths they apply to, and leaves one `api` project.
   - **Accessibility (axe-core)?** Yes → run the `setup-a11y` skill now (it asks for the WCAG target). No → `--no-a11y`.
   - **Passive ZAP security scan?** Yes → run the `setup-zap-passive` skill now (it asks about a local ZAP/Docker run and a GitHub workflow). No → `--no-zap`.
   - **Graphify knowledge graph (`graphify-out/`)?** No → `--no-graphify`. The CLI-free `.graphify/manifest.json` index stays.

Run `setup-a11y` / `setup-zap-passive` **before** Step 3: cleanup deletes those skills and everything of a capability the user declined.

Show the exact command you will run and wait for approval, for example:

```sh
npm run setup:cleanup -- --agents=claude,copilot --browsers=chromium,pixel-7 --no-zap --dry-run
```

`--dry-run` prints every file it would remove or rewrite and changes nothing.

## Step 3 — Self-cleanup

1. Run the approved command without `--dry-run`. It removes the unselected assistants' files (`.claude/` and `CLAUDE.md` without `claude`; `.github/prompts/` and `.github/copilot-instructions.md` without `copilot`; `AGENTS.md` when only `claude` is kept), prunes `playwright.config.ts`, `.github/workflows/ci.yml` and `package.json` to the chosen browsers, deletes declined capabilities, deletes `bootstrap-repo`, `setup-a11y` and `setup-zap-passive`, and records the choice in `config/project-profile.json` so `npm run ai:skills:sync` never recreates what was removed.
2. Run `npm install` if `--no-a11y` removed `@axe-core/playwright`, so `package-lock.json` follows.
3. Run `npx playwright install <engines>` for exactly the engines `npm run browser:check` names, and nothing else.
4. Run `npm run ai:skills:sync`, `npm run format`, then `npm run verify:agent`. Fix failures at the cause; never loosen a check. Repeat from the failing gate, at most five attempts, then report what is left.
5. Summarise for the user: kept assistants, browsers, capabilities, and the files removed.

Re-running `npm run setup:cleanup` later is safe (it is idempotent and flags you omit change nothing), but the setup skills are gone for good; restore them from the boilerplate if the project adopts a capability later.
