# Test plans

One Markdown file per feature or flow. Review each plan with the `review-scenarios` skill; only a plan it marks READY goes to `autonomous-task`.

The plan format is Step C of `.agents/skills/discover-test-scenarios/SKILL.md`, and [`example-order-checkout.md`](example-order-checkout.md) is the reference plan: that format filled in. `review-scenarios` gives any plan that differs from it the verdict NEEDS REVISION. Copy the reference plan's layout, never another plan's.

## Template

```md
# <Feature> test plan

Approved-By: <!-- `human` once a person has signed off the plan; `autonomous-task` waits for it -->

## Scope and evidence

Acceptance criteria mapped to their sources. Unavailable sources, and every unverified claim marked as an assumption.

## Reusable Entry Flow

The starting spec and page objects, the ordered steps, and the arrival assertion.

## Test data

Roles, fixtures, configuration keys, data factories and cleanup, mapped to case IDs.

## Scenario Matrix

| ID  | Scenario | Tags | Preconditions | Action | Observable assertion | Evidence or assumption | Automation status |
| --- | -------- | ---- | ------------- | ------ | -------------------- | ---------------------- | ----------------- |

## Open points

Each unresolved question, linked to the affected IDs, with a workaround or deferral.

Skipped: <layers> (out of scope)
Skills applied: discover-test-scenarios, <other skills applied>
```

Keep `example-order-checkout.md`. The QA subagents read it first and stop when it is missing, so it is protected: `npm run setup:cleanup` never removes it, and `npm run boilerplate:update` restores it if it was deleted.
