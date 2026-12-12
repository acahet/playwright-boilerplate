import { appendFileSync } from 'node:fs';
import { summary } from './test-summary.mjs';

export function browserRow(test) {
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

export default class BrowserSummary {
  onBegin(config, suite) {
    this.tests = suite.allTests();
  }

  onEnd() {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      summary(process.env.SUMMARY_BROWSER, this.tests.map(browserRow))
    );
  }
}
