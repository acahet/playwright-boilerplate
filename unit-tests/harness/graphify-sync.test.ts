import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type Entry, loadIndex } from '#scripts/harness/graphify-index.ts';
import {
  renderMarkdown,
  selectChanges,
  toProjectPath,
  updateGraphifyOut,
} from '#scripts/harness/graphify-sync.ts';

const PAGE = 'src/pages/orders/OrdersPage.ts';
const DATA = 'src/data/orders.data.ts';

describe('selectChanges', () => {
  const links = { domain: 'orders', uses: [], usedBy: [] };
  const entries: Entry[] = [
    { ...links, path: DATA, type: 'data', exports: ['orderData'] },
    { ...links, path: PAGE, type: 'page', exports: ['OrdersPage'] },
    { id: 'never-sleep', type: 'lesson', rule: 'Never sleep.', appliesTo: ['*'] },
  ];
  const options = {
    lessonsFile: 'docs/ai/troubleshoot.md',
    exists: (file: string) => file === PAGE || file === DATA,
  };

  it('reports new, changed and removed files, and lessons when their file changed', () => {
    const changes = selectChanges(
      entries,
      {
        changed: [PAGE, 'docs/ai/troubleshoot.md', 'src/data/old.data.ts', 'old.md'],
        untracked: [DATA],
      },
      options
    );
    assert.deepEqual(
      changes.entries.map((entry) => ['path' in entry ? entry.path : entry.id, entry.status]),
      [
        [DATA, 'new'],
        [PAGE, 'changed'],
        ['never-sleep', 'changed'],
      ]
    );
    assert.equal(changes.total, 3);
    assert.deepEqual(changes.removed, ['src/data/old.data.ts']);
    const markdown = renderMarkdown(changes);
    assert.match(markdown, /\*\*page\*\* `src\/pages\/orders\/OrdersPage\.ts` \(changed\)/);
    assert.match(markdown, /exports: OrdersPage/);
    assert.match(markdown, /\*\*removed\*\* `src\/data\/old\.data\.ts`/);
  });

  it('says so when nothing changed', () => {
    const changes = selectChanges(entries, { changed: ['README.md'], untracked: [] }, options);
    assert.equal(renderMarkdown(changes), 'No domain artifacts changed.\n');
  });
});

describe('toProjectPath', () => {
  it('makes paths inside the project relative and leaves others alone', () => {
    const root = path.resolve('/work/app');
    assert.equal(toProjectPath(path.join(root, 'src', 'a.ts'), root), 'src/a.ts');
    assert.equal(toProjectPath('./src/a.ts', root), 'src/a.ts');
    const outside = path.resolve('/work/other/a.ts');
    assert.equal(toProjectPath(outside, root), outside);
  });
});

describe('command line', () => {
  const SCRIPT = path.resolve('scripts/harness/graphify-sync.ts');
  const MANIFEST = '.graphify/manifest.json';
  const LEGACY = JSON.stringify({
    entries: {
      [DATA]: { kind: 'TestData', exports: ['old'] },
      'src/data/gone.data.ts': { kind: 'TestData' },
    },
  });
  // Inside a Git hook the GIT_* variables point at the real repository.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))
  );
  let root = '';
  const write = (file: string, content: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  };
  const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
  const exec = (command: string, args: string[]) => {
    const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stderr);
    return result;
  };
  const run = (...args: string[]) => exec(process.execPath, [SCRIPT, ...args]);
  const indexedPaths = () => loadIndex(read(MANIFEST)).items.map((item) => item.path);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'graphify-sync-'));
    write(PAGE, 'export class OrdersPage {}');
    write(DATA, 'export const orderData = {};');
    write('README.md', '# Not indexed');
    write('.graphifyignore', 'test-results/\nsrc/pages/private/\n');
    write('src/pages/private/SecretPage.ts', 'export class SecretPage {}');
    exec('git', ['init', '-q']);
    exec('git', ['add', '.']);
    const author = ['-c', 'user.name=t', '-c', 'user.email=t@example.test'];
    exec('git', [...author, '-c', 'commit.gpgsign=false', 'commit', '-qm', 'init', '--no-verify']);
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('creates the index only with --init and honours .graphifyignore', () => {
    run();
    assert.equal(fs.existsSync(path.join(root, MANIFEST)), false);
    const { stderr } = run('--init');
    assert.deepEqual(indexedPaths(), [DATA, PAGE]);
    assert.match(stderr, /Files: 0 kept, 2 added, 0 removed \(0 stale\), 3 skipped/);
  });

  it('drops a deleted file from a current index without asking', () => {
    run('--init');
    fs.rmSync(path.join(root, DATA));
    const { stdout, stderr } = run();
    assert.deepEqual(JSON.parse(stdout), { total: 0, entries: [], removed: [DATA] });
    assert.match(stderr, /1 kept, 0 added, 1 removed \(1 stale\)/);
    assert.deepEqual(indexedPaths(), [PAGE]);
  });

  it('audits an older index, leaves it untouched, and rewrites it only with --prune', () => {
    write(MANIFEST, LEGACY);
    const { stdout } = run('--audit');
    assert.match(stdout, /\| Slim down \| 1 \|.*orders\.data\.ts/);
    assert.match(stdout, /\| Remove \| 1 \|.*no longer on disk.*gone\.data\.ts/);
    assert.match(run().stderr, /Nothing was pruned/);
    assert.equal(read(MANIFEST), LEGACY);
    assert.match(run('--prune').stderr, /Files: 1 kept, 1 added, 1 removed \(1 stale\)/);
    assert.equal(loadIndex(read(MANIFEST)).current, true);
  });

  it('holds `graphify update` while the graph contains ignored paths', () => {
    const graph = JSON.stringify({ nodes: [{ id: 'a', source_file: 'test-results/a.json' }] });
    write('graphify-out/graph.json', graph);
    assert.match(run().stderr, /graphify update \. held/);
    assert.equal(read('graphify-out/graph.json'), graph);
  });
});

describe('updateGraphifyOut', () => {
  it('skips without graphify-out/', () => {
    const run = () => assert.fail('must not run');
    assert.equal(updateGraphifyOut({ hasOutDir: false, run }).status, 'skipped');
  });

  it('runs `graphify update .` when graphify-out/ exists', () => {
    let args;
    const result = updateGraphifyOut({
      hasOutDir: true,
      run: (a) => ((args = a), { status: 0 }),
    });
    assert.deepEqual(args, ['update', '.']);
    assert.equal(result.status, 'updated');
  });

  it('does not run while the graph is held', () => {
    const run = () => assert.fail('must not run');
    assert.equal(updateGraphifyOut({ hasOutDir: true, held: true, run }).status, 'held');
  });

  it('skips gracefully when the CLI is not installed and reports other failures', () => {
    const missing = updateGraphifyOut({
      hasOutDir: true,
      run: () => ({ error: Object.assign(new Error('x'), { code: 'ENOENT' }) }),
    });
    assert.equal(missing.status, 'skipped');
    assert.ok(missing.reason);
    assert.match(missing.reason, /uv tool install graphifyy/);
    assert.equal(
      updateGraphifyOut({ hasOutDir: true, run: () => ({ status: 2 }) }).status,
      'failed'
    );
  });
});
