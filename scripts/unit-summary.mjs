import { summary } from './test-summary.mjs';

export default async function* unitSummary(events) {
  const rows = [];
  const path = [];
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
