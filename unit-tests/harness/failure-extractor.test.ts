import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  FAILURE_CATEGORIES,
  MAX_FAILURE_CHARS,
  classifyFailure,
  cleanError,
  extractAriaSnapshot,
  summarizeReport,
} from '#scripts/harness/failure-extractor.ts';

const CWD = '/repo';

function report({
  message,
  status = 'failed',
  tags = ['smoke'],
  attachments = [],
  location,
  title = 'shows the heading',
  outcome = 'unexpected',
}: {
  message?: string;
  status?: string;
  tags?: string[];
  attachments?: Parameters<typeof extractAriaSnapshot>[0];
  location?: { file: string; line: number };
  title?: string;
  outcome?: string;
} = {}) {
  return {
    suites: [
      {
        title: 'example.spec.ts',
        specs: [],
        suites: [
          {
            title: 'Example page',
            specs: [
              {
                title,
                file: 'ui/example/example.spec.ts',
                line: 12,
                tags,
                tests: [
                  {
                    status: outcome,
                    results: [
                      {
                        status,
                        attachments,
                        error: {
                          message,
                          location: location ?? {
                            file: '/repo/src/tests/ui/example/example.spec.ts',
                            line: 14,
                          },
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

const ASSERTION = [
  'Error: \u001b[2mexpect(\u001b[22m\u001b[31mlocator\u001b[39m\u001b[2m).\u001b[22mtoHaveText\u001b[2m(\u001b[22m\u001b[32mexpected\u001b[39m\u001b[2m)\u001b[22m failed',
  '',
  "Locator: getByRole('heading')",
  'Expected: "Welcome"',
  'Received: "Hello"',
  'Timeout: 5000ms',
  '',
  'Call log:',
  '  - waiting for getByRole',
  '',
  '  12 |   await expect(heading).toHaveText("Welcome");',
  '> 14 |   await expect(heading).toHaveText("Welcome");',
  '     |                         ^',
  '    at /repo/node_modules/playwright/lib/expect.js:10:3',
  '    at /repo/src/tests/ui/example/example.spec.ts:14:5',
].join('\n');

const LOCATOR_TIMEOUT = [
  'Error: expect(locator).toBeVisible() failed',
  '',
  "Locator: getByRole('button', { name: 'Save' })",
  'Expected: visible',
  'Timeout: 5000ms',
  'Error: element(s) not found',
  '',
  'Call log:',
  '  - waiting for getByRole',
].join('\n');

describe('failure categories', () => {
  it('stay in sync with lib/reporting/failure-reasons.ts', () => {
    const source = fs.readFileSync('lib/reporting/failure-reasons.ts', 'utf8');
    const parsed: Record<string, string[]> = {};
    for (const match of source.matchAll(
      /^ {2}(\w+): \{\s*category: '(\w+)',\s*severity: '(P\d)'/gm
    )) {
      assert.ok(match[1] && match[2] && match[3]);
      parsed[match[1]] = [match[2], match[3]];
    }
    assert.deepEqual(parsed, FAILURE_CATEGORIES);
  });
});

describe('classifyFailure', () => {
  it('maps an expected/received mismatch to assertion', () => {
    assert.equal(classifyFailure({ message: ASSERTION, status: 'failed' }), 'assertion');
  });

  it('maps a locator that never resolved to timeout', () => {
    assert.equal(classifyFailure({ message: LOCATOR_TIMEOUT, status: 'failed' }), 'timeout');
    assert.equal(
      classifyFailure({ message: 'Test timeout of 30000ms exceeded.', status: 'timedOut' }),
      'timeout'
    );
  });

  it('maps closed pages, setup crashes, Zod errors and HTTP statuses', () => {
    assert.equal(
      classifyFailure({ message: 'Target page, context or browser has been closed' }),
      'closed'
    );
    assert.equal(
      classifyFailure({ message: 'boom', file: 'tests/setup/auth.ui.setup.ts' }),
      'setup'
    );
    assert.equal(classifyFailure({ message: 'ZodError: invalid_type' }), 'validation');
    assert.equal(
      classifyFailure({
        message: 'expect(response.status()).toBe(200)\nExpected: 200\nReceived: 503',
      }),
      503
    );
    assert.equal(classifyFailure({ message: 'something odd' }), 'unknown');
  });
});

describe('cleanError', () => {
  it('drops ANSI, stack frames, the code frame and the call log', () => {
    const cleaned = cleanError(ASSERTION);
    assert.ok(cleaned.includes('Expected: "Welcome"'));
    assert.ok(cleaned.includes('Received: "Hello"'));
    assert.ok(!cleaned.includes('node_modules'));
    assert.ok(!/\bat \//.test(cleaned));
    assert.ok(!cleaned.includes('Call log'));
    assert.ok(!cleaned.includes('\u001b'));
    assert.ok(!/\d+ \|/.test(cleaned));
  });
});

describe('summarizeReport', () => {
  it('summarizes an assertion mismatch with tag, category and location', () => {
    const [summary] = summarizeReport(report({ message: ASSERTION }), { cwd: CWD });
    assert.ok(summary);
    assert.match(summary, /^FAIL Example page › shows the heading @smoke/);
    assert.match(summary, /category: Functional \/ assertion \/ P2/);
    assert.match(summary, /at: src\/tests\/ui\/example\/example\.spec\.ts:14/);
    assert.match(summary, /Received: "Hello"/);
    assert.ok(!summary.includes('node_modules'));
  });

  it('summarizes a locator timeout and falls back to the spec location', () => {
    const [summary] = summarizeReport(
      report({
        message: LOCATOR_TIMEOUT,
        tags: ['regression'],
        location: { file: '/repo/node_modules/playwright/x.js', line: 1 },
      }),
      { cwd: CWD }
    );
    assert.ok(summary);
    assert.match(summary, /@regression/);
    assert.match(summary, /category: Network \/ timeout \/ P2/);
    assert.match(summary, /at: ui\/example\/example\.spec\.ts:12/);
    assert.match(summary, /element\(s\) not found/);
  });

  it('skips passed and flaky tests', () => {
    assert.deepEqual(summarizeReport(report({ message: '', status: 'passed' }), { cwd: CWD }), []);
    const flaky = report({ message: ASSERTION, outcome: 'flaky' });
    assert.deepEqual(summarizeReport(flaky, { cwd: CWD }), []);
  });

  it('includes the ARIA snapshot from the error-context attachment', () => {
    const markdown =
      '# Test info\n\n- Name: x\n\n# Page snapshot\n\n```yaml\n- heading "Hello" [level=1]\n```\n';
    const [summary] = summarizeReport(
      report({
        message: ASSERTION,
        attachments: [{ name: 'error-context', contentType: 'text/markdown', path: '/tmp/e.md' }],
      }),
      { cwd: CWD, readFile: () => markdown }
    );
    assert.ok(summary);
    assert.match(summary, /aria:\n- heading "Hello" \[level=1\]/);
    assert.ok(!summary.includes('Test info'));
  });

  it('caps every failure under 1,500 characters, trimming the ARIA snapshot first', () => {
    const yaml = `# Page snapshot\n\n\`\`\`yaml\n${'- link "item"\n'.repeat(500)}\`\`\``;
    const [summary] = summarizeReport(
      report({
        message: `${ASSERTION}\n${'noise '.repeat(1000)}`,
        attachments: [
          {
            name: 'error-context',
            contentType: 'text/markdown',
            body: Buffer.from(yaml).toString('base64'),
          },
        ],
      }),
      { cwd: CWD }
    );
    assert.ok(summary);
    assert.ok(summary.length <= MAX_FAILURE_CHARS, String(summary.length));
    assert.ok(summary.length < 1500);
    assert.match(summary, /aria:\n- link "item"/);
    assert.match(summary, /category: Functional \/ assertion/);
  });

  it('caps a huge title and error even without an ARIA snapshot', () => {
    const huge = report({ message: `Error: ${'x'.repeat(5000)}`, title: 't'.repeat(3000) });
    const [summary] = summarizeReport(huge, { cwd: CWD });
    assert.ok(summary);
    assert.ok(summary.length < 1500);
  });
});

describe('extractAriaSnapshot', () => {
  it('returns null without a matching attachment or when the file is unreadable', () => {
    assert.equal(extractAriaSnapshot([]), null);
    assert.equal(
      extractAriaSnapshot(
        [{ name: 'error-context', contentType: 'text/markdown', path: 'x' }],
        () => {
          throw new Error('ENOENT');
        }
      ),
      null
    );
  });
});
