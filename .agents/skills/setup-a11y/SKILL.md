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

In the project's fixture file (`lib/fixtures/base.ts` here; in an existing repo, the file that calls `mergeTests` or `test.extend`), add a fixture extension and include it in `mergeTests`. `scripts/harness/cleanup-bootstrap.ts --no-a11y` knows how to undo exactly this shape:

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

## 6. Functional helpers

Create `lib/a11y/functional-checks.ts` (imported as `@lib/a11y/functional-checks`; `scripts/harness/cleanup-bootstrap.ts --no-a11y` removes `lib/a11y`). Helpers take page-object locators and never build selectors themselves:

```ts
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

const REFLOW_VIEWPORT = { width: 320, height: 568 }; // WCAG 1.4.10, 400% zoom equivalent
const DEFAULT_TAB_BUDGET = 15;
const BANNED_NAMES = ['read more', 'click here', 'product image', 'image'];

// Desktop-only: WCAG 1.4.10 400% zoom has no meaning on mobile emulation projects (isMobile: true),
// which skip. Fails on horizontal overflow at 320px or a primary CTA that is off-screen or not clickable.
export async function assertReflowAndActionable(
  page: Page,
  primaryCtaLocator: Locator,
  testInfo?: TestInfo
): Promise<void> {
  const isMobile = testInfo
    ? Boolean(testInfo.project.use.isMobile)
    : await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (isMobile) {
    testInfo?.skip(true, 'WCAG 1.4.10 400% desktop zoom reflow applies to desktop viewports only');
    return;
  }
  await page.setViewportSize(REFLOW_VIEWPORT);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth, 'horizontal overflow at 320px').toBeLessThanOrEqual(
    overflow.innerWidth
  );
  await primaryCtaLocator.scrollIntoViewIfNeeded();
  const box = await primaryCtaLocator.boundingBox();
  expect(box, 'CTA has a bounding box').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(REFLOW_VIEWPORT.width);
  await primaryCtaLocator.click({ trial: true });
}

interface KeyboardFlowOptions {
  target: Locator; // primary action or first form field
  tabBudget?: number;
  dialog?: { opener: Locator; dialog: Locator };
}

// Tabs to the target within budget (so Tab never traps), then checks Escape closes the dialog
// and returns focus to the opener.
export async function assertKeyboardFlow(page: Page, options: KeyboardFlowOptions): Promise<void> {
  const budget = options.tabBudget ?? DEFAULT_TAB_BUDGET;
  let reached = false;
  const seen = new Set<string>();
  for (let stop = 1; stop <= budget; stop++) {
    await page.keyboard.press('Tab');
    if (await options.target.evaluate((el) => el === document.activeElement)) {
      reached = true;
      break;
    }
    const id = await page.evaluate(() => {
      const el = document.activeElement;
      return el ? `${el.tagName}|${el.id}|${el.textContent?.slice(0, 40)}` : 'none';
    });
    expect(seen.has(id), `keyboard trap or loop at ${id}`).toBe(false);
    seen.add(id);
  }
  expect(reached, `target not reached within ${budget} Tab stops`).toBe(true);

  if (options.dialog) {
    await options.dialog.opener.focus();
    await page.keyboard.press('Enter');
    await expect(options.dialog.dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(options.dialog.dialog).toBeHidden();
    await expect(options.dialog.opener).toBeFocused();
  }
}

// Fails on generic names and on identical CTA names repeated across cards/items.
export async function assertDistinctAccessibleNames(
  links: Locator,
  buttons: Locator,
  images: Locator
): Promise<void> {
  const names = async (locator: Locator, attr: 'text' | 'alt') =>
    (
      await locator.evaluateAll(
        (els, kind) =>
          els.map((el) =>
            (
              el.getAttribute('aria-label') ??
              (kind === 'alt' ? el.getAttribute('alt') : el.textContent) ??
              ''
            )
              .trim()
              .toLowerCase()
          ),
        attr
      )
    ).filter(Boolean); // empty alt = decorative, skipped
  const [linkNames, buttonNames, imageNames] = await Promise.all([
    names(links, 'text'),
    names(buttons, 'text'),
    names(images, 'alt'),
  ]);
  const all = [...linkNames, ...buttonNames, ...imageNames];
  expect(
    all.filter((name) => BANNED_NAMES.includes(name)),
    'generic accessible names'
  ).toEqual([]);
  const duplicates = [...linkNames, ...buttonNames].filter((n, i, a) => a.indexOf(n) !== i);
  expect(duplicates, 'identical CTA names repeated across items').toEqual([]);
}
```

`assertReflowAndActionable` is a desktop-only check: it reads `testInfo.project.use.isMobile` and skips on mobile emulation projects (`Pixel 7`, `iPhone 15`, ...). Never generate a 320px reflow test for a mobile project, and always pass `testInfo`.

Pass `links`, `buttons`, and `images` already scoped by the page object to the repeated region. Do not pass decorative images; give them `alt=""`.

## 7. Starter spec

Create `src/tests/a11y/example.a11y.spec.ts`. Specs never build locators or import from `@playwright/test`; open the page through `ExamplePage` (from `@pages/example/ExamplePage`, provided by the `examplePage` fixture):

```ts
import { test, expect } from '@fixtures/base';
import { assertKeyboardFlow, assertReflowAndActionable } from '@lib/a11y/functional-checks';

// `signIn` is the primary CTA exposed by ExampleLocators; use your page's own primary action.
test(
  'example page has no axe violations',
  { tag: '@a11y' },
  async ({ examplePage, makeAxeBuilder }) => {
    await examplePage.do.open();
    const results = await makeAxeBuilder().analyze();
    expect(results.violations).toEqual([]);
  }
);

test(
  'example page works by keyboard within the Tab budget',
  { tag: '@a11y' },
  async ({ page, examplePage }) => {
    await examplePage.do.open();
    await assertKeyboardFlow(page, { target: examplePage.on.signIn });
  }
);

test(
  'example page reflows at 320px with a reachable CTA',
  { tag: '@a11y' },
  async ({ page, examplePage }, testInfo) => {
    await examplePage.do.open();
    await assertReflowAndActionable(page, examplePage.on.signIn, testInfo);
  }
);
```

Adapt the starter to the actual flow. Group static checks into one initial scan and an optional validation scan. Exercise error recovery only where validation exists. Request human review of captions only for relevant media and screen-reader announcements only for actual dynamic feedback.

Follow `.agents/skills/accessibility-checks/SKILL.md`: name the surface, and put what a scan cannot prove under "Evidence still needed". Scope out a known third-party widget with `.exclude()` and a comment naming the tracked fix.

## 8. Verify

`npm run ai:skills:sync && npm run format && npm run test:a11y && npm run verify:agent`. Report violations from the first scan to the user instead of weakening the rule set.
