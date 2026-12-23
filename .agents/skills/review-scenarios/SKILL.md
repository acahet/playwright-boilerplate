---
name: review-scenarios
description: Review test-plan documents (docs/test-plans/*.md) before implementation, checking test completeness, automation feasibility, merge correctness, missing test data, and open-point coverage. Use when the user asks to review, check, or validate a test plan or list of scenarios before automating them.
---

# Review test-plan scenarios

Use this workflow to review test-plan documents before their tests are implemented.

## Practice skills to apply first

Before approving any `docs/test-plans/*.md` for `autonomous-task`, read and apply:

- `boundary-and-risk-analysis`: is each item covered with a technique and depth that fit its risk, with oracles quoted from the plan?
- `state-transitions`: does any lifecycle or state-driven flow have a model, with its transitions and guard boundaries covered?
- `test-pyramid-layers`: is every condition placed on a layer (`unit-tests/`, `src/models/`, `src/tests/ui/`) and tagged `@smoke` / `@regression` / `@destructive` accordingly?
- `accessibility-checks`: are cases tied to actual flows and risks, static checks grouped by state and exclusions explained in the Excluded / Out of Scope line? Require a distinct risk justification for each case beyond 20 per screen.

A plan with a gap in any of these is not READY.

## Plan structure gate (check this first)

The plan format is Step C of `discover-test-scenarios`, restated below. The reference plan,
`docs/test-plans/example-order-checkout.md`, is that format filled in. It is protected:
`setup:cleanup` never removes it and `boilerplate:update` restores it, so if it is missing, stop and
report that instead of reviewing. Never use any other file in `docs/test-plans/` as a template.

1. After the `#` title and header lines such as `Approved-By:`, the plan's `##` headings are exactly
   these five, in this order (put any other content, such as "Human review required", in a `###`
   subsection inside one of them):
   1. `## Scope and evidence`
   2. `## Reusable Entry Flow`
   3. `## Test data`
   4. `## Scenario Matrix`
   5. `## Open points`
2. The Scenario Matrix header is exactly:

   | ID  | Scenario | Tags | Preconditions | Action | Observable assertion | Evidence or assumption | Automation status |
   | --- | -------- | ---- | ------------- | ------ | -------------------- | ---------------------- | ----------------- |

3. The plan's last line is `Skills applied: <comma-separated skill names>` and names
   `discover-test-scenarios`. A `Skipped: <layers> (out of scope)` line, when present, comes just
   before it.

A plan that breaks any of these gets the verdict **NEEDS REVISION**, whatever else it gets right. List
each breach under "Issues found" with the Test ID `PLAN`, then run the per-test checks below
anyway, so the author can fix everything in one pass.

## Oracle rules (anti-hallucination)

- Mark any input the plan does not give (user, data, limit, expected result) as `unknown`. Never fill it in from general knowledge.
- Quote every oracle verbatim from the plan or its test basis. A test whose result cannot be quoted is flagged under Completeness.
- A result the plan does not state goes under **Evidence still needed** in the report. It never counts as a pass or makes a test ready.

## Layer scope (decide this first)

Review only the test types the project uses, so the report is not flooded with layers nobody selected.

1. **Per-run scope wins.** If the user's prompt names a scope (for example "review only ui and a11y" or "only e2e"), use exactly that. Treat `e2e` as `ui`.
2. **Otherwise read `config/project-profile.json`** and use its `"layers"` array (for example `["ui", "a11y"]`).
3. **If the file is missing or `"layers"` is unset**, ask the user which test types to include (`ui`, `api`, `contract`, `a11y`, `mobile`, `db`, `zap-passive`, `zap-active`) with `ask_user` before reviewing. Do not assume.
4. Audit only tests, checks and findings that belong to the in-scope layers. For every layer left out, do not write a section: end the report with a single line, `Skipped: <layers> (out of scope)`. For example, check 6 (contract and mock hygiene) runs only when `contract` or `ui` is in scope, and the accessibility practice check only when `a11y` is.

## Existing-Test Audit Mode

Use this mode when the user says tests already exist for a layer (for example "audit my existing a11y tests against the docs and FE repo"). It is a gap audit, not a rewrite.

1. **Read the existing test file(s) for that layer first.** Never propose rewriting tests that pass.
2. **Cross-check them** against `docs/functional-analysis/md/` and the frontend repo (the path in `FRONTEND_REPO_DIR` or `DOMAIN_REPOS`; agents cannot read `.env`, so ask the user for the path if it is not given), or `graphify-out/` when no frontend repo is available.
3. **Output only a compact Delta Table**, with no per-test narrative and no full report sections:

   | Status                            | Doc/FE Requirement | Existing Test / File | Minimal Action Needed |
   | --------------------------------- | ------------------ | -------------------- | --------------------- |
   | `Covered` / `Missing` / `Drifted` |                    |                      |                       |

   Quote the requirement and name the file. `Covered` rows may be summarised as a count. End the
   output with the `Skills applied:` line, as in the full report.

4. **Pause for human approval.** Only after the human approves does the Automator (`test-writer`) apply the `Missing` and `Drifted` rows, using `Edit` for targeted changes, never `Write` over an existing file.

## Scope

Review the plan file(s) the user names. If none is named, review every file matching
`docs/test-plans/*.md`; if that folder doesn't exist, ask the user where the plans live. Read each
plan fully before reporting — do not summarize from memory. For each plan, analyze every test
listed.

## What to check per test

1. **Completeness** — Does the test have a clear precondition, action, and assertion? Flag any test
   where the expected result is vague (e.g., "N results", "correct record") without a concrete
   assertion strategy.
2. **Automation feasibility** — Flag tests that are hard to automate reliably:
   - Depend on external state that cannot be controlled (e.g., "the last 5 recently viewed items",
     "a delay of N seconds still to be defined").
   - Require a one-time user state (e.g., a user that has never logged in).
   - Depend on pages, URLs or features marked as not yet available.
   - Require third-party systems (email, SMS, payment) with no test double or sandbox.
3. **Merge correctness** — For merged tests (shown as "TC3 + TC11" or similar), verify the merge is
   coherent: the combined steps don't create ambiguous test scope or conflate independent
   assertions.
4. **Missing test data** — Identify any test that needs data or users not listed in the plan's test
   data section, or not available through the configuration in `src/config/`.
5. **Open points coverage** — For each open point listed in the plan, identify which tests are
   blocked by it and confirm those tests are either deferred or have a workaround noted.
6. **Playwright Contract & Mock Hygiene** — Are consumer field expectations and HTTP error states
   (`400` / `404` / `500`) each mapped to a Zod schema in `src/models/`? Are mocked UI states planned
   through `fulfillWithContract` and contract checks through Playwright `request`? Flag any plan
   that relies on unvalidated mock literals or names Pact or another external contract tool.
7. **Naming consistency** — Check that test IDs follow the plan's own naming convention and that
   test names describe the scenario clearly.

## 5-Vector Drift Checklist

Audit in-scope plans and existing code wherever evidence is available. Report each finding by
vector and test ID under **Issues found**, or as a **Drifted** row in an existing-test audit.

- **Selector** — Flag raw locators in specs, brittle CSS, XPath and selectors unverified against the live UI or frontend source.
- **Data** — Flag hardcoded credentials or PII and stale mock payloads that violate the current Zod contract.
- **Import** — Flag specs importing `test` or `expect` from `@playwright/test` instead of `@fixtures/base`, circular helper imports and unused helpers.
- **Assertion** — Flag `toBeVisible()` or `200 OK` alone when the check could pass while the linked `BR-xx` rule fails. Identify the observable result that proves the rule.
- **Structure** — Flag logic inside specs and step sequences repeated more than three times that belong in a page object or helper.

## Output format

For each plan file, produce a structured report:

```markdown
## Review: <filename>

### Summary

- Total manual test cases: X
- Total automated tests: Y
- Tests ready to implement: Z
- Tests blocked / deferred: W

### Issues found

| Test ID | Issue type | Description | Suggestion |
| ------- | ---------- | ----------- | ---------- |

### Open points still unresolved

List any open point from the plan that has no workaround and blocks one or more tests.

### Evidence still needed

List every unstated result, `unknown` input, or oracle you could not quote, with the proposed wording.

### Verdict

READY / NEEDS ATTENTION / BLOCKED / NEEDS REVISION

Only a READY verdict lets `autonomous-task` implement the plan.

Skipped: <out-of-scope layers> (out of scope)
Skills applied: <comma-separated skill names>
```

NEEDS REVISION means the plan breaks the structure gate and goes back to `discover-test-scenarios`
to be redrafted. End every review, including a Delta Table, with the `Skills applied:` line, naming
`review-scenarios` and each practice skill you applied.

## Checkpoint 1 — human sign-off (plan and oracles)

A READY verdict is not approval. After the report, **stop** and show the human a concise summary:
the scenarios, the layer and tag of each, and every `Evidence still needed` / `unknown` item. Do not
hand the plan to `autonomous-task` until the human approves it explicitly, or the plan header already
carries `Approved-By: human`. Record the approval by adding that line to the plan header. Skip this
stop only when the user explicitly passed `--auto-approve` or said to skip approval.

If no issues are found for a plan, state "No issues found — plan is ready for implementation."
