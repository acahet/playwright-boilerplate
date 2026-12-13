---
name: setup-a11y
description: Opt-in bootstrap for automated accessibility testing with axe-core in this repository — asks which WCAG standard and tags the team targets, pins @axe-core/playwright, stores the tags in a shared config, wires a typed makeAxeBuilder fixture, registers the @a11y tag and test:a11y suite, and adds a starter spec. Use when the user asks to set up accessibility testing, axe-core, or WCAG automation.
---

# Set up axe-core accessibility testing

Opt-in. Do nothing here unless the user asked for it. Stop if `config/project-profile.json` has `"apiOnly": true`: axe needs a page. Normally started by `bootstrap-repo`, which deletes this skill afterwards; in a monorepo, apply every path below inside `e2e/`. Judging a screen for barriers is the `accessibility-checks` skill; this one only installs the automation, and a passing scan is never a conformance claim (see `accessibility-checks`).

## 1. Ask first (use ask_user, one question at a time)

1. Which WCAG standard does the project target?
   - `WCAG 2.1 AA only` → `['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']` (recommended default)
   - `WCAG 2.2 AA` → `['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']`
   - Custom: take the exact axe tag list from the user.
2. Include or exclude `best-practice` rules? If included, append `'best-practice'` to the tags.

Do not choose for the user. Stop if unanswered.

## 2. Install, pinned exactly

`npm i -D -E @axe-core/playwright`, then confirm `package.json` has an exact version (no `^`/`~`) and `package-lock.json` changed. Never edit versions by hand.

## 3. Shared tags

Create `src/config/a11y.config.ts` (imported as `@config/a11y.config`) with the chosen tags, so every team member runs the same rule set:

```ts
// Single source of the axe rule set; change it in a reviewed PR, never per developer.
export const a11yTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] as const;
```

## 4. Typed fixture

In the project's fixture file (`lib/fixtures/base.ts` here; in an existing repo, the file that calls `mergeTests` or `test.extend`), add a fixture extension and include it in `mergeTests`. `scripts/harness/cleanup-bootstrap.mjs --no-a11y` knows how to undo exactly this shape:

```ts
import AxeBuilder from '@axe-core/playwright';
import { a11yTags } from '@config/a11y.config';

const accessibility = playwrightTest.extend<{ makeAxeBuilder: () => AxeBuilder }>({
  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags([...a11yTags]));
  },
});

export const test = mergeTests(pages, failureContext, accessibility);
```

## 5. Tag and suite

- `scripts/guideline-rules.mjs`: `spec-missing-suite-tag` only covers `src/tests/ui/`. Add a rule `a11y-spec-missing-tag` for `/(^|\/)src\/tests\/a11y\/.+\.spec\.ts$/` whose `contentTest` flags any `test(` call lacking `'@a11y'` in its tag option, with a message pointing at this skill. Add a unit test beside the existing ones in `unit-tests/guidelines/`.
- `scripts/run-suite.mjs`: add `'a11y'` to `SUITES`. It behaves like `smoke`/`regression` (`--grep-invert @destructive`, `TEST_GREP=@a11y`). Update the `run-suite` unit test if one exists.
- `package.json`: `"test:a11y": "node scripts/run-suite.mjs a11y"`.

## 6. Starter spec

Create `src/tests/a11y/example.a11y.spec.ts`. Specs never build locators or import from `@playwright/test`; open the page through `ExamplePage` (from `@pages/example/ExamplePage`, provided by the `examplePage` fixture):

```ts
import { test, expect } from '@fixtures/base';

test(
  'example page has no axe violations',
  { tag: '@a11y' },
  async ({ examplePage, makeAxeBuilder }) => {
    await examplePage.do.open();
    const results = await makeAxeBuilder().analyze();
    expect(results.violations).toEqual([]);
  }
);
```

Follow `.agents/skills/accessibility-checks/SKILL.md`: name the surface, and put what a scan cannot prove under "Evidence still needed". Scope out a known third-party widget with `.exclude()` and a comment naming the tracked fix.

## 7. Verify

`npm run ai:skills:sync && npm run format && npm run test:a11y && npm run verify:agent`. Report violations from the first scan to the user instead of weakening the rule set.
