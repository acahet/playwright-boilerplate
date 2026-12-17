// Turns a Playwright JSON reporter report into one compact summary per failed test, small enough
// for an LLM to diagnose without the full report: `node scripts/harness/failure-extractor.ts
// [report.json]` (stdin when no path). Generate the report with
// `PLAYWRIGHT_JSON_OUTPUT_NAME=report.json npx playwright test --reporter=json`.
import { parseObject } from '#scripts/json.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface Attachment {
  name?: string;
  body?: string;
  path?: string;
  contentType?: string;
}
type ReadFile = (file: string) => string;
interface SourceLocation {
  file: string;
  line: number;
}
interface ReportError {
  message?: string;
  location?: SourceLocation;
}
interface Result {
  status: string;
  error?: ReportError;
  errors?: ReportError[];
  attachments?: Attachment[];
}
interface Spec extends SourceLocation {
  title: string;
  tags?: string[];
  tests?: { status?: string; annotations?: { type: string }[]; results?: Result[] }[];
}
interface Suite {
  title?: string;
  specs?: Spec[];
  suites?: Suite[];
}
interface Options {
  cwd?: string;
  readFile?: ReadFile;
}
interface Failure {
  title: string;
  tags: string[];
  key: keyof typeof FAILURE_CATEGORIES;
  category: string;
  severity: string;
  location: string;
  error: string;
  aria: string | null;
}
export const MAX_FAILURE_CHARS = 1499;
const MAX_TITLE_CHARS = 200;
const MAX_ERROR_CHARS = 600;
const SUITE_TAGS = ['@smoke', '@regression'];

// Keep the standalone extractor usable in adopted projects without lib/reporting.
export const FAILURE_CATEGORIES = {
  400: ['Functional', 'P2'],
  401: ['Security', 'P1'],
  403: ['Security', 'P1'],
  404: ['Functional', 'P2'],
  408: ['Network', 'P2'],
  409: ['Functional', 'P2'],
  422: ['Functional', 'P2'],
  429: ['Infrastructure', 'P3'],
  500: ['Infrastructure', 'P1'],
  502: ['Infrastructure', 'P1'],
  503: ['Infrastructure', 'P1'],
  504: ['Infrastructure', 'P1'],
  timeout: ['Network', 'P2'],
  assertion: ['Functional', 'P2'],
  validation: ['Functional', 'P2'],
  setup: ['Infrastructure', 'P1'],
  closed: ['Infrastructure', 'P2'],
  unknown: ['Network', 'P3'],
} as const;

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g');
const STACK_FRAME = /^\s*at\s/;
const CODE_FRAME = /^\s*(?:>\s*)?\d+\s*\|/;
const CODE_FRAME_CARET = /^\s*\|\s*\^/;

export const stripAnsi = (text: string | null | undefined) => String(text ?? '').replace(ANSI, '');

// Drops stack frames, the source code frame and the call log: the file:line and the first lines
// of the message carry the diagnosis.
export function cleanError(raw: string | null | undefined) {
  const lines = stripAnsi(raw).split('\n');
  const callLog = lines.findIndex((line) => /^\s*Call log:/.test(line));
  return (callLog === -1 ? lines : lines.slice(0, callLog))
    .filter(
      (line) => !STACK_FRAME.test(line) && !CODE_FRAME.test(line) && !CODE_FRAME_CARET.test(line)
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function classifyFailure({
  message,
  status,
  file,
}: {
  message?: string;
  status?: string;
  file?: string;
}): keyof typeof FAILURE_CATEGORIES {
  const text = stripAnsi(message);
  if (
    /target (?:page, context or browser|page|context|browser) has been closed|browser has been closed/i.test(
      text
    )
  )
    return 'closed';
  if (/\.setup\.[cm]?[jt]s$/.test(file ?? '') || /storageState|\[Before Hooks\]/.test(text))
    return 'setup';
  if (/ZodError|zod/i.test(text)) return 'validation';
  const http =
    /Received:?\s*(\d{3})\b/.exec(text) ?? /status(?: code)?\D{0,12}(\d{3})\b/i.exec(text);
  const code = http && Number(http[1]);
  const knownCode = (value: number): value is Extract<keyof typeof FAILURE_CATEGORIES, number> =>
    Object.hasOwn(FAILURE_CATEGORIES, value);
  if (code && knownCode(code) && /status|response/i.test(text)) return code;
  // The call log also says "waiting for getBy...", so only the part above it can show a miss.
  const body = text.split(/^\s*Call log:/m)[0] ?? '';
  const notFound = /element\(s\) not found/i.test(body);
  if (/expect\(.*\)\.(?:not\.)?to\w+/.test(body) && /Expected|Received/.test(body) && !notFound)
    return 'assertion';
  if (status === 'timedOut' || /Timeout \d+ms exceeded|Test timeout of|timed out/i.test(text))
    return 'timeout';
  if (notFound) return 'timeout';
  return 'unknown';
}

function decodeAttachment(attachment: Attachment, readFile: ReadFile) {
  try {
    if (attachment.body) return Buffer.from(attachment.body, 'base64').toString('utf8');
    if (attachment.path) return readFile(attachment.path);
  } catch {
    // Missing attachment file: the summary just omits the ARIA snippet.
  }
  return null;
}

// The ARIA snapshot lives in the `error-context` markdown attachment (a "Page snapshot" yaml block).
export function extractAriaSnapshot(
  attachments: Attachment[] = [],
  readFile: ReadFile = (p) => fs.readFileSync(p, 'utf8')
) {
  const candidate = attachments.find(
    (a) =>
      /error-context|aria|snapshot/i.test(a.name ?? '') &&
      /^text\/|yaml|markdown/i.test(a.contentType ?? 'text/markdown')
  );
  const content = candidate && decodeAttachment(candidate, readFile);
  if (!content) return null;
  const fenced = /#\s*Page snapshot[\s\S]*?```(?:ya?ml)?\n([\s\S]*?)```/i.exec(content);
  return (fenced?.[1] ?? content).trim() || null;
}

function suiteTags(...sources: (string | string[])[]) {
  const found = new Set<string>();
  for (const source of sources) {
    const text = Array.isArray(source)
      ? source.map((tag) => `@${String(tag).replace(/^@/, '')}`).join(' ')
      : String(source ?? '');
    for (const tag of SUITE_TAGS) if (new RegExp(`${tag}(?![\\w-])`).test(text)) found.add(tag);
  }
  return [...found];
}

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, Math.max(0, max - 1))}…` : text;

function relativeLocation(location: SourceLocation | undefined, spec: Spec, cwd: string) {
  const file = location?.file;
  if (file && !file.includes('node_modules')) {
    const relative = path.isAbsolute(file) ? path.relative(cwd, file) : file;
    return `${relative.split(path.sep).join('/')}:${location?.line}`;
  }
  return `${spec.file}:${spec.line}`;
}

export function formatFailure(failure: Failure) {
  const { title, tags, category, key, severity, location, error, aria } = failure;
  const header = [
    `FAIL ${clip(title, MAX_TITLE_CHARS)} ${tags.length ? tags.join(' ') : '(no suite tag)'}`,
    `category: ${category} / ${key} / ${severity}`,
    `at: ${location}`,
  ].join('\n');
  let output = `${header}\nerror:\n${clip(error, MAX_ERROR_CHARS)}`;
  const budget = MAX_FAILURE_CHARS - output.length - '\naria:\n'.length;
  if (aria && budget > 40) output += `\naria:\n${clip(aria, budget)}`;
  return clip(output, MAX_FAILURE_CHARS);
}

function* walk(suite: Suite, titles: string[]): Generator<{ spec: Spec; titles: string[] }> {
  const inherited = [
    ...titles,
    ...(suite.title && !/\.[cm]?[jt]s$/.test(suite.title) ? [suite.title] : []),
  ];
  for (const spec of suite.specs ?? []) yield { spec, titles: inherited };
  for (const child of suite.suites ?? []) yield* walk(child, inherited);
}

export function extractFailures(
  report: Suite,
  { cwd = process.cwd(), readFile }: Options = {}
): Failure[] {
  const failures: Failure[] = [];
  for (const root of report.suites ?? []) {
    for (const { spec, titles } of walk(root, [])) {
      for (const test of spec.tests ?? []) {
        const last = test.results?.at(-1);
        if (!last || !['failed', 'timedOut', 'interrupted'].includes(last.status)) continue;
        if (['expected', 'skipped', 'flaky'].includes(test.status ?? '')) continue;
        const error = last.error ?? last.errors?.[0] ?? {};
        const message = error.message ?? '';
        const key = classifyFailure({ message, status: last.status, file: spec.file });
        const [category, severity] = FAILURE_CATEGORIES[key];
        const title = [...titles, spec.title].join(' › ');
        failures.push({
          title,
          tags: suiteTags(spec.tags ?? [], test.annotations?.map((a) => a.type) ?? [], title),
          key,
          category,
          severity,
          location: relativeLocation(error.location, spec, cwd),
          error: cleanError(message) || `${last.status} without an error message`,
          aria: extractAriaSnapshot(last.attachments, readFile),
        });
      }
    }
  }
  return failures;
}

export const summarizeReport = (report: Suite, options?: Options) =>
  extractFailures(report, options).map(formatFailure);

function main() {
  const [file] = process.argv.slice(2);
  const raw = fs.readFileSync(file ?? 0, 'utf8');
  const report = parseObject(raw);
  if (report.suites !== undefined && !Array.isArray(report.suites))
    throw new TypeError('Expected Playwright report suites');
  const summaries = summarizeReport(report);
  process.stdout.write(summaries.length ? `${summaries.join('\n\n')}\n` : 'No failures.\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
