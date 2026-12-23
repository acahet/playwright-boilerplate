# Repository guidelines

This repository is a reusable Playwright test template. Keep project URLs, credentials, customer
data and integrations out of the template. Use dummy values and environment configuration.

## Constitution

Quick-reference floor for every change; the sections below hold the detail. Rows marked with a
hook id are enforced by the shared rule table in `scripts/guideline-rules.mjs`.
`npm run guidelines:check` checks all tracked files in CI; the Husky pre-commit hook checks
staged index content. Claude Code also checks proposed writes through its PreToolUse hook, and
`review-branch` uses the same rules. Enforcement applies to every contributor, regardless of
editor or assistant. Only rules checkable with near-zero false positives are automated, so an
unmarked row is still binding. Specs that already broke a rule when it was introduced are listed in
`KNOWN_VIOLATIONS` there: that list only shrinks, and fixing one of those specs means removing it
from the list. When adopting the template, extend these tables with the project's own conventions.

### MUST

<!-- prettier-ignore -->
| Rule | Requirement |
| --- | --- |
| **Page objects** | Specs interact with the app only through `<Name>Page` → `Actions` / `Locators`; no raw `page.click()` / `page.locator()` in specs, and no locator built in a spec at all, not even chained off a page object locator (`examplePage.on.table.getByText(...)`): add a named locator to `<Name>Locators.ts` and use it only inside `expect(...)` or pass it to an action. Hook: `no-inline-locator-in-spec`. |
| **Fixtures** | Specs and setup files import `test` / `expect` from `@fixtures/base`, never from `@playwright/test`; type-only imports are fine. Hook: `no-playwright-test-in-spec`. |
| **Path aliases** | Node tooling uses `#scripts/*` across folders. Playwright imports outside the current folder use the `tsconfig.json` aliases (`@lib`, `@fixtures`, `@pages`, `@config`, `@shared`), including in `playwright.config.ts`; relative imports are only for same-folder siblings (`./x`). Lint: `no-restricted-imports`. |
| **Endpoints** | API paths live in `lib/api/endpoints/<domain>.ts` with a shared `BASE`. Hook: `no-hardcoded-api-path`. |
| **Constants** | HTTP methods and statuses come from `lib/api/api-constants.ts`; URLs and credentials from validated environment configuration. |
| **Schemas** | API responses are validated with Zod schemas under `src/models/<domain>/`, faithful to the contract and documented with endpoint and example. Hook: `schema-missing-jsdoc`. |
| **Test data** | Specs declare no test data: inputs and expected values (emails, codes, IDs, names, UI copy) live in `src/data/<domain>.data.ts` and are imported through `@data/*`. Users, URLs and settings come from `src/config/`. Hooks: `no-email-literal-in-spec` (email addresses), `no-string-constant-in-spec` (module-level string constants); the rest is checked in review. |
| **Reuse first** | Reuse existing fixtures, page objects, helpers, constants, and test data before adding new ones. A data value already present in a `<domain>.data.ts` is reused, not copied under a new key; when a second spec needs it, rename its key to a neutral, spec-agnostic name and point both specs at it. |
| **Test tags** | Every test in a UI spec carries exactly one suite tag through Playwright's options, `test('title', { tag: '@smoke' }, ...)` or `{ tag: '@regression' }`, and optionally `'@destructive'` (`{ tag: ['@regression', '@destructive'] }`) when it changes shared data. `npm test` and the per-browser scripts skip `@destructive`; `npm run test:smoke`, `test:regression` and `test:destructive` run one tag through `scripts/run-suite.mjs`, which filters only the spec projects so the auth setup still runs (a CLI `--grep` would filter it out). Hook: `spec-missing-suite-tag`. |
| **Exact Playwright pin** | `@playwright/test` is pinned to an exact version (no `^` or `~`) and the CI image tag in `.github/workflows/ci.yml` equals it; test a new version first, then bump both in one PR (`npm run playwright:image:check`). |
| **Auth reuse** | Specs reuse the storage state saved by the setup project; only login specs log in inline. |
| **Close review gaps** | When a review (human or AI) flags a violation that the rules or hooks let through, the same change also closes the gap: tighten the matching Constitution row or section, or add a new one, and add a rule to `scripts/guideline-rules.mjs` (with a case in `unit-tests/guidelines/`) when it can be checked mechanically with near-zero false positives (existing offenders go in `KNOWN_VIOLATIONS`). If a rule only states the requirement, the next review will just flag the same thing again. |
| **Verification** | Changed code passes `npm run type:check`, `npm run lint`, `npm run format:check`, and `npm run test:unit`, and affected specs are run before the work is called done. |
| **CI parallelism** | Run independent checks and browser projects in parallel in `.github/workflows/ci.yml`. Only sequence work that depends on an earlier result. Disable matrix fail-fast so each check can report its result. |
| **Unit test value** | Apply [Behavior Over Coverage](#unit-tests) and the Break-It Check to every new or changed unit test and during periodic audits. |

### SHOULD

<!-- prettier-ignore -->
| Rule | Recommendation |
| --- | --- |
| **Locators** | Prefer `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId` over CSS. |
| **Direct navigation** | Navigate straight to the page under test instead of clicking through the UI to reach it. |
| **Steps** | Group spec flows in `test.step()` so reports read as a sequence of user actions. |
| **Why-comments** | Keep comments that explain a workaround, gotcha, or non-obvious decision. |
| **Unit tests** | Cover pure helper and report logic (parsers, classifiers, report builders, the guideline rules) with a `*.test.ts` (or `*.test.mjs` for JavaScript guards) in `unit-tests/<area>/`, using `node:test` + `node:assert/strict`. A script that runs `main()` on import keeps its testable logic in a separate module. `npm run test:unit` runs them locally and in CI. |

### WON'T

<!-- prettier-ignore -->
| Rule | Violation |
| --- | --- |
| **No hard waits** | Never `waitForTimeout()`; wait on a condition (web-first assertion, `waitForResponse`, `toPass`). Hook: `no-hard-wait`. |
| **No XPath** | Never XPath selectors in pages or specs. Hook: `no-xpath`. |
| **No focused tests** | Never commit `test.only` / `describe.only`. Hook: `no-focused-test`. |
| **No unexplained soft assertions** | `expect.soft` is allowed only with a `// Soft: <reason>` comment right above saying why the test must go on if it fails. Otherwise it's a hard `expect`. Hook: `no-unexplained-soft-assertion`. |
| **No fixtures in specs** | Never `test.extend` inside a spec; fixtures live in `lib/fixtures/`. Hook: `no-fixture-in-spec`. |
| **No secrets or client data** | Never commit credentials, auth artifacts, project URLs, or customer data. |
| **No self-edited guards** | An agent never edits the files that enforce these rules: `.claude/scripts/**`, `.claude/settings.json`, `scripts/guideline-rules.mjs`, `scripts/check-guidelines.mjs` and `.husky/**`. The Claude Code hook blocks such writes; a human makes the change, or relaunches the agent with `ALLOW_GUARD_EDITS=1` set outside it. |
| **No loosened contracts** | Never loosen a schema or expected status to make a test green; record the discrepancy and link its issue. |

## Node tooling

Prefer TypeScript for substantial scripts and their unit tests. Keep small launchers, JavaScript
guards and tool configuration in JavaScript where conversion adds no useful type checks.
Node runs the tooling directly. Use erasable syntax, type-only imports and explicit extensions.
Use the package import `#scripts/*` across folders because Node does not resolve tsconfig aliases.
Keep checks that run before `npm ci` free of runtime dependencies. Run `npm run type:check` to check
both Playwright and the Node tooling.

## File naming

`eslint-plugin-check-file` enforces file and folder names (`npm run lint`); identifier naming stays
in `eslint-rules/name-convention.js`, so the two do not overlap.

- `src/pages/**`: PascalCase `<Name>Locators.ts`, `<Name>Actions.ts` or `<Name>Page.ts`.
- `src/data/**`: kebab-case `<domain>.data.ts`.
- `src/tests/**`: kebab-case `<name>.spec.ts`, or `<name>.ui.setup.ts` for setup projects.
- `lib/fixtures/*`: kebab-case; every folder under `src/` and `lib/` is kebab-case.

## Unit tests

**Behavior Over Coverage.** Never write or retain unit tests solely to raise line or branch
coverage, including a SonarQube percentage. Apply this rule to new tests, PR changes and periodic
audits of existing tests. Each test must protect an observable result, state change or failure.

**Break-It Check.** Ask for every test, “If I changed a condition (`>` to `>=`), flipped a boolean,
or returned the wrong constant in the implementation, would this test actually fail?” Pick a
plausible defect relevant to the behavior and name the assertion that would catch it. For example,
if a fee applies only above 100, assert the fee is zero at exactly 100. That case catches `>=`.

Reject these patterns in both review modes.

- **Weak Assertion** — No meaningful assertion, or only `toBeDefined()`, `toBeTruthy()`,
  `not.toThrow()`, `assert.ok()` or `assert.doesNotThrow()` when a concrete value, shape or error
  message is available. A guard followed by a precise assertion is fine.
- **Mirror** — Repeating the implementation formula inside `expect` or the expected argument of
  `assert.equal`. Derive the expected result independently from the requirement or a worked example.
- **Over-Mocked** — Replacing the logic under test and asserting only mock wiring. Isolate external
  dependencies and exercise the real decision or transformation.
- **Trivial** — Testing only a pass-through, constant or pure type definition with no runtime behavior.

If the test would stay green, strengthen it or delete it when it protects no distinct behavior.
Reviewers recommend changes only. Never edit or delete an existing unit test without explicit
human confirmation for that change.

## Commit-time traceability

Draft specs without waiting for metadata. When refactoring or preparing a commit, preserve references
and add a known one from context. Never invent IDs. Ask for missing references at commit preparation.
Husky runs lint-staged on the Git index. Each staged `*.spec.ts` needs one reference per file.
Use a numeric Playwright tag on `test` or `test.describe` (for example
`{ tag: ['@smoke', '@BR-12'] }`) or a standalone header comment before imports such as
`// @TC-34`, `// Ticket: APP-123` or `// Ticket: https://tracker.example/issues/123`.
Keep existing suite tags. Ordinary lint and PreToolUse do not enforce traceability.

## Generated test data

Generate values with `@faker-js/faker` only inside `src/data/<domain>.data.ts` (a typed factory such
as `buildDisplayName()`); specs call the factory and never import faker. Output is seeded: the default
seed is fixed, and `TEST_DATA_SEED=<number>` replays another sequence. The sequence is per worker
and follows call order, so each test generates and uses its own value and never relies on a value
another test produced. Constrain generated values to what the UI accepts (e.g. letters and one
space) so they cannot make a test flaky.

## Structure

- `lib/fixtures/`: shared fixture modules composed with `mergeTests()`.
- `lib/auth/`: storage-state paths and setup helpers.
- `lib/api/`: HTTP constants and `fulfillWithContract` (`contract-route.ts`), which validates `page.route()` mocks against consumer Zod schemas (use `.passthrough()`). No Pact or external contract tools.
- `lib/reporting/`: failure classifications (`FAILURE_REASONS`) and their types.
- `src/config/schemas/`: Zod-validated environment and user configuration.
- `src/config/environments/`: parsed runtime configuration.
- `src/data/`: test data, one `<domain>.data.ts` per domain.
- `src/pages/<domain>/`: page objects.
- `src/tests/setup/`: browser-specific authentication setup.
- `src/tests/ui/<domain>/`: UI specifications.
- `unit-tests/<area>/`: `node:test` unit tests for pure logic (`npm run test:unit`).

## Page objects and fixtures

Use `<Name>Locators.ts` for locator declarations, `<Name>Actions.ts` for interactions, and
`<Name>Page.ts` to compose both. Define every selector in `Locators.ts`, including selectors
derived from another locator with `.locator()` or `getByRole()`; `Actions.ts` consumes those named
locators instead of defining additional selectors. Specs assert through the page object. Prefer accessible roles
and labels. Include success, error and validation locators for forms; include loading and empty
states when the application has them. The synchronous local demo has no loading state.

Reuse shared helpers and fixtures. Never declare `test.extend()` in specs. Use test-scoped page
objects and option fixtures for configurable behavior. Add worker-scoped resources only when they
can safely be shared; use `use()` with `try/finally` for resources needing cleanup. Auto fixtures
run for every matching test, so add them only for universally required behavior.

## Authentication

Setup projects authenticate and assert the final UI before saving state. Dependent projects reuse
that state. Keep auth artifacts ignored, use separate files for concurrent setup projects, and never
commit credentials. Use web-first assertions and observable application state, not arbitrary sleeps.
The demo login stores a display name in localStorage and must be replaced for a real application.

## API coverage

Add domain endpoints under `lib/api/endpoints/` using one shared `BASE` per domain. GET and PATCH
at the same path share a key; dynamic paths use functions. Extend HTTP types before constants.
Add response schemas under `src/models/<domain>/` and document their endpoint and an example.
Required fields are not optional; nullable fields use `.nullable()`. Export schemas and inferred
types. Add aliases and barrel exports when introducing those directories. Do not loosen contracts
to hide application defects. Record the discrepancy and link its tracking issue.

## Flaky-test quarantine

1. Reproduce the failure with retries disabled.
2. Find the root cause using the trace, test data and environment.
3. Fix the cause without weakening assertions. Repeat the affected test with `--repeat-each=5 --retries=0`.
4. Only if the test cannot be stabilized now, quarantine that test with a real owner, expiry and issue.
   Keep its assertions and suite tag. Report the coverage gap until the owner fixes and re-enables it.

Never hide a failure with a silent `test.skip`, more retries or a longer timeout. CI retries once,
local runs never retry by default. A pass on retry is flaky. Use this pattern inside a spec,
replacing the placeholders and retaining the original test body.

```ts
test(
  'cart badge updates',
  {
    tag: '@regression',
    annotation: {
      type: 'quarantine',
      description: 'owner=@handle; until=YYYY-MM-DD; issue=#123',
    },
  },
  async ({ cartPage }) => {
    test.fixme(true, 'Flaky: a stale cart response overwrites the updated count');
    // Keep the original actions and assertions here.
  }
);
```

`npm run guidelines:check` checks tracked `src/tests/**/*.spec.ts` files. Husky runs the same
quarantine check on staged specs via lint-staged. Every `test.skip` or `test.fixme` needs its own
inline test annotation, even for conditional skips. ESLint still prohibits `test.skip`, so use
`test.fixme` for quarantine. Use a real calendar date (valid through that UTC day) and an issue
number, ticket key or HTTP(S) issue URL. Remove both the modifier and annotation after fixing
the cause and verify the restored test repeatedly.

## Verification

Before submitting changes, run type checking, lint (`npm run lint:fix` fixes what it can), formatting, unit tests and relevant browser tests (`npm run test:changed` runs only specs changed since the last commit). Never
add fixture logic or raw UI interactions to specs merely to make a test pass. Search both symbolic
and raw values before renaming enums or data constants.
