import { appendFileSync } from 'node:fs';
import type { Reporter, TestCase, FullConfig, Suite } from '@playwright/test/reporter';
import { summary, type SummaryRow } from './test-summary.ts';

export function browserRow(
  test: Pick<TestCase, 'titlePath' | 'outcome'> & {
    expectedStatus?: TestCase['expectedStatus'];
    results: { duration: number }[];
  }
): SummaryRow {
  const outcome = test.outcome();
  return {
    name: test.titlePath().filter(Boolean).join(' › '),
    status:
      outcome === 'expected'
        ? test.expectedStatus === 'failed'
          ? 'expected failure'
          : 'passed'
        : outcome === 'unexpected'
          ? 'failed'
          : outcome,
    duration: test.results.reduce((total, result) => total + result.duration, 0),
  };
}

export default class BrowserSummary implements Reporter {
  private tests: TestCase[] = [];
  onBegin(_config: FullConfig, suite: Suite) {
    this.tests = suite.allTests();
  }

  onEnd() {
    const destination = process.env.GITHUB_STEP_SUMMARY;
    if (!destination) throw new Error('Missing GITHUB_STEP_SUMMARY');
    appendFileSync(
      destination,
      summary(process.env.SUMMARY_BROWSER ?? 'Browser tests', this.tests.map(browserRow))
    );
  }
}
