import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { quarantineViolations } from '#scripts/quarantine.ts';

const today = '2026-03-01';
const active = 'owner=@cart-team; until=2026-03-02; issue=#123';
const annotation = (description: string) => `{ type: 'quarantine', description: '${description}' }`;
const spec = (description: string) => `
  test('cart', {
    tag: '@regression',
    annotation: ${annotation(description)},
  }, async () => {
    test.fixme(true, 'Flaky: stale cart response');
  });`;

describe('quarantine', () => {
  it('accepts active quarantines through the last UTC day', () => {
    assert.deepEqual(quarantineViolations(spec(active), today), []);
    assert.deepEqual(quarantineViolations(spec(active), '2026-03-02'), []);
  });

  it('supports inline annotations on a declaration and annotation arrays', () => {
    const source = `test.fixme('cart', { annotation: [${annotation(active)}] }, run);`;
    assert.deepEqual(quarantineViolations(source, today), []);
  });

  it('does not borrow a sibling annotation or match strings and comments', () => {
    const source = `${spec(active)}
      // test.skip()
      test("test.fixme()", async () => { test.skip(); });
      test.fixme('other', run);`;
    const errors = quarantineViolations(source, today);
    assert.equal(errors.length, 2);
    assert.match(errors.join('\n'), /test\.skip.*owner=@handle/);
    assert.match(errors.join('\n'), /test\.fixme.*issue=#123/);
  });

  for (const [label, invalid] of [
    ['owner', active.replace('owner=@cart-team; ', '')],
    ['issue', active.replace('; issue=#123', '')],
    ['empty owner', active.replace('cart-team', '')],
    ['empty issue', active.replace('#123', '')],
  ] as const) {
    it(`rejects missing or invalid metadata: ${label}`, () => {
      assert.match(quarantineViolations(spec(invalid), today).join(), /Add one annotation/);
    });
  }

  it('rejects expired and impossible dates', () => {
    const stale = `test('cart', { annotation: ${annotation(active)} }, run);`;
    assert.match(quarantineViolations(stale, '2026-03-03').join(), /expired/);
    assert.match(quarantineViolations(spec(active), '2026-03-03').join(), /expired on 2026-03-02/);
    assert.match(
      quarantineViolations(spec(active.replace('03-02', '02-30')), today).join(),
      /Invalid quarantine date/
    );
  });
});
