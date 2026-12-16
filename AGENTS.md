# Agent instructions

Read and follow [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md) before editing;
its **Constitution** section is the MUST / SHOULD / WON'T floor for every change.
Keep shared conventions there. Add tool-specific configuration only in the corresponding tool folder.

## Skills

Reusable workflows live in `.agents/skills/<name>/SKILL.md`, the single source of truth for every
assistant. When a request matches a skill, read its `SKILL.md` completely and follow it. After
adding or editing a skill, run `npm run ai:skills:sync` to regenerate the tool-specific entry points
(`.claude/skills/`, `.claude/agents/`, `.github/prompts/` and the list below). Never edit generated
files directly.

<!-- skills:start -->

- [`accessibility-checks`](.agents/skills/accessibility-checks/SKILL.md) — Check a screen (WCAG 2.1/2.2 AA and ISTQB Accessibility Testing), component, or story for barriers a person hits, and read or draft the project's ACCESSIBILITY.md.
- [`add-layer`](.agents/skills/add-layer/SKILL.md) — Add a testing layer that bootstrap-repo pruned (ui, api, contract, a11y, mobile, zap-passive, zap-active) to an already-bootstrapped repository — restores only that layer's files, skills and scripts from the boilerplate at the recorded version tag without overwriting existing tests or configs, then wires it in through the layer's setup skill and verifies.
- [`autonomous-task`](.agents/skills/autonomous-task/SKILL.md) — Mandatory state machine for any feature, test or bugfix request in this repository — search the local Graphify knowledge graph first, reuse and implement through create-page-object / refactor-spec / debug-test, close the work with static gates plus affected specs in a self-heal loop (max 5 attempts, failures compacted by the failure extractor), review with pom-reviewer, then write new artifacts back to the Graphify index.
- [`bootstrap-repo`](.agents/skills/bootstrap-repo/SKILL.md) — One-time, interactive bootstrap that adopts this Playwright boilerplate for a project and prunes everything the project does not use — detects the topology (fresh boilerplate, existing Playwright repo, or monolith/frontend monorepo), asks which AI assistants, browsers and mobile emulation, and testing layers (ui, api, contract, a11y, mobile, zap-passive, zap-active), graphify to keep, runs setup-a11y / setup-zap-passive for the opted-in ones, then self-cleans with scripts/harness/cleanup-bootstrap.mjs.
- [`boundary-and-risk-analysis`](.agents/skills/boundary-and-risk-analysis/SKILL.md) — Choose how to cover a function from a functional analysis, following ISTQB Certified Tester Advanced Level – Test Analyst (CTAL-TA): Equivalence Partitioning, Boundary Value Analysis, Decision Tables, and Risk-Based Test Analysis — risk depth, domain, combinatorial, rules, scenarios, CRUD, and experience-based tests.
- [`create-page-object`](.agents/skills/create-page-object/SKILL.md) — Create a new Playwright page object (Locators/Actions/Page) and its first spec from the live application — explore the real UI first, capture every state including success, error, validation, loading and empty feedback, choose accessible locators, register the fixture, and verify with type check, lint, tests and the pom-reviewer skill.
- [`debug-test`](.agents/skills/debug-test/SKILL.md) — Triage a failing, flaky or unexpectedly behaving Playwright test — read the failure message, classify the failure mode (timeout on action/assertion/navigation, strict-mode violation, assertion mismatch, Zod validation error, network error, fixture/import error, order dependence), reproduce it narrowly, pick the right tool (UI Mode, Trace Viewer, headed run), and fix the cause without suppressing it.
- [`discover-test-scenarios`](.agents/skills/discover-test-scenarios/SKILL.md) — Discover reusable Playwright entry flows and draft a reviewed test plan from a feature or ticket, optionally using local repositories and functional documents.
- [`investigate-pr`](.agents/skills/investigate-pr/SKILL.md) — Investigate GitHub pull requests before review by gathering PR metadata, branch context, commits, changed files, diff, review comments, unresolved threads, and CI status.
- [`log-test-error`](.agents/skills/log-test-error/SKILL.md) — Diagnose a newly encountered Playwright test-run error and log it to docs/troubleshooting.md with root cause and fix.
- [`pom-reviewer`](.agents/skills/pom-reviewer/SKILL.md) — Use this skill to review new or changed Playwright page objects and spec files for adherence to this repo's Page Object Model conventions, as documented in docs/ai/repository-guidelines.md.
- [`pr-description-writer`](.agents/skills/pr-description-writer/SKILL.md) — Write a short PR description for the changes on the current branch, ready to paste into GitHub, then offer to publish it — pushing the branch and creating the PR (or updating an existing PR's body) with gh once the user agrees.
- [`refactor-spec`](.agents/skills/refactor-spec/SKILL.md) — Refactor an existing Playwright spec in src/tests/ui/ to this repository's Page Object Model conventions — relocating raw locators/interactions into Locators/Actions/Page classes, replacing hardcoded data with configuration, and reusing existing fixtures/page objects instead of duplicating them.
- [`review-branch`](.agents/skills/review-branch/SKILL.md) — Review a local Git branch's diff against this repository's own conventions — three-dot diff, routed checks (pom-reviewer/API coverage), lint/typecheck/test verification scoped to changed files, and a tiered report with a confidence score.
- [`review-scenarios`](.agents/skills/review-scenarios/SKILL.md) — Review test-plan documents (docs/test-plans/*.md) before implementation, checking test completeness, automation feasibility, merge correctness, missing test data, and open-point coverage.
- [`safe-rename`](.agents/skills/safe-rename/SKILL.md) — Safely change a shared value — a constant or enum member, its key, a configuration field, a UI message used in assertions, an endpoint path, or shared test data — with impact analysis first (search both the symbol and the raw value), atomic updates of every consumer, no loosening of schemas, and full verification.
- [`setup-a11y`](.agents/skills/setup-a11y/SKILL.md) — Opt-in bootstrap for automated accessibility testing with axe-core in this repository — asks which WCAG standard and tags the team targets, pins @axe-core/playwright, stores the tags in a shared config, wires a typed makeAxeBuilder fixture, registers the @a11y tag and test:a11y suite, and adds a starter spec.
- [`setup-zap-passive`](.agents/skills/setup-zap-passive/SKILL.md) — Opt-in bootstrap for OWASP ZAP passive security checks in this repository — pins the ZAP version, Docker image and passive rule levels in config/zap, routes Playwright through an optional ZAP proxy, adds a version-checking passive-alert gate script with unit tests, and optionally a GitHub Actions workflow.
- [`state-transitions`](.agents/skills/state-transitions/SKILL.md) — Derive tests from a behavior model (state or workflow), following ISTQB Certified Tester – Model-Based Testing (CT-MBT) and CTAL-TA State Transition Testing.
- [`test-pyramid-layers`](.agents/skills/test-pyramid-layers/SKILL.md) — Place tests on the pyramid and in the pipeline, following the ISTQB Certified Tester – Quality Engineering / DevOps (CT-QDO) test-layering strategy.

<!-- skills:end -->
