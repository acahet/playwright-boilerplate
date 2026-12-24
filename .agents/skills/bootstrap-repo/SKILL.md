---
name: bootstrap-repo
description: One-time, interactive bootstrap that adopts this Playwright boilerplate for a project and prunes everything the project does not use — detects the topology (fresh boilerplate, existing Playwright repo, or monolith/frontend monorepo), asks which AI assistants, browsers and mobile emulation, and testing layers (ui, api, contract, a11y, mobile, zap-passive, zap-active), graphify to keep, runs setup-a11y / setup-zap-passive for the opted-in ones, then self-cleans with scripts/harness/cleanup-bootstrap.ts. Use when the user asks to bootstrap, adopt, initialise or slim down this boilerplate in a new or existing repository.
---

# Bootstrap a repository from this boilerplate

One-time. It ends by deleting itself and the other setup skills, so the project keeps only what it uses. Ask in the user's language (English or Italian), one question at a time with `ask_user`, and never choose for the user. Stop if a question is unanswered. Record nothing outside `config/project-profile.json`.

## Step 1 — Detect the topology

Inspect before asking: `playwright.config.*`, `package.json`, `git ls-files | head`, workspace files (`pnpm-workspace.yaml`, `workspaces` in `package.json`, `nx.json`, `turbo.json`) and whether an application (`src/`, `app/`, `apps/`) sits beside the tests. State the topology you found and ask the user to confirm it.

| Topology                         | Signs                                                                                     | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fresh standalone boilerplate** | `scripts/harness/cleanup-bootstrap.ts` and the demo app are present, no real product code | Run every step below in place.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Existing Playwright repo**     | A `playwright.config.*` and specs already exist outside this boilerplate                  | Adapt to its paths; **do not rewrite its tests**. Resolve project lessons below before copying files. If `graphify-out/` or `.graphify/` exists, run `graphify-sync.ts --audit` right after copying and wait for confirmation before `--prune`. Copy `scripts/`, `.agents/skills/`, `docs/ai/`, `config/` and `.graphifyignore` in, point the scripts at the existing config and fixtures (`testDir`, the file that calls `mergeTests`/`test.extend`), and move code only through `refactor-spec` later. |
| **Monolith / frontend monorepo** | A product app or workspaces at the root, no standalone test project                       | Keep the AI configuration (`AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`, `.agents/skills/`, `docs/ai/`) at the **root**. Isolate Playwright in `e2e/` (its own `package.json`, `playwright.config.ts`, `src/`, `lib/`, `scripts/`, `config/`) and wire `webServer` to start the app (`command`, `url`, `reuseExistingServer: !process.env.CI`). Run npm scripts from `e2e/`.                                                                                                                         |

In the monorepo case, prefix every path below with `e2e/` except the AI configuration files, and add `e2e` scripts to the root `package.json` that delegate (`npm --prefix e2e run …`).

### Resolve project lessons before copying the boilerplate

1. Inspect the destination repository from its root, including in a monorepo. Check the existing project profile for `troubleshootPath`. Search Markdown filenames and headings case-insensitively for `troubleshoot`, `lessons` or `gotchas`, including sections of broader guides. Inspect matches and skip dependencies, generated copies, agent instructions about this workflow and the untouched boilerplate template. Include any populated default file and any previously configured target.
2. When candidates exist, list the matching paths and headings. Ask which to reuse or whether to initialize `docs/ai/troubleshoot.md` instead. Wait for the answer. If a configured target is missing, ask for a correction. Only when no candidate or prior choice exists, use the default automatically.
3. Save the selected Markdown file as `troubleshootPath` relative to the repository root in `config/project-profile.json` (`e2e/config/project-profile.json` in a monorepo). For a section, also save its exact heading text in `troubleshootSection`. Clear that field for a whole file. Merge these keys into the destination profile, preserving other settings through copying and cleanup. These are profile fields, not cleanup flags.
4. Reuse the selected content in place. Skip copying the default when another file is chosen. If an untouched template already shipped in the checkout, include its removal in the proposed cleanup and remove it only with approval after verifying it is unchanged. Never overwrite or remove adopter content. When the default is selected and missing, copy the empty boilerplate template once.
5. If the adopter has `.claude/agents/test-maintainer.md`, point its required reading to the Project lessons instructions in `CLAUDE.md` and the resolved `troubleshootPath` before fixing specs. Verify after cleanup that the profile still resolves to the chosen file and section.

## Step 2 — Ask and configure the project profile

Ask these in order. Each answer maps to one `cleanup-bootstrap.ts` flag.

1. **AI assistants** — `claude`, `copilot`, `codex`, or a subset such as `claude,copilot` → `--agents=…` (`all` keeps everything).
2. **Browsers and mobile emulation** — `chromium` only, `chromium,firefox`, `all-desktop`, or desktop plus mobile (`pixel-7` → chromium, `iphone-15` → webkit) → `--browsers=…`. A `chromium`-only project has no use for Firefox or WebKit binaries, CI jobs or scripts.
3. **Testing Layers** — show this whole checklist first, then ask which to keep → `--layers=<comma-separated list>`:

   - [ ] `ui` — Browser UI end-to-end tests (`src/pages/`, POMs, `pom-reviewer`)
   - [ ] `api` — Direct HTTP/REST API functional tests (`APIRequestContext`, `src/models/`)
   - [ ] `contract` — Consumer contract & mock-drift checks (Zod `.passthrough()` + `fulfillWithContract`)
   - [ ] `a11y` — WCAG 2.1 AA checks (`@axe-core/playwright`, desktop `320px` reflow, keyboard/ARIA); **requires `ui`**
   - [ ] `mobile` — Mobile viewport emulation (`Pixel 7`, `iPhone 15`); **requires `ui`**
   - [ ] `zap-passive` — CI-safe OWASP ZAP passive proxy scan
   - [ ] `zap-active` — Staging-only OWASP ZAP active scan + multi-role IDOR checks

   Presets: `ui,api,contract,a11y` · `api,contract` (no browser; replaces the old `--api-only`) · `ui,api,contract,a11y,zap-passive`. Everything unchecked is pruned. Without `ui` there is no browser and `--browsers` is rejected; `a11y`/`mobile` without `ui` fail. `--layers` cannot be mixed with the legacy `--api-only`, `--no-a11y`, `--no-zap` (still accepted alone; `--api-only` means `--layers=api,contract`). `mobile` requires `pixel-7`/`iphone-15` in `--browsers`.
   - `a11y` selected → run the `setup-a11y` skill now (it asks for the WCAG target).
   - `zap-passive` or `zap-active` selected → run the `setup-zap-passive` skill now (it asks about a local ZAP/Docker run and a GitHub workflow).

4. **Claude subagents** — only when `claude` is in the selected assistants. Show this table of recommended defaults:

   | Nickname (in `description:`) | Subagent (`name:`)    | Model    |
   | ---------------------------- | --------------------- | -------- |
   | `Indexer`                    | `doc-ingester`        | `haiku`  |
   | `Test Analyst`               | `scenario-discoverer` | `sonnet` |
   | `Gatekeeper`                 | `scenario-reviewer`   | `opus`   |
   | `Automator`                  | `test-writer`         | `sonnet` |

   Ask whether to keep the recommended models and nicknames, or override any `model:` (`haiku` / `sonnet` / `opus`) and nickname. Edit `.claude/agents/<name>.md` accordingly: change only the `model:` value and the bold nickname at the start of `description:`. Keep every `name:` kebab-case, and update the nicknames and models in the `CLAUDE.md` routing table and `docs/ai/HARNESS_GUIDE*.md` to match. Do this before Step 3, since `--agents` without `claude` deletes `.claude/` (including `.claude/agents/`).

5. **Graphify knowledge graph (`graphify-out/`)?** No → `--no-graphify`. The CLI-free `.graphify/manifest.json` index stays.

Run `setup-a11y` / `setup-zap-passive` **before** Step 3: cleanup deletes those skills and everything of a capability the user declined.

Show the exact command you will run and wait for approval, for example:

```sh
npm run setup:cleanup -- --agents=claude,copilot --layers=ui,api,contract,mobile --browsers=chromium,pixel-7 --dry-run
```

`--dry-run` prints every file it would remove or rewrite and changes nothing.

## Step 3 — Self-cleanup

1. Run the approved command without `--dry-run`. It removes the unselected assistants' files (`.claude/` including `.claude/agents/`, and `CLAUDE.md`, without `claude`; `.github/prompts/` and `.github/copilot-instructions.md` without `copilot`; `AGENTS.md` when only `claude` is kept), prunes `playwright.config.ts`, `.github/workflows/ci.yml` and `package.json` to the chosen browsers, deletes declined capabilities, deletes `bootstrap-repo`, `setup-a11y` and `setup-zap-passive`, and records the choice in `config/project-profile.json` so `npm run ai:skills:sync` never recreates what was removed.
2. Run `npm install` if the `a11y` layer was not kept and removed `@axe-core/playwright`, so `package-lock.json` follows.
3. Run `npx playwright install <engines>` for exactly the engines `npm run browser:check` names, and nothing else.
4. Run `npm run ai:skills:sync`, `npm run format`, then `npm run verify:agent`. Fix failures at the cause; never loosen a check. Repeat from the failing gate, at most five attempts, then report what is left.
5. Summarise for the user: kept assistants, browsers, capabilities, and the files removed.

Re-running `npm run setup:cleanup` later is safe (it is idempotent and flags you omit change nothing), and the `add-layer` skill plus `npm run layer:add` stay in the project: when it adopts a pruned layer later, use them to restore it without overwriting existing tests or config.
