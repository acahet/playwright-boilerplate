import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditItems,
  buildEntries,
  classify,
  loadGraph,
  loadIndex,
  markdownSection,
  parseLessons,
  serializeIndex,
} from '#scripts/harness/graphify-index.ts';

const SOURCES = new Map([
  [
    'src/tests/ui/orders/orders.spec.ts',
    `import { test, expect } from '@fixtures/base';
import { orderData } from '@data/orders.data';
test.describe('orders @a11y', { tag: '@BR-12' }, () => {
  test('lists', { tag: ['@smoke', '@destructive'] }, async ({ ordersPage: page }) => {
    await expect(page.on.table).toHaveText(orderData.first);
  });
});`,
  ],
  [
    'lib/fixtures/base.ts',
    `import { test as base } from '@playwright/test';
import { OrdersPage } from '@pages/orders/OrdersPage';
export const test = base.extend<{ ordersPage: OrdersPage }>({
  ordersPage: async ({ page }, use) => { await use(new OrdersPage(page)); },
});
export { expect } from '@playwright/test';`,
  ],
  [
    'src/pages/orders/OrdersPage.ts',
    `import { OrdersLocators } from './OrdersLocators';
export class OrdersPage { on = new OrdersLocators(); }`,
  ],
  ['src/pages/orders/OrdersLocators.ts', 'export class OrdersLocators {}\nconst hidden = 1;'],
  ['src/data/orders.data.ts', 'export const orderData = { first: "A" }, extra = 1;'],
  ['README.md', '# Not indexed'],
]);
const aliases = {
  '@fixtures/*': ['./lib/fixtures/*'],
  '@pages/*': ['./src/pages/*'],
  '@data/*': ['./src/data/*'],
};
const build = (lessons = '') => buildEntries(SOURCES, { aliases, lessons });
const find = (file: string) => build().find((entry) => 'path' in entry && entry.path === file);

describe('classify', () => {
  it('maps files to a type and domain', () => {
    const cases: [string, string, string][] = [
      ['src/pages/example/ExamplePage.ts', 'page', 'example'],
      ['src/pages/example/ExampleLocators.ts', 'locators', 'example'],
      ['src/pages/example/ExampleActions.ts', 'actions', 'example'],
      ['src/models/user/user.schema.ts', 'schema', 'user'],
      ['src/data/example.data.ts', 'data', 'example'],
      ['lib/api/endpoints/users.ts', 'endpoint', 'users'],
      ['lib/fixtures/base.ts', 'fixture', 'fixtures'],
      ['lib/auth/index.ts', 'helper', 'auth'],
      ['src/tests/ui/orders/list.spec.ts', 'spec', 'orders'],
      ['src/tests/ui/login.spec.ts', 'spec', 'login'],
      ['src/tests/setup/auth.ui.setup.ts', 'setup', 'auth'],
    ];
    for (const [file, type, domain] of cases) assert.deepEqual(classify(file), { type, domain });
  });

  it('ignores everything else', () => {
    for (const file of [
      'docs/troubleshooting.md',
      'src/pages/example/notes.md',
      'scripts/json.ts',
      'src/shared/global.d.ts',
    ])
      assert.equal(classify(file), null, file);
  });
});

describe('buildEntries', () => {
  it('stores specs without exports or body, linked to page objects through fixtures', () => {
    assert.deepEqual(find('src/tests/ui/orders/orders.spec.ts'), {
      path: 'src/tests/ui/orders/orders.spec.ts',
      type: 'spec',
      domain: 'orders',
      tags: ['@BR-12', '@a11y', '@destructive', '@smoke'],
      uses: ['lib/fixtures/base.ts', 'src/data/orders.data.ts', 'src/pages/orders/OrdersPage.ts'],
    });
  });

  it('lists exports and both link directions of a page object', () => {
    assert.deepEqual(find('src/pages/orders/OrdersPage.ts'), {
      path: 'src/pages/orders/OrdersPage.ts',
      type: 'page',
      domain: 'orders',
      exports: ['OrdersPage'],
      uses: ['src/pages/orders/OrdersLocators.ts'],
      usedBy: ['lib/fixtures/base.ts', 'src/tests/ui/orders/orders.spec.ts'],
    });
  });

  it('reads re-exports and multiple declarations, not private names', () => {
    const exportsOf = (file: string) => {
      const entry = find(file);
      return entry && 'exports' in entry ? entry.exports : null;
    };
    assert.deepEqual(exportsOf('lib/fixtures/base.ts'), ['expect', 'test']);
    assert.deepEqual(exportsOf('src/data/orders.data.ts'), ['extra', 'orderData']);
    assert.deepEqual(exportsOf('src/pages/orders/OrdersLocators.ts'), ['OrdersLocators']);
  });

  it('skips files outside the schema', () => {
    assert.equal(build().length, 5);
  });
});

describe('lessons', () => {
  const LESSONS = `<!--
- **Rule:** <Template>
-->
- **Rule:** Open orders through
  the page object.
  **Why:** Raw \`goto\` skips setup.
  **Do this:** \`new OrdersPage(page)\` in \`src/tests/ui/**\`
- **Rule:** Never sleep.
  **Why:** Flaky.
  **Do this:** Wait for a condition.

Unrelated text about \`OrdersLocators\`.
`;

  it('turns confirmed lessons into entries and ignores the commented template', () => {
    assert.deepEqual(
      build(LESSONS).filter((entry) => entry.type === 'lesson'),
      [
        {
          id: 'open-orders-through-the-page-object',
          type: 'lesson',
          rule: 'Open orders through the page object.',
          appliesTo: ['src/pages/orders/OrdersPage.ts', 'src/tests/ui/**'],
        },
        { id: 'never-sleep', type: 'lesson', rule: 'Never sleep.', appliesTo: ['*'] },
      ]
    );
  });

  it('keeps ids unique when two rules start the same way', () => {
    const ids = parseLessons('- **Rule:** Same.\n- **Rule:** Same.\n').map(({ id }) => id);
    assert.deepEqual(ids, ['same', 'same-2']);
  });

  it('reads one section and rejects a missing or repeated heading', () => {
    const guide = '# Guide\n## Lessons\nfirst\n### Sub\nsecond\n## Other\nthird\n## Other\n';
    assert.equal(markdownSection(guide, 'Lessons'), 'first\n### Sub\nsecond');
    assert.throws(() => markdownSection(guide, 'Nope'), /missing/);
    assert.throws(() => markdownSection(guide, 'Other'), /ambiguous/);
  });
});

describe('stored index', () => {
  it('round-trips one entry per line and is recognised as current', () => {
    const content = serializeIndex(build());
    const line = content.split('\n').find((text) => text.includes('{"path":"src/data/')) ?? '';
    assert.deepEqual(JSON.parse(line.replace(/,$/, '')), find('src/data/orders.data.ts'));
    const loaded = loadIndex(content);
    assert.equal(loaded.current, true);
    assert.equal(loaded.items.length, 5);
    assert.deepEqual(JSON.parse(serializeIndex([])), { version: 2, entries: [] });
  });

  it('treats the older keyed object and broken JSON as not current', () => {
    const old = loadIndex('{"entries":{"src\\\\data\\\\a.data.ts":{"kind":"TestData"}}}');
    assert.equal(old.current, false);
    assert.deepEqual(
      old.items.map((item) => item.path),
      ['src/data/a.data.ts']
    );
    assert.deepEqual(loadIndex('{oops'), { current: false, items: [] });
  });

  it('reads graph nodes by source file and rejects other JSON', () => {
    const nodes = loadGraph('{"nodes":[{"source_file":"src/a.ts"},{"id":"concept"}]}');
    assert.deepEqual(
      nodes?.map((node) => node.path),
      ['src/a.ts', '']
    );
    assert.equal(loadGraph('{"entries":{}}'), null);
  });
});

describe('auditItems', () => {
  it('separates mirrors, noise, stale paths and entries to slim down', () => {
    const paths = [
      '',
      '.claude/skills/debug-test/SKILL.md',
      'test-results/a.json',
      'src/data/gone.data.ts',
      'src/data/orders.data.ts',
      'docs/troubleshooting.md',
    ];
    const audit = (legacyManifest: boolean) => {
      const { categories, total } = auditItems(
        paths.map((file) => ({ path: file, bytes: 10 })),
        {
          exists: (file) => !file.includes('gone'),
          ignored: new Set(['.claude/skills/debug-test/SKILL.md', 'test-results/a.json']),
          legacyManifest,
        }
      );
      assert.deepEqual(total, { entries: 6, bytes: 60 });
      return Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, v.entries]));
    };
    const shared = { duplicate: 1, noisy: 1, stale: 1 };
    assert.deepEqual(audit(true), { ...shared, keep: 1, slim: 1, unsupported: 1 });
    assert.deepEqual(audit(false), { ...shared, keep: 3, slim: 0, unsupported: 0 });
  });
});
