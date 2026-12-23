---
name: test-pyramid-layers
description: Place tests on the pyramid and in the pipeline, following the ISTQB Certified Tester – Quality Engineering / DevOps (CT-QDO) test-layering strategy. Use when the user runs /test-pyramid-layers or $test-pyramid-layers, or asks where a test should run, which layer a test belongs on, or how quality fits CI, delivery, or release. Whether automation pays off is automation-roi.
---

# Pyramid and pipeline

Source practice: **ISTQB Certified Tester – Quality Engineering / DevOps (CT-QDO)** v1.0 (2026-04-17) test-layering strategy. Choose what to test with `boundary-and-risk-analysis` first. Decide whether automating a set pays off with `automation-roi`.

## Layers in this repository

| Layer below                | Where it lives here                                                                                                                                 | How it runs                                                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit                       | `unit-tests/<area>/*.test.ts` (pure logic only: parsers, classifiers, report builders, guideline rules)                                             | `node:test` + `node:assert/strict`, `npm run test:unit` locally and in CI                                                                                                                  |
| API or integration         | Contract checks against `src/models/<domain>/` Zod schemas, endpoints in `lib/api/endpoints/<domain>.ts`, constants from `lib/api/api-constants.ts` | Playwright request tests in CI; never loosen a schema to pass                                                                                                                              |
| Screen check or end-to-end | `src/tests/ui/<domain>/*.spec.ts` through the page objects in `src/pages/`                                                                          | One suite tag per test: `@smoke` (fast, on the pull request) or `@regression`; add `@destructive` when it changes shared data. `npm run test:smoke`, `test:regression`, `test:destructive` |
| Exploratory                | A charter, not a spec                                                                                                                               | Findings become a new condition, placed on a layer above                                                                                                                                   |

`@destructive` tests are skipped by `npm test` and run on their own through `npm run test:destructive`.
Whatever the layer, the oracle placement rules above decide it; this table only says where each
layer is implemented here.

If the service exposes the behavior, keep the API row. Do not apply the lowest-layer rule to leave that behavior on unit. Otherwise put the condition on the lowest layer where it is shown to be implemented and a failure can be seen. If that layer has not been shown, leave the condition unplaced and name the missing evidence. Do not choose a layer because it is the only one visible, and do not use the exploratory row. If the shown layer cannot be run, say so and do not move the condition. A value, validation, or state change quoted from a page is not a display condition and stays unplaced unless a shown code location or an accepted service contract places it. A screen check is allowed only for a separate basis statement that the user must read that display, and it does not place the rule. A service response that is not in the basis does not show the layer, and it is not a reason to choose the screen. Do not assign a screen-only rule to a unit test.

| Condition                                                                                  | Layer                                |
| ------------------------------------------------------------------------------------------ | ------------------------------------ |
| A rule or calculation that exists as code and is not exposed by a service                  | Unit                                 |
| A state change, validation, or contract the service exposes                                | API or integration, in CI            |
| The implementing layer has not been shown                                                  | Unplaced. Name the missing evidence. |
| A display the basis says the user must read, or a behavior shown to exist only on a screen | The screen check that can show it    |
| A distinct user journey                                                                    | One end-to-end test for that journey |
| Behavior the basis does not specify                                                        | Exploratory session with a charter   |

## Unit test value

Apply **Behavior Over Coverage** and the **Break-It Check** in the Unit tests section of
`docs/ai/repository-guidelines.md` to every proposed or existing unit test. Name a realistic defect
and the assertion that catches it. Never add cases just to meet a coverage target. If a case
would survive the defect, recommend strengthening or deleting it. Use `review-branch` for changed
tests or pass a file or folder for a read-only audit. Get explicit human confirmation before
editing or deleting any existing unit test.

## Contract checks and mock drift (Playwright-native)

All consumer contract verification uses Playwright `APIRequestContext` (`@api` / `@contract`) plus Zod schemas in `src/models/`. Mocked UI states use `fulfillWithContract(route, schema, payload, status?)` from `lib/api/contract-route.ts`, which runs `schema.parse(payload)` before `route.fulfill(...)`. Never introduce Pact or any third-party contract framework. Define consumer schemas with `.passthrough()` so extra provider fields do not break tests, while renamed, missing or mistyped consumer fields fail immediately.

### Audit Existing Tests for Contract & Mock Improvements

1. Flag raw `page.route()` mocks that use unvalidated JSON literals instead of `fulfillWithContract` / Zod schemas.
2. Flag API specs that only assert `expect(res.ok()).toBeTruthy()` or `status()` without parsing the JSON body through a consumer Zod schema.
3. Flag slow, multi-step UI E2E tests that only verify API field mapping or integration. Recommend a fast Playwright `request` schema check plus a schema-validated UI route mock.

## Pull request subset and flaky tests

On the pull request, run the regression subset the change can affect. Run the full suite before release. Here, `ci.yml` runs every non-`@destructive` test (`npm run test:ci`) on each pull request; when that becomes too slow for feedback, keep `@smoke` plus the specs of the changed domain on the pull request and move the rest of `@regression` to the pre-release run. Do not drop a layer to save time.

A test that passes and fails on the same commit is flaky. CI retries twice, so a pass on retry is a flaky result, not a pass. Quarantine the test with `test.fixme()` and an annotation `{ type: 'quarantine', description: '<owner>, until <YYYY-MM-DD>' }`, track how often it happens, and do not count its pass. Find and fix the cause with `debug-test`; a quarantine past its date is a defect in the suite.

Manual tests do not repeat the automated ones. An API check of behavior the service exposes is not a repeat of a unit test. Fast checks run on the pull request. Slow or environment-heavy checks run on the build that can host them.

Test data is generated or masked, and versioned with the tests. The environment matches the contract under test. The report names the build, what ran, what failed, and what was not run. A green run is not a pass when it used shared mutable data, ran on an environment that does not match, or skipped the risky layer.

For a release, state the telemetry that must stay in bounds and how to undo the change. A feature toggle needs a kill switch.

DORA numbers (deploy frequency, lead time, change fail rate, time to restore) describe the delivery system. They are not test cases. Mention them only when the user asks if delivery is healthy.
