// Compares two Playwright JSON reports and lists what changed between the runs: regressions,
// new failures, tests still failing, fixed, newly flaky, newly skipped, missing, added and slower.
//
//   npm run runs:compare                       baseline vs last run (test-runs/*.json)
//   npm run runs:compare -- <baseline> [current]
//   npm run runs:baseline                      save the last run as the baseline
//
// Options: --slow-factor=2  --slow-min-ms=1000  --no-fail
// Exits 1 when a test that passed now fails, or a new test fails, unless --no-fail is given.
// The report goes to stdout and, in GitHub Actions, to the job summary.
import { isObject, parseObject } from './json.ts';
import { cell } from './test-summary.ts';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LAST_RUN = 'test-runs/last-run.json';
export const BASELINE = 'test-runs/baseline.json';

export type Outcome = 'passed' | 'failed' | 'flaky' | 'skipped';
export interface RunTest {
  key: string;
  project: string;
  title: string;
  outcome: Outcome;
  duration: number;
}
export type Change =
  | 'regression'
  | 'new failure'
  | 'still failing'
  | 'fixed'
  | 'newly flaky'
  | 'newly skipped'
  | 'missing'
  | 'added'
  | 'slower';
export interface ChangeRow {
  change: Change;
  project: string;
  title: string;
  before?: RunTest;
  now?: RunTest;
}
export interface CompareOptions {
  slowFactor: number;
  slowMinMs: number;
}

// Order of the report: what blocks first, then lost coverage, then information.
export const CHANGE_ORDER: Change[] = [
  'regression',
  'new failure',
  'still failing',
  'newly flaky',
  'newly skipped',
  'missing',
  'slower',
  'fixed',
  'added',
];
const BLOCKING: Change[] = ['regression', 'new failure'];

const OUTCOMES: Record<string, Outcome> = {
  expected: 'passed',
  unexpected: 'failed',
  flaky: 'flaky',
  skipped: 'skipped',
};

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** Flattens a Playwright JSON report into one entry per test and project. */
export function readReport(report: Record<string, unknown>): RunTest[] {
  const tests: RunTest[] = [];
  const walk = (suite: unknown, titles: string[], depth: number) => {
    if (!isObject(suite)) return;
    // The top-level suites are files; their title repeats the file path, which the spec carries.
    const here = depth === 0 ? titles : [...titles, text(suite.title)].filter(Boolean);
    for (const spec of asArray(suite.specs)) {
      if (!isObject(spec)) continue;
      const title = [...here, text(spec.title)].join(' › ');
      const file = text(spec.file);
      for (const test of asArray(spec.tests)) {
        if (!isObject(test)) continue;
        const project = text(test.projectName);
        const outcome = OUTCOMES[text(test.status)];
        if (!outcome) continue;
        const duration = asArray(test.results).reduce<number>(
          (total, result) =>
            total + (isObject(result) && typeof result.duration === 'number' ? result.duration : 0),
          0
        );
        const shown = file ? `${file} › ${title}` : title;
        tests.push({ key: `${project}|${shown}`, project, title: shown, outcome, duration });
      }
    }
    for (const child of asArray(suite.suites)) walk(child, here, depth + 1);
  };
  for (const suite of asArray(report.suites)) walk(suite, [], 0);
  return tests;
}

function changeFor(before: RunTest | undefined, now: RunTest | undefined, options: CompareOptions) {
  if (!now) return before ? 'missing' : undefined;
  if (!before) return now.outcome === 'failed' ? 'new failure' : 'added';
  if (now.outcome === 'failed') {
    if (before.outcome === 'failed') return 'still failing';
    return before.outcome === 'skipped' ? 'new failure' : 'regression';
  }
  if (before.outcome === 'failed') return now.outcome === 'skipped' ? 'newly skipped' : 'fixed';
  if (now.outcome === 'skipped') return before.outcome === 'skipped' ? undefined : 'newly skipped';
  if (now.outcome === 'flaky' && before.outcome !== 'flaky') return 'newly flaky';
  if (
    before.outcome === 'passed' &&
    now.outcome === 'passed' &&
    now.duration >= before.duration * options.slowFactor &&
    now.duration - before.duration >= options.slowMinMs
  ) {
    return 'slower';
  }
  return undefined;
}

/** Classifies every test of either run; unchanged tests are left out. */
export function compareRuns(
  baseline: RunTest[],
  current: RunTest[],
  options: CompareOptions = { slowFactor: 2, slowMinMs: 1000 }
): ChangeRow[] {
  const before = new Map(baseline.map((test) => [test.key, test]));
  const now = new Map(current.map((test) => [test.key, test]));
  const rows: ChangeRow[] = [];
  for (const key of new Set([...before.keys(), ...now.keys()])) {
    const previous = before.get(key);
    const latest = now.get(key);
    const change = changeFor(previous, latest, options);
    const test = latest ?? previous;
    if (!change || !test) continue;
    rows.push({ change, project: test.project, title: test.title, before: previous, now: latest });
  }
  return rows.sort(
    (a, b) =>
      CHANGE_ORDER.indexOf(a.change) - CHANGE_ORDER.indexOf(b.change) ||
      a.title.localeCompare(b.title) ||
      a.project.localeCompare(b.project)
  );
}

export function isBlocking(rows: ChangeRow[]) {
  return rows.some((row) => BLOCKING.includes(row.change));
}

function projects(tests: RunTest[]) {
  return [...new Set(tests.map((test) => test.project))].sort();
}

function describe(test: RunTest | undefined) {
  return test ? `${test.outcome}, ${Math.round(test.duration)} ms` : '—';
}

export function renderComparison(baseline: RunTest[], current: RunTest[], rows: ChangeRow[]) {
  const lines = [
    '## Run comparison',
    '',
    `Baseline: ${baseline.length} tests · Current: ${current.length} tests`,
    '',
  ];
  const before = projects(baseline);
  const now = projects(current);
  if (before.join() !== now.join()) {
    lines.push(
      `> Warning: the runs cover different projects (baseline: ${before.join(', ') || 'none'}; ` +
        `current: ${now.join(', ') || 'none'}). Tests of a project that did not run show as missing or added.`,
      ''
    );
  }
  if (rows.length === 0) {
    lines.push('No changes.', '');
    return lines.join('\n');
  }
  const counts = CHANGE_ORDER.map(
    (change) => [change, rows.filter((row) => row.change === change).length] as const
  ).filter(([, count]) => count > 0);
  lines.push(counts.map(([change, count]) => `${count} ${change}`).join(' · '), '');
  for (const [change] of counts) {
    lines.push(
      `### ${change[0]?.toUpperCase()}${change.slice(1)}`,
      '',
      '| Test | Project | Before | Now |',
      '| --- | --- | --- | --- |',
      ...rows
        .filter((row) => row.change === change)
        .map(
          (row) =>
            `| ${cell(row.title)} | ${cell(row.project || '—')} | ${describe(row.before)} | ${describe(row.now)} |`
        ),
      ''
    );
  }
  return lines.join('\n');
}

export function parseCompareArgs(argv: string[]) {
  const files: string[] = [];
  const options: CompareOptions = { slowFactor: 2, slowMinMs: 1000 };
  let fail = true;
  let saveBaseline = false;
  const number = (arg: string, name: string) => {
    const value = Number(arg.slice(name.length + 3));
    if (!Number.isFinite(value) || value < 0) throw new Error(`--${name} needs a positive number`);
    return value;
  };
  for (const arg of argv) {
    if (arg.startsWith('--slow-factor=')) options.slowFactor = number(arg, 'slow-factor');
    else if (arg.startsWith('--slow-min-ms=')) options.slowMinMs = number(arg, 'slow-min-ms');
    else if (arg === '--no-fail') fail = false;
    else if (arg === '--save-baseline') saveBaseline = true;
    else if (arg.startsWith('--')) throw new Error(`Unknown option "${arg}"`);
    else files.push(arg);
  }
  if (files.length > 2) throw new Error('Give at most two reports: <baseline> [current]');
  return {
    baseline: files[0] ?? BASELINE,
    current: files[1] ?? LAST_RUN,
    options,
    fail,
    saveBaseline,
  };
}

function load(file: string) {
  if (!existsSync(file)) {
    throw new Error(
      `${file} not found. Run the tests first (the json reporter writes ${LAST_RUN}), ` +
        'then `npm run runs:baseline` to keep a run as the baseline.'
    );
  }
  return readReport(parseObject(readFileSync(file, 'utf8')));
}

function main() {
  const args = parseCompareArgs(process.argv.slice(2));
  if (args.saveBaseline) {
    if (!existsSync(args.current))
      throw new Error(`${args.current} not found. Run the tests first.`);
    mkdirSync(path.dirname(BASELINE), { recursive: true });
    copyFileSync(args.current, BASELINE);
    console.log(`Saved ${args.current} as ${BASELINE}.`);
    return;
  }
  const baseline = load(args.baseline);
  const current = load(args.current);
  const rows = compareRuns(baseline, current, args.options);
  const report = renderComparison(baseline, current, rows);
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
  if (args.fail && isBlocking(rows)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`runs:compare: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
