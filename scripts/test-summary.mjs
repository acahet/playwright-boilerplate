function cell(name) {
  return name
    .replace(/\s+/g, ' ')
    .replace(/[&<>|\\`*_~[\]]/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function summary(title, rows) {
  const counts = {};
  for (const { status } of rows) counts[status] = (counts[status] ?? 0) + 1;
  const totals = Object.entries(counts)
    .map(([status, count]) => `${count} ${status}`)
    .join(' · ');
  const table = [
    '| Result | Test | Duration |',
    '| --- | --- | ---: |',
    ...rows.map(
      ({ status, name, duration }) => `| ${status} | ${cell(name)} | ${Math.round(duration)} ms |`
    ),
  ].join('\n');
  const body =
    rows.length > 10
      ? `<details><summary>All ${rows.length} tests</summary>\n\n${table}\n\n</details>`
      : table;
  return `## ${title}\n\n${totals || 'No tests reported'}\n\n${body}\n\n`;
}
