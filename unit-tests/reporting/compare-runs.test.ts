import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareRuns,
  isBlocking,
  parseCompareArgs,
  readReport,
  renderComparison,
  type RunTest,
} from '#scripts/compare-runs.ts';

function run(project: string, title: string, outcome: RunTest['outcome'], duration = 100): RunTest {
  return { key: `${project}|${title}`, project, title, outcome, duration };
}

describe('readReport', () => {
  it('flattens nested describe blocks, projects and retries from a Playwright JSON report', () => {
    const tests = readReport({
      suites: [
        {
          title: 'ui/login.spec.ts',
          specs: [],
          suites: [
            {
              title: 'login',
              specs: [
                {
                  title: 'rejects a wrong password',
                  file: 'ui/login.spec.ts',
                  tests: [
                    {
                      projectName: 'chromium',
                      status: 'flaky',
                      results: [{ duration: 30 }, { duration: 20 }],
                    },
                    { projectName: 'firefox', status: 'unexpected', results: [{ duration: 40 }] },
                    { projectName: 'webkit', status: 'not-a-status', results: [] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    assert.deepEqual(tests, [
      {
        key: 'chromium|ui/login.spec.ts › login › rejects a wrong password',
        project: 'chromium',
        title: 'ui/login.spec.ts › login › rejects a wrong password',
        outcome: 'flaky',
        duration: 50,
      },
      {
        key: 'firefox|ui/login.spec.ts › login › rejects a wrong password',
        project: 'firefox',
        title: 'ui/login.spec.ts › login › rejects a wrong password',
        outcome: 'failed',
        duration: 40,
      },
    ]);
  });

  it('ignores malformed entries instead of throwing', () => {
    assert.deepEqual(readReport({ suites: [null, { specs: [{ tests: 'x' }] }] }), []);
    assert.deepEqual(readReport({}), []);
  });
});

describe('compareRuns', () => {
  const baseline = [
    run('chromium', 'a', 'passed'),
    run('chromium', 'b', 'failed'),
    run('chromium', 'c', 'failed'),
    run('chromium', 'd', 'passed'),
    run('chromium', 'e', 'passed'),
    run('chromium', 'f', 'passed'),
    run('chromium', 'g', 'passed', 1000),
    run('chromium', 'h', 'skipped'),
    run('chromium', 'i', 'passed', 100),
    run('chromium', 'j', 'flaky'),
  ];
  const current = [
    run('chromium', 'a', 'failed'),
    run('chromium', 'b', 'failed'),
    run('chromium', 'c', 'passed'),
    run('chromium', 'd', 'flaky'),
    run('chromium', 'e', 'skipped'),
    run('chromium', 'g', 'passed', 2500),
    run('chromium', 'h', 'failed'),
    run('chromium', 'i', 'passed', 900),
    run('chromium', 'j', 'flaky'),
    run('chromium', 'k', 'passed'),
    run('chromium', 'l', 'failed'),
  ];

  it('classifies each change and leaves unchanged tests out, blocking changes first', () => {
    const rows = compareRuns(baseline, current).map((row) => `${row.change}:${row.title}`);
    assert.deepEqual(rows, [
      'regression:a',
      'new failure:h',
      'new failure:l',
      'still failing:b',
      'newly flaky:d',
      'newly skipped:e',
      'missing:f',
      'slower:g',
      'fixed:c',
      'added:k',
    ]);
  });

  it('needs both the factor and the minimum difference before calling a test slower', () => {
    const slow = (options: { slowFactor: number; slowMinMs: number }) =>
      compareRuns([run('p', 't', 'passed', 100)], [run('p', 't', 'passed', 900)], options).length;
    assert.equal(slow({ slowFactor: 2, slowMinMs: 1000 }), 0);
    assert.equal(slow({ slowFactor: 2, slowMinMs: 500 }), 1);
    assert.equal(slow({ slowFactor: 10, slowMinMs: 0 }), 0);
  });

  it('keeps the same title in different projects apart', () => {
    const rows = compareRuns(
      [run('chromium', 't', 'passed'), run('firefox', 't', 'passed')],
      [run('chromium', 't', 'passed'), run('firefox', 't', 'failed')]
    );
    assert.deepEqual(
      rows.map((row) => [row.change, row.project]),
      [['regression', 'firefox']]
    );
  });

  it('blocks only on regressions and new failures', () => {
    assert.equal(
      isBlocking(compareRuns([run('p', 't', 'failed')], [run('p', 't', 'failed')])),
      false
    );
    assert.equal(isBlocking(compareRuns([], [run('p', 't', 'failed')])), true);
    assert.equal(isBlocking(compareRuns([run('p', 't', 'passed')], [])), false);
  });
});

describe('renderComparison', () => {
  it('reports no changes plainly', () => {
    const tests = [run('chromium', 't', 'passed')];
    assert.match(renderComparison(tests, tests, []), /No changes\./);
  });

  it('warns when the runs cover different projects', () => {
    const before = [run('chromium', 't', 'passed'), run('firefox', 't', 'passed')];
    const now = [run('chromium', 't', 'passed')];
    const report = renderComparison(before, now, compareRuns(before, now));
    assert.match(
      report,
      /cover different projects \(baseline: chromium, firefox; current: chromium\)/
    );
    assert.match(report, /### Missing/);
  });

  it('escapes test titles so they cannot break the Markdown table', () => {
    const before = [run('chromium', 'a | <b>', 'passed')];
    const now = [run('chromium', 'a | <b>', 'failed')];
    const report = renderComparison(before, now, compareRuns(before, now));
    assert.ok(
      report.includes('| a &#124; &#60;b&#62; | chromium | passed, 100 ms | failed, 100 ms |')
    );
    assert.match(report, /1 regression/);
  });
});

describe('parseCompareArgs', () => {
  it('defaults to the baseline and the last run', () => {
    const args = parseCompareArgs([]);
    assert.deepEqual(
      [args.baseline, args.current, args.fail, args.saveBaseline],
      ['test-runs/baseline.json', 'test-runs/last-run.json', true, false]
    );
    assert.deepEqual(args.options, { slowFactor: 2, slowMinMs: 1000 });
  });

  it('reads files and options', () => {
    const args = parseCompareArgs([
      'old.json',
      'new.json',
      '--slow-factor=1.5',
      '--slow-min-ms=200',
      '--no-fail',
    ]);
    assert.deepEqual(
      [args.baseline, args.current, args.fail, args.options.slowFactor, args.options.slowMinMs],
      ['old.json', 'new.json', false, 1.5, 200]
    );
  });

  it('rejects unknown options, bad numbers and a third file', () => {
    assert.throws(() => parseCompareArgs(['--fast']), /Unknown option/);
    assert.throws(() => parseCompareArgs(['--slow-factor=x']), /positive number/);
    assert.throws(() => parseCompareArgs(['a', 'b', 'c']), /at most two/);
  });
});
