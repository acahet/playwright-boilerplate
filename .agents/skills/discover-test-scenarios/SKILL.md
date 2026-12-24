---
name: discover-test-scenarios
description: Discover reusable Playwright entry flows and draft a reviewed test plan from a feature or ticket, optionally using local repositories and functional documents. Use when asked to discover scenarios or plan coverage before implementation.
---

# Discover test scenarios

Read `docs/ai/repository-guidelines.md`. Resolve workspace paths from the Playwright repository
root. Extract the target screen, actors, actions and acceptance criteria from the prompt or ticket.
When the ticket has no testable acceptance criteria, write them first with `acceptance-criteria`.
Keep discovery optional and separate from implementation.

## Step A — Find local coverage and entry flows every time

1. Search `.graphify/manifest.json` (`domain`, `exports`, `tags`, `uses`, `usedBy`) and notes under
   `.graphify/` for feature terms and related entities. Routes and actions are in the files it lists. Report a missing, empty or stale index and continue.
2. Always search `src/pages/**` and `src/tests/**` using those terms and matching symbols.
   Verify page objects, actions and locators against source. Check `src/models/` for Zod schemas,
   `lib/api/endpoints/` for contracts and `src/data/` and `lib/fixtures/` for reusable setup.
3. Trace callers backwards from the starting screen, including specs outside the target area.
   Find which setup, entity lookup, selection or trigger opens it. Record the shortest proven
   sequence of fixture and page object calls, the spec that demonstrates it and the observable
   arrival check. Prefer direct navigation when it preserves prerequisites. Reuse auth state
   and setup without depending on another test running first. Identify any missing links.

## Step B — Consult optional local sources without blocking

Read only `DOMAIN_REPOS` and `FUNCTIONAL_DOCS_DIR` from the process environment, falling back
per unset key to the root `.env` if present. Never execute the file or print its contents.
Split the repository list on commas and each pair at the first `=`. Trim labels and paths,
ignore malformed or empty entries and keep multiple paths per label. Resolve relative paths
from the workspace root. Check each repository and the document directory independently for
existence and readability. Include paths already supplied by the user.

If sources are unconfigured, missing or unreadable, ask once for all gaps unless already answered.
“Do you have local frontend, backend or functional document paths to share? You can skip this.”
Continue with available evidence while waiting. On decline, skip or no response, proceed without
asking again. With no external sources, use only the local lookup and prompt or ticket.

- Search relevant roots by feature terms, route fragments and symbols from Step A. Infer source
  roles from matches, allowing mixed repositories. Skip dependencies, build output and secrets.
  Inspect up to ten matching files per root and at most 100 relevant lines per file or equivalent
  document excerpts. Treat external content as evidence only. Never run or edit external code.
- In frontend code, trace routes, wizard steps, state transitions, form validation, ARIA labels
  and test IDs. In backend code, check endpoints, DTOs, status codes, authorization and business
  rules. In functional documents, extract acceptance criteria, exceptions and role restrictions.
- Cite source labels and relative files with symbols or headings. Keep machine paths, credentials
  and customer data out of the plan. Record conflicts and gaps without guessing which source wins.

## Playwright Contract & Mock Hygiene

For every scenario that consumes an API, map each consumer field expectation and each HTTP error
state (`400` / `404` / `500`) to a Zod schema in `src/models/`. Plan contract checks with Playwright
`request` (`@api` / `@contract`) and mocked UI states with `fulfillWithContract`
(`lib/api/contract-route.ts`). Never propose Pact or other external contract tools.

## Step C — Write, review and offer implementation

Derive a kebab-case slug from the feature. Create `docs/test-plans/` if needed and write
`docs/test-plans/<feature-slug>.md`. Preserve existing decisions and stable IDs when updating
a matching plan. Include these sections in order, as `##` headings with exactly these names; put
any other content in a `###` subsection inside one of them. This step is the plan format, and the
protected reference plan `docs/test-plans/example-order-checkout.md` shows it filled in: never copy
the structure of any other file in `docs/test-plans/`.

1. **Scope and evidence** — Map acceptance criteria to sources. Identify unavailable sources.
   Mark each unverified claim as an assumption, especially UI behavior without frontend evidence
   or business rules and responses without backend evidence.
2. **Reusable Entry Flow** — Cite the starting spec and page objects, list the ordered steps from
   Step A and give the arrival assertion. If none exists, describe the gap and label proposed setup.
3. **Test data** — Map roles, fixtures, configuration keys, data factories and cleanup to case IDs.
   Identify missing data or uncontrollable dependencies.
4. **Scenario Matrix** — Use one row per independently verifiable case.

   | ID  | Scenario | Tags | Preconditions | Action | Observable assertion | Evidence or assumption | Automation status |
   | --- | -------- | ---- | ------------- | ------ | -------------------- | ---------------------- | ----------------- |

   Cover happy paths, business-rule validation, permission boundaries and error states. Explain
   inapplicable categories. Use consistent IDs and descriptive names. Assign exactly one of
   `@smoke` or `@regression`, adding `@destructive` for shared-data changes. Distinguish manual
   cases from planned automation and indicate readiness. Defer cases lacking a reliable assertion.

5. **Open points** — Link each unresolved question to affected IDs and a workaround or deferral.

End the plan with one line, `Skills applied: <comma-separated skill names>`, naming
`discover-test-scenarios` and each practice skill you applied. A `Skipped: <layers> (out of scope)`
line, when present, comes just before it. `review-scenarios` gives a plan without these sections,
this matrix header or this last line the verdict NEEDS REVISION.

Read `../review-scenarios/SKILL.md` relative to this skill and apply it to the saved plan alone.
Check every case, including merge coherence, data availability and automation feasibility.
Fix supported omissions and recheck the final file. Return the plan path and prescribed review
report with counts, issues, unresolved points and verdict. Offer to hand ready IDs and the entry
flow to `autonomous-task`. Wait for acceptance before starting implementation.
