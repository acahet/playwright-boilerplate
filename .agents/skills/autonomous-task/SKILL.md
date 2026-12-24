---
name: autonomous-task
description: Mandatory state machine for any feature, test or bugfix request in this repository — search the local Graphify knowledge graph first, reuse and implement through create-page-object / refactor-spec / debug-test, close the work with static gates plus affected specs in a self-heal loop (max 5 attempts, failures compacted by the failure extractor), review with pom-reviewer, then write new artifacts back to the Graphify index. Use whenever the user asks to add a feature, write or change a test, or fix a bug and expects it finished end to end without hand-holding.
---

# Autonomous task

Run these five phases in order for every feature, test or bugfix request. Follow
`docs/ai/repository-guidelines.md` (its Constitution) in every phase; the shared hooks and
`npm run guidelines:check` enforce it whoever wrote the code. Do not skip a phase, and do not move
on while its exit condition is unmet.

## Phase 1 — Graphify first (local lookup)

When the request comes from a test plan in `docs/test-plans/*.md`, run `review-scenarios` first (it
applies `boundary-and-risk-analysis`, `state-transitions`, `test-pyramid-layers` and `accessibility-checks`) and implement only plans with a READY verdict.

**Checkpoint 1 — human sign-off (plan and oracles).** After `review-scenarios` returns READY, stop
before Phase 2: present a concise summary of the scenarios, their layer and tag, and every
`Evidence still needed` / `unknown` item, and wait for explicit human approval. Proceed only when the
human approves in this session or the plan header already has `Approved-By: human` (add the line when
they approve). Skip the stop only when the user explicitly passed `--auto-approve` or said to skip
approval; say in the final report that it was skipped. When the work automates a set that a decision
in `docs/automation-decisions/` covers, that file must also carry `Approved-By: human` and
`Status: Approved`; otherwise stop and run `automation-roi`'s sign-off first.

Graphify is the official MCP-free CLI (`uv tool install graphifyy`, `graphify extract .`). Its graph
lives in `graphify-out/` (`GRAPH_REPORT.md`, `graph.json`); query it with `graphify query`,
`graphify path` or `graphify explain`, or read it with the file tools (`Glob`, `Grep`, `Read`). The
repository's own `.graphify/` directory (index: `.graphify/manifest.json`) remains a CLI-free
fallback and is read the same way.

**Before any web search or live browser navigation**, search and read it for:

- existing page objects, locators and actions that cover the page or flow;
- API endpoints and Zod schemas for the domain;
- test data in `src/data/`;
- `docs/troubleshooting.md` entries matching the symptom or error text (open the file; it is not in the manifest).

In `.graphify/manifest.json`, find candidates by `domain` or `exports` and follow `usedBy` to see what a
change affects. It stores no locator keys or endpoint paths, so open the matching files for those.

The Claude Code `enforce-graphify-first` hook blocks `WebSearch`, `WebFetch` and Playwright MCP
navigation until the session has read or searched `graphify-out/` or `.graphify/`, or run
`graphify query`, `path` or `explain`.

If neither `graphify-out/` nor `.graphify/` exists (the hook then allows research and prints
`uv tool install graphifyy && graphify extract .`), or the answer is empty or stale, say so, fall back to `grep` / `glob`
over `src/pages/`, `src/data/`, `lib/api/endpoints/` and `docs/troubleshooting.md`, and continue.
Only then explore the live application, and only when the graph and the code cannot answer.

**Exit:** you can list what exists and what is missing, and you have a reuse plan.

## Phase 2 — Reuse and implement

Reuse existing fixtures, page objects, helpers, constants and test data before adding any. Then pick
the skill that fits, read its `SKILL.md` and follow it:

| Situation                                           | Skill                |
| --------------------------------------------------- | -------------------- |
| New page or flow with no page object                | `create-page-object` |
| Existing spec with raw locators, literals or logic  | `refactor-spec`      |
| Failing, flaky or unexpectedly behaving test        | `debug-test`         |
| Shared value (constant, copy, endpoint) must change | `safe-rename`        |

Every Constitution rule applies: page objects only in specs, `@fixtures/base`, path aliases, data in
`src/data/`, exactly one suite tag per test, no hard waits. Never edit the guard files
(`.claude/scripts/**`, `.claude/settings.json`, `scripts/guideline-rules.mjs`,
`scripts/check-guidelines.mjs`, `.husky/**`) and never loosen a schema or expected status to get green.

**Exit:** the change is written and every new file follows the structure and naming rules.

## Phase 3 — Closed verification and self-heal loop (max 5 attempts)

Count attempts from 1. Each attempt runs both stages, in this order:

1. **Static gates**, stopping at the first failure and fixing it before continuing:

   ```bash
   npm run guidelines:check
   npm run type:check
   npm run lint
   npm run format:check
   npm run test:unit
   ```

2. **Affected specs**, with the JSON reporter so failures can be compacted:

   ```bash
   PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/report.json \
     npx playwright test <affected spec paths> --grep-invert @destructive --reporter=json
   node scripts/harness/failure-extractor.ts test-results/report.json
   ```

   Use the extractor output (title and tag, category, `file:line`, expected vs received or locator
   error, ARIA snippet), not the raw report, as the input to the next step.

If anything fails, follow `debug-test` with that summary: classify the failure, fix the cause in the
right layer (locator in the page object, data in `src/data/`, setup in `lib/fixtures/`), and start the
next attempt. Never suppress a failure: no loosened assertion, raised timeout, `test.skip` or
`waitForTimeout`.

**Checkpoint 2 — destructive guard.** Run `@destructive` specs only against a local or disposable
environment (the demo server, `ENV` not pointing at a shared system). Before running them against any
other environment, ask the human to confirm that environment and wait for a yes; unless the user
explicitly passed `--auto-approve`, never assume it.

**Exit:** all static gates and the affected specs pass in the same attempt.

**After attempt 5 without a green run, stop.** Report the last extractor summary, what each attempt
changed and your diagnosis. If the cause is an application defect or a contract mismatch, say so
instead of bending the test. Offer `log-test-error` to record a new failure mode.

## Phase 4 — Subagent review

Run the `pom-reviewer` skill against the branch diff. In Claude Code, start it as the `pom-reviewer`
subagent so the review is independent of this session; elsewhere read its `SKILL.md` and apply it
inline. Fix every flagged violation, then repeat Phase 3. Do not call the task done while a finding
is open.

**Exit:** `pom-reviewer` reports no violations and Phase 3 is green after the fixes.

## Phase 5 — Graphify write-back

```bash
node scripts/harness/graphify-sync.ts            # JSON; --markdown for a readable list
```

It prints the new, changed and removed entries of this task: page objects, locators, actions,
fixtures, helpers, schemas, endpoints, test data, specs and lessons, with their `exports` or `tags` and
their `uses` / `usedBy` links. When `.graphify/` exists it rebuilds `.graphify/manifest.json` from the
sources (reruns are safe) and drops deleted files; otherwise it says it skipped the index. It also runs `graphify update .` when `graphify-out/`
exists and the `graphify` CLI is on PATH, and skips that step quietly otherwise.

If it reports `Nothing was pruned`, an existing index is in the older schema or holds ignored paths.
Show the user the printed Keep / Slim down / Remove table and rerun with `--prune` only after they
confirm. Never pass `--prune` on your own, and never run `graphify update .` by hand to get around it.

Then update the matching knowledge-graph notes inside `.graphify/` for what you created: new page
objects and locators, schemas, and any troubleshooting note you added, following the layout already
used there.

**Exit:** the changes are shown, the index is updated (or the skip or hold reason is reported), and the graph
notes cover every new artifact.

## Checkpoint 2 — before any PR

Never push or open a PR from this workflow on your own. When the work is done, hand over to
`pr-description-writer`, which asks for an explicit yes before it pushes or creates the PR. An
`--auto-approve` from the user covers Checkpoint 1 and the destructive guard only if they said so.

## Final report

Keep it short: whether each human checkpoint was approved or skipped, what was reused, what was added, attempts used in Phase 3, review findings fixed, and
the Graphify write-back result (index updated or skipped, notes added).
