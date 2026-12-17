# Automation decisions

One Markdown file per topic (a feature, a regression pack, a layer). The `automation-roi` skill writes
it as a recommendation and stops; a person decides. Nothing is automated until the file carries
`Approved-By: human` and `Status: Approved`, and `autonomous-task` checks both.

## Template

```md
# <Topic> automation decision

Status: Proposed <!-- Proposed, Approved or Rejected -->
Owner: <!-- who decides on automation spend for this topic, or unknown -->
Approved-By: <!-- `human` once the owner has signed off; nothing is automated before -->

## Goal and measure

What automation must improve (feedback time, cost of a regression run, run frequency, coverage
manual testing cannot reach) and how it is measured.

## Readiness

Testability, environment, data and skills. Name what is missing.

## Candidate sets

| Set | Manual time | Automated time | Analysis time | Setup + build | Maintenance per run | Planned runs (N) | Net gain per run | Break-even runs | Recommendation |
| --- | ----------- | -------------- | ------------- | ------------- | ------------------- | ---------------- | ---------------- | --------------- | -------------- |

Recommendation: automate, keep manual, or not yet (with the reason). A set whose net gain per run is
zero or less, or whose planned runs are below break-even, is not automated.

## Evidence still needed

Inputs nobody gave (marked `unknown` above). They never count as known.

## Metrics to watch

Only metrics that drive a decision: flaky rate, failures per real defect, run time, maintenance
effort, functional coverage.

## Decision

Who decided, when, and what changed from the recommendation.
```
