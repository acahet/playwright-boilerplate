# Test plans

One Markdown file per feature or flow. Review each plan with the `review-scenarios` skill; only a plan it marks READY goes to `autonomous-task`.

## Template

```md
# <Feature> test plan

Approved-By: <!-- `human` once a person has signed off the plan; `autonomous-task` waits for it -->

## Test Basis

Requirements, user stories, specs or UI states this plan is derived from. Mark anything missing as `unknown`.

## Oracles

For each test, the expected result quoted verbatim from the test basis.

## Layer Placement

For each test, the layer (`unit-tests/`, `src/models/`, `src/tests/ui/`) and its tag (`@smoke`, `@regression`, `@destructive`).

## Evidence Still Needed

Results or inputs the test basis does not state. These never count as a pass.
```
