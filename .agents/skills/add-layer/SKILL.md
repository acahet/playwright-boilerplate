---
name: add-layer
description: Add a testing layer that bootstrap-repo pruned (ui, api, contract, a11y, mobile, zap-passive, zap-active) to an already-bootstrapped repository — restores only that layer's files, skills and scripts from the boilerplate at the recorded version tag without overwriting existing tests or configs, then wires it in through the layer's setup skill and verifies. Use when the user says they started lean (for example UI only) and now wants accessibility, contract, API, mobile or ZAP testing.
---

# Add a testing layer later

For a repository bootstrapped with `--layers=...` that now needs a layer it pruned. It never overwrites existing files: `src/`, specs and a customised `playwright.config.ts` stay as they are. Ask in the user's language (English or Italian), one question at a time with `ask_user`. Never edit generated skill stubs.

## Step 1 — Read the profile

Read `config/project-profile.json`: `layers` (active), `boilerplateRepo`, `boilerplateVersion` and optionally `boilerplateSource`. Map the request to layer names: `api`, `contract`, `a11y`, `mobile`, `zap-passive`, `zap-active` (`ui` when the project never had browser tests).

- `a11y` and `mobile` need `ui`: `layer:add` adds it automatically when it is not active, so tell the user.
- Layers already in `layers` are skipped.
- A source is needed. It is `--source`, else `BOILERPLATE_SOURCE` in `.env`, else `boilerplateSource` / `boilerplateRepo` in the profile. Ask only when none exists (a local checkout path or a git URL). The recorded tag `playwright-boilerplate-v<boilerplateVersion>` is read; pass `--ref <tag-or-branch>` only if the user wants a different version.

## Step 2 — Preview, then restore

Show the command and wait for approval:

```sh
npm run layer:add -- --layers=a11y,contract --dry-run
npm run layer:add -- --layers=a11y,contract
```

It copies only files that do not exist yet (existing ones are reported as `kept existing`), adds missing `package.json` scripts and devDependencies, appends the layers to `config/project-profile.json`, and runs `npm run ai:skills:sync`. It also puts each restored skill back into the Claude Code subagents whose boilerplate copy preloads it (for example `accessibility-checks` into `scenario-discoverer` for `a11y`, `pom-reviewer` into `test-writer` for `ui`), in both the `skills:` frontmatter and the read-first list, reported as `updated .claude/agents/<name>.md (preloads <skill>)`. Paths the boilerplate version does not contain are reported as `not in the boilerplate source`; do not invent them.

## Step 3 — Wire the layer into the existing repo

Run the printed next steps, editing shared files minimally and never replacing them:

| Layer                       | Do                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `a11y`                      | Run the restored `setup-a11y` skill (asks for the WCAG target; wires the `makeAxeBuilder` fixture and `test:a11y`). |
| `zap-passive`, `zap-active` | Run the restored `setup-zap-passive` skill (asks about a local ZAP/Docker run and a workflow).                      |
| `ui`                        | Run `create-page-object` to re-add page fixtures to `lib/fixtures/base.ts` and the browser projects to the config.  |
| `mobile`                    | Add `pixel-7` / `iphone-15` to the `browsers` array in `playwright.config.ts` and to the CI matrix.                 |
| `api`                       | Add an `api` project to `playwright.config.ts` if the config has none.                                              |
| `contract`                  | Import `fulfillWithContract` from `lib/api/contract-route.ts` in specs that mock routes.                            |

Run `npm install` when devDependencies were added.

## Step 4 — Verify

Run `npm run format` then `npm run verify:agent`. Fix failures at the cause and never loosen a check; repeat from the failing gate, at most five attempts, then report what is left. Summarise: layers added, files restored, files kept, and the wiring still open.

`setup:cleanup` never removes this skill or `scripts/harness/add-layer.mjs`.
