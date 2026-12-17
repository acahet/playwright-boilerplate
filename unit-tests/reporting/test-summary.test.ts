import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserRow } from '#scripts/browser-summary.ts';
import { summary } from '#scripts/test-summary.ts';
import unitSummary from '#scripts/unit-summary.ts';

test('browser retries produce one row with the final outcome and total duration', () => {
  const row = browserRow({
    titlePath: () => ['', 'browser', 'page', 'submit'],
    outcome: () => 'flaky',
    results: [{ duration: 12 }, { duration: 8 }],
  });
  assert.deepEqual(row, { name: 'browser › page › submit', status: 'flaky', duration: 20 });
});

test('unit results retain suite names without counting suites', async () => {
  const data = { nesting: 1, name: 'reject', details: { duration_ms: 2 } };
  const report = unitSummary([
    { type: 'test:start', data: { nesting: 0, name: 'validation' } },
    { type: 'test:fail', data },
    { type: 'test:pass', data: { ...data, name: 'optional', skip: true } },
    { type: 'test:fail', data: { ...data, details: { ...data.details, type: 'suite' } } },
  ]);
  const { value } = await report.next();
  assert.ok(value);
  assert.match(value, /1 failed · 1 skipped/);
  assert.ok(value.includes('| failed | validation › reject | 2 ms |'));
});

test('long tables expand and test names cannot inject Markdown columns or HTML', () => {
  const row = { name: 'a|b\n<tag>', status: 'passed', duration: 1 };
  const report = summary('Tests', Array<typeof row>(11).fill(row));
  assert.ok(report.includes('<details><summary>All 11 tests</summary>'));
  assert.equal(report.split('a&#124;b &#60;tag&#62;').length - 1, 11);
});
