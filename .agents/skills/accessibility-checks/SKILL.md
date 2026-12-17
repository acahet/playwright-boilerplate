---
name: accessibility-checks
description: Check a screen (WCAG 2.1/2.2 AA and ISTQB CT-DAT), component, or story for barriers a person hits, and read or draft the project's ACCESSIBILITY.md. Use when the user runs /accessibility-checks or $accessibility-checks, or asks about accessibility, keyboard use, a screen reader, WCAG, a diagram, a chart, silent media, a television, or an accessibility statement.
---

# Accessibility of the change

Source practice: WCAG 2.1/2.2 AA and **ISTQB Certified Tester – Digital Accessibility Testing (CT-DAT)** v1.0 (2026-10-30). In this repository, prefer the accessible locators the Constitution already asks for (`getByRole`, `getByLabel`) and assert names, roles and states through the page object. Hand coverage depth to `boundary-and-risk-analysis`. Hand the layer of an automated check to `test-pyramid-layers`.

GitHub recognizes `ACCESSIBILITY.md` in `.github/`, the repository root, then `docs/`, and an organization `.github` repository can supply one. That file is the project record. It is not a conformance claim by itself.

1. Read that file when it exists. Its in-scope experiences, target, supported environments, and known limitations are the basis. If it does not exist, do not invent a WCAG version, level, or claim.
2. Name the surface. Check only what that surface can violate.
3. Use the platform element that already exposes the role, name, and state. Add ARIA only for state that element cannot express.
4. A named WCAG version and level is a target. The evaluation record is the evaluated scope, date, method, and evaluator.
5. A generated name or description counts only after a person who can perceive the source confirms the facts.

| Barrier on the surface in scope | What fails                                                                                                                                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Control                         | No accessible name. This fails even when the basis states no words                                                                                                                                              |
| Control wording                 | The accessible name does not match words the basis states. When the basis states no words, the wording goes under Evidence still needed and does not count as a pass                                            |
| Visual structure                | A heading, list, table, or group is not in the accessibility tree, or heading levels skip or invert                                                                                                             |
| Item action                     | What looks like the way into an item has no role, no name, and no destination                                                                                                                                   |
| Page                            | More than one main or h1, no h1, or a title that does not name the page. On a page with repeated navigation, the skip link is missing, stays hidden when focused, or does not move focus to its target          |
| Platform preference             | Motion or color ignores a preference the platform already exposes, such as reduced motion or color scheme                                                                                                       |
| Chart                           | Numbers shown as a chart have no data table, or the caption does not state the question and what was omitted                                                                                                    |
| Television or living-room       | A desktop pass is counted as coverage. The screen does not say where the person is and what to do when it opens, the key layout is unfamiliar, the device is not named, or voice input stands in for the remote |
| Focus                           | Focus is not visible, or keyboard focus cannot enter and leave                                                                                                                                                  |
| Focus after a change            | A dialog closes or the view updates, and focus is lost or jumps to the top                                                                                                                                      |
| Status message                  | A change that happens without reloading the page, such as an item added or a form saved, is shown but not announced                                                                                             |
| Zoom and reflow                 | At the zoom level the basis names, content overlaps, disappears, or needs horizontal scrolling                                                                                                                  |
| Loading                         | A wait is only an animation. It has no text name, and nothing announces when the wait starts or ends                                                                                                            |
| Custom widget                   | It does not use the keys of the platform control it imitates, and those keys are not stated beside it                                                                                                           |
| Language                        | The page has no language, or a passage in another language has no language of its own                                                                                                                           |
| Chosen item                     | In a set of options or steps, the chosen one is shown only by color or weight, or it cannot be reached from the keyboard                                                                                        |
| Visible label                   | The accessible name leaves out the visible text. Where that text is a short code, the name keeps the code and adds the fuller name in its own language                                                          |
| Non-text                        | An image, diagram, graph, or silent clip has no factual text for each part that carries information: its name, status, and relation                                                                             |
| Instructions                    | The only cue is a color, shape, or position                                                                                                                                                                     |
| Relationship                    | A line, position, color, or matching number is the only statement of how parts connect                                                                                                                          |
| Time-based media or motion      | The basis does not give the text alternative, the captions, or the way to stop it. A sound does not replace that text                                                                                           |
| Claim                           | The result says the surface conforms, or that a scan passed, and the basis has no evaluation record                                                                                                             |

Each kind of evidence covers what the others miss. A rule-based scan covers only its rules. Manual expert checks cover keyboard use, zoom and reflow, structure, and form errors. An assistive-technology run names the tool, the browser, the operating system, and their versions. An end-user session with disabled participants needs consent and fair pay, and lets people use their own setup. A scan with no findings passes nothing beyond its rules. One assistive-technology and browser pair does not cover the others. An overlay widget does not fix the page. A real device is not replaced by an emulator.

## Automated `@a11y` coverage: a scan is never enough

`axe-core` finds static violations only. Every `@a11y` test plan and generated spec pairs `makeAxeBuilder()` with all of these, using the helpers in `lib/a11y/functional-checks.ts` (installed by `setup-a11y`; imported as `@lib/a11y/functional-checks`):

1. **Keyboard-only critical task.** `assertKeyboardFlow` completes the task with the keyboard: the primary action or form is reached within the Tab budget (default 15 stops), a dialog closes on `Escape` and returns focus to its opener, and focus never traps. When the flow updates the view without reloading the page, assert through the page object that focus stays on or moves to the changed content, and that the change is announced in a status region (`getByRole('status')` or `getByRole('alert')`). For an ARIA widget (tabs, menu, listbox, combobox), also assert its arrow-key contract (Arrow, Home, End) through the page object.
2. **320px reflow (desktop only).** This automates the "Zoom and reflow" row at 400%; any other zoom level the basis names stays a manual check. WCAG 1.4.10 400% zoom reflow is a desktop-only check (`!project.use.isMobile`); it is never generated for mobile-emulated projects, where `assertReflowAndActionable(page, cta, testInfo)` skips. On desktop it loads the flow at `320x568` (WCAG 1.4.10, 400% zoom equivalent): no horizontal overflow (`scrollWidth <= innerWidth`), and the primary CTA lies inside the viewport and passes `click({ trial: true })`.
3. **Meaningful errors.** Trigger each validation failure and assert the message names the invalid field and a recovery hint (for example `Email: enter an address like name@example.com`), never a generic `Invalid input`. `assertDistinctAccessibleNames` also fails links, buttons, and informative images named `read more`, `click here`, `product image`, or `image`, and identical CTA names repeated across cards.
4. **Human review.** Automation cannot judge `<video>` captions or whether a screen-reader user can understand the task. The test plan in `docs/test-plans/<feature>.md` lists both under "Human review required", and the result never claims them as passed.

When the task is a story, add the barrier check for this surface to the acceptance criteria before implementation.

A known limitation names the blocked task, the workaround, and the tracked fix. A supported environment is one the evidence says was used. Anything else goes under Evidence still needed.

When the user asks for the statement, draft `ACCESSIBILITY.md` with only claims the evidence supports: in-scope experiences, the target, checks expected of people and coding agents, how to report a barrier without disability disclosure, a screenshot, or a recording, environments actually used, known limitations, and the owner.

## Audit Existing Accessibility Tests

Use this mode when the harness is adopted into a repository that already has accessibility specs, and before proposing any new `@a11y` test.

1. **Inventory.** List the existing accessibility specs (specs tagged `@a11y`, importing `axe`, or named `*a11y*` / `*accessibility*`). Record what each one asserts.
2. **Cross-reference.** Match each spec against the ingested functional specs in `docs/functional-analysis/md/` and against `graphify-out/` (`GRAPH_REPORT.md`, `graph.json`; `graphify query`), including linked frontend components. List the screens, dialogs, forms and ARIA widgets the sources describe that no spec covers. Skip a source that does not exist and say so; never invent one.
3. **Flag axe-only specs.** A spec that relies only on `axe-core` is flagged for each of these it does not check:
   - Desktop-only (`!project.use.isMobile`) `320px` reflow and primary CTA actionability. Never recommend this for mobile-emulated projects.
   - Keyboard `Escape` with focus restoration, the Tab-stop budget, and the arrow-key contract of ARIA widgets.
   - Distinct, non-generic accessible names on links, buttons, and images.
   - Descriptive, field-specific validation error messages that include a recovery hint.
4. **Coverage & Gap Report.** Present a concise report and stop for human sign-off. Do not edit, delete, or add specs before approval:

   | Screen / flow (source) | Existing spec | axe | Reflow (desktop) | Keyboard | Names | Errors | Gap / proposed action |
   | ---------------------- | ------------- | --- | ---------------- | -------- | ----- | ------ | --------------------- |

   The audit sample names the target and level, and includes the home page, the key flows, the pages with the widest range of components, and the legal pages. Each gap or finding gives the location, the requirement it breaks, who is affected and how, and the fix.

   Under the table, list the uncovered sources and the "Evidence still needed" items (captions, screen-reader comprehension). After sign-off, upgrade the approved specs with the helpers from `setup-a11y`, keeping their existing page objects and tags.
