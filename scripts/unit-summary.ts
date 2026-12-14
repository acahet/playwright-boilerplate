import { summary, type SummaryRow } from './test-summary.ts';

type TestEvent =
  | { type: 'test:start'; data: { nesting: number; name: string } }
  | {
      type: 'test:pass' | 'test:fail';
      data: {
        nesting: number;
        name: string;
        skip?: boolean | string;
        todo?: boolean | string;
        details: { type?: string; duration_ms: number };
      };
    };

export default async function* unitSummary(
  events: Iterable<TestEvent> | AsyncIterable<TestEvent>
): AsyncGenerator<string, void> {
  const rows: SummaryRow[] = [];
  const path: string[] = [];
  for await (const { type, data } of events) {
    if (type === 'test:start') path[data.nesting] = data.name;
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details.type === 'suite') continue;
    rows.push({
      name: [...path.slice(0, data.nesting), data.name].join(' › '),
      status: data.skip
        ? 'skipped'
        : data.todo
          ? 'todo'
          : type === 'test:pass'
            ? 'passed'
            : 'failed',
      duration: data.details.duration_ms,
    });
  }
  yield summary('Unit tests', rows);
}
