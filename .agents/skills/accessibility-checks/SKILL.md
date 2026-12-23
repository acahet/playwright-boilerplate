---
name: accessibility-checks
description: Check a screen (WCAG 2.1/2.2 AA and ISTQB CT-DAT), component, or story for barriers a person hits, and read or draft the project's ACCESSIBILITY.md. Use when the user runs /accessibility-checks or $accessibility-checks, or asks about accessibility, keyboard use, a screen reader, WCAG, a diagram, a chart, silent media, a television, or an accessibility statement.
---

# Accessibility of the change

Source practice: WCAG 2.1/2.2 AA and **ISTQB Certified Tester – Digital Accessibility Testing (CT-DAT)** v1.0 (2026-10-30). In this repository, prefer the accessible locators the Constitution already asks for (`getByRole`, `getByLabel`) and assert names, roles and states through the page object. Hand coverage depth to `boundary-and-risk-analysis`. Hand the layer of an automated check to `test-pyramid-layers`.

GitHub recognizes `ACCESSIBILITY.md` in `.github/`, the repository root, then `docs/`, and an organization `.github` repository can supply one. That file is the project record. It is not a conformance claim by itself.

1. Read that file when it exists. Its in-scope experiences, target, supported environments, and known limitations are the basis. If it does not exist, do not invent a WCAG version, level, or claim.
2. Start with the task a person needs to complete. Trace it through `docs/functional-analysis/md/`, relevant `BR-xx` rules and the actual UI or frontend source. Identify the components and reachable states in scope, even if the whole feature is one form, table or modal.
3. Rank barriers by impact and likelihood. Prioritize blocked completion, missed changes and recovery from errors. For each scenario cite the flow, component or rule, the action and the observable outcome. For stories include the relevant outcome in acceptance criteria.
4. Map risks to applicable WCAG criteria only after discovery. Never enumerate every criterion or generate tests for absent features. Exclude unsupported categories such as video, animation, flashing, gestures or orientation restrictions only when evidence confirms they do not apply. Put unknowns under **Evidence still needed**.

## Plan by view and interaction

Aim for **8–15 accessibility scenarios** per form or feature, counting scans and manual checks together. Use fewer when risks are limited. For each case beyond 20 on one screen, document the distinct user impact and why existing coverage cannot catch it, or merge it into the relevant scan or behavioral scenario. Never drop a critical risk to meet the target.

### Group static checks

Plan **1–2 `@axe-core/playwright` scans** per view, once on initial load and once after validation or an error if that state changes the rendered content. Reuse the scan for equivalent states. Group labels, contrast, ARIA roles, heading hierarchy and duplicate IDs in the same pass. Use `makeAxeBuilder().analyze()` with the project's configured tags. Never create one test per rule. Record checks outside the enabled rules or requiring human judgment as unverified. A clean scan establishes neither usability nor conformance.

### Select behavior from the actual flow

Add targeted Playwright or manual scenarios only for interactions the feature implements. Combine related assertions in one journey. Use page-object locators and the relevant helpers from `@lib/a11y/functional-checks` when installed.

- **Keyboard completion.** Use `assertKeyboardFlow` for reachability, then complete the task by keyboard alone. Check logical Tab order, visible focus, no traps and successful submission. Exercise widget keys only for widgets present.
- **Focus changes.** For a modal or drawer, verify entry, dismissal and focus return. For a validation summary, follow the link to the affected field and verify focus.
- **Error recovery and announcements.** Trigger a representative failure, check the field-specific message and recovery hint, correct it and retry. Verify the invalid state and message association (for example `aria-invalid` and `aria-describedby`). For dynamic feedback, check the relevant `role="alert"` or `aria-live` update. Confirm actual speech manually with a screen reader.
- **Conditional fields.** When a `BR-xx` rule reveals a field, check that it becomes named and keyboard reachable. Reverse the condition and verify the hidden control leaves the tab order and no longer blocks submission.

For example, if a rule reveals a required tax field, combine reveal, invalid submission, correction and resubmission in one journey. Reuse the validation scan across similar errors. If layout threatens access to the primary action, use `assertReflowAndActionable(page, cta, testInfo)` at 320px on desktop only. For repeated actions with ambiguous names, consider `assertDistinctAccessibleNames`.

### Close the plan

End the accessibility plan with one **Excluded / Out of Scope** line naming skipped categories and why. In a shared test plan place it at the end of `## Open points` before the layer and skills footer. Use only confirmed exclusions, or write "none identified".

> **Excluded / Out of Scope** — Skipped: media/captions, touch gestures, flashing content — not present on this screen.

## Audit existing accessibility tests

Before proposing new tests, inventory existing `@a11y`, axe and accessibility specs and related UI assertions. Compare their actual coverage to the scoped flows above using the functional documents, frontend and available `graphify-out/` evidence. Name missing sources. Flag scan-only coverage when it misses a specific interaction risk. Never demand unrelated checks or expand the sample to unrelated screens.

Report the flow and source, existing spec, remaining barrier, affected user and smallest proposed change. Use the Delta Table for existing-test reviews. Wait for human sign-off before editing specs. Preserve existing page objects and tags.

## Evidence and accessibility statements

Record evaluated scope, date, method and evaluator. Name the assistive technology, browser, operating system and versions actually used. Do not extrapolate to other environments. For relevant media or diagrams, have a person who can perceive the source verify captions or generated descriptions. For end-user sessions obtain consent, pay participants fairly and allow their own setup.

When asked to draft `ACCESSIBILITY.md`, include the scope, target, responsibilities, supported environments, owner and a way to report barriers without disclosing a disability or providing recordings. For known limitations name the blocked task, workaround and tracked fix. Make only claims supported by evaluation evidence.
