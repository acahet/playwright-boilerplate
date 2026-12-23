import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('traceability checks the staged spec even when its working copy has a ticket', (t) => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'spec-trace-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // A pre-commit environment may point Git at the parent repository's index.
  const env = { ...process.env };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[key];
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env });
  git('init', '--quiet');
  const files = {
    'tag.spec.ts': "test('save', { tag: ['@smoke', '@BR-12'] }, run);",
    'group.spec.ts': "test.describe('form', { tag: '@TC-34' }, suite);",
    'ticket.spec.ts': '// Ticket: https://tracker.example/issues/123\ntest(title, run);',
    'raw draft.spec.ts': "test('@BR-xx', { tag: '@smoke' }, () => log('@BR-12'));",
  };
  for (const [file, text] of Object.entries(files)) writeFileSync(path.join(cwd, file), text);
  git('add', '.');
  const draft = path.join(cwd, 'raw draft.spec.ts');
  writeFileSync(draft, '// Ticket: APP-123\n' + files['raw draft.spec.ts']);
  const check = () =>
    spawnSync(
      process.execPath,
      [
        path.resolve('scripts/check-staged-traceability.ts'),
        ...Object.keys(files).map((file) => path.join(cwd, file)),
      ],
      { cwd, env, encoding: 'utf8' }
    );
  const result = check();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /Missing traceability tag\/ticket URL in raw draft\.spec\.ts\. Add @BR-12/
  );
  git('add', draft);
  const fixed = check();
  assert.equal(fixed.status, 0, fixed.stderr);
});
