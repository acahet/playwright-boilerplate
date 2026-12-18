---
name: automation-roi
description: Recommend whether and how to invest in test automation — goal, readiness, which tests to automate, return on investment, rollout, and automation metrics — following ISTQB Certified Tester – Test Automation Strategy (CT-TAS). Use when the user runs /automation-roi or $automation-roi, or asks what to automate, whether automation pays off, how to roll it out, or how to measure an automation suite. Writes the recommendation to docs/automation-decisions/ and stops for human sign-off before anything is automated.
---

# Test automation strategy

Source practice: **ISTQB Certified Tester – Test Automation Strategy (CT-TAS)** v1.0 (2024-05-03). The layer of a single test is `test-pyramid-layers`. What to test in a function is `boundary-and-risk-analysis`.

## Oracle rules (anti-hallucination)

- An input to the numbers below (manual time, run count, maintenance effort) that the user or the project's records did not give is `unknown`. List it under "Evidence still needed". Never assume it.
- A decision rests on the numbers shown, not on "automate everything".
- The skill recommends; a person decides. Nothing is automated on a recommendation alone.

## Steps

1. State what automation must improve and how it is measured: feedback time, the cost of a regression run, how often tests run, or coverage that manual testing cannot reach.
2. Check readiness. The system must be testable: stable interfaces and accessible names or test ids, test hooks, and control over data and time. There must be an environment, a framework that reports results, and people with the skills. Name what is missing. Pilot on one area before scaling; `bootstrap-repo` keeps only the layers the project uses, and `add-layer` adds one later.

| Automate when                                                                                                                                                | Keep manual when                                                                                                                                             | Only automation can                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| The oracle is exact, the run repeats, it runs on every change or build, the area is stable, it is a frequent business flow, and its steps or data are reused | The judgment is subjective (look and feel), the test needs heavy human decisions, it runs once, it waits a long real time, or the screen is being redesigned | Generate load, run for days, cover huge input combinations, or repeat across many configurations |

3. Show the numbers behind the return:
   - Savings per run = manual time - automated time - time to analyze failures.
   - Fixed investment = setup + build time per test x tests.
   - Net gain per run = savings per run - maintenance per run.
   - Break-even runs = fixed investment / net gain per run.
   - Return after N runs = (savings per run x N) / (fixed investment + maintenance per run x N).

   If the net gain per run is zero or less, the set never pays back. Do not automate it. If the planned number of runs is below the break-even runs, do not automate that set either. Here, `ci.yml` runs every non-`@destructive` test on each pull request once per browser project, so N grows with pull requests times browsers. `@destructive` tests run only when someone runs `npm run test:destructive`. Count only the runs that actually happen.

4. Automate at the interface that exposes the behavior. Hand that choice to `test-pyramid-layers`. Name the dependencies: test data, third parties to mock (with `fulfillWithContract` when the contract layer exists), and environments defined as code.
5. Roll out with owners, the coding rules in `docs/ai/repository-guidelines.md`, review of test code with `pom-reviewer`, and versioning alongside the product. Add quality gates only after the suite is stable.
6. Keep only metrics that drive a decision.

| Metric                                                          | Where to read it here                                                                    | Decision it drives                                                 |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Flaky rate: the same commit, a different result                 | `flaky` rows in the CI job summary written by `scripts/browser-summary.ts`               | Quarantine with an owner (see `test-pyramid-layers`), or fix it    |
| Failures per real defect                                        | Failed runs traced with `debug-test` and `log-test-error`                                | Many failures for one defect means the tests are coupled. Refactor |
| Run time                                                        | The duration column of the same CI summary, or the slower rows of `npm run runs:compare` | Split, parallelize, or move tests down a layer                     |
| Maintenance effort per product change                           | Spec and page-object changes per product change in the pull request                      | Fix the design of the page objects or fixtures                     |
| Functional coverage by automation, and defects automation found | Scenario Matrix automation status in `docs/test-plans/`                                  | Extend or stop automating that area                                |

The number of specs alone decides nothing. Do not report it as progress.

## Record the recommendation

7. Write `docs/automation-decisions/<topic-slug>.md` from the template in [`docs/automation-decisions/README.md`](../../../docs/automation-decisions/README.md): `Status: Proposed`, the owner (or `unknown`), an empty `Approved-By:`, the goal and measure, readiness gaps, one row per candidate set with the numbers from step 3, the recommendation for each set (automate, keep manual, or not yet), "Evidence still needed", and the metrics to watch. Update the existing file when the topic already has one, and keep its earlier decisions.

## Checkpoint — human sign-off

8. **Stop.** Show the person a short summary: each set, its break-even and recommendation, and every "Evidence still needed" item. Do not write specs, page objects or plans for a set, and do not hand it to `create-page-object` or `autonomous-task`, until the person approves explicitly in this session or the file already carries `Approved-By: human`. No answer is not approval.
9. Record the decision in the file: add `Approved-By: human` and set `Status: Approved` (or `Rejected`, with the reason). A set the person changes is recorded as they decided it, not as recommended. Skip this stop only when the user explicitly passed `--auto-approve` or said to skip approval, and say so in the result.
