import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isExcluded,
  isNewer,
  latestVersion,
  parseUpdateArgs,
  planUpdate,
  PROTECTED,
  removedByProject,
  resolveSource,
  splitPatch,
  treePaths,
  updateBoilerplate,
} from '#scripts/harness/update-boilerplate.ts';

const [REFERENCE = ''] = PROTECTED;

describe('parseUpdateArgs', () => {
  it('reads --to, --from, --source and --dry-run in both forms', () => {
    assert.deepEqual(
      parseUpdateArgs(['--to', 'v1.3.0', '--from=1.1.0', '--source=../bp', '--dry-run']),
      {
        to: '1.3.0',
        from: '1.1.0',
        source: '../bp',
        dryRun: true,
      }
    );
  });

  it('rejects unknown options and missing values', () => {
    assert.throws(() => parseUpdateArgs(['--force']), /Unknown option/);
    assert.throws(() => parseUpdateArgs(['--to']), /needs a value/);
    assert.throws(() => parseUpdateArgs(['--to', '--dry-run']), /needs a value/);
  });
});

describe('versions', () => {
  it('picks the newest release tag, numerically, ignoring other tags and peeled refs', () => {
    const lsRemote = [
      'a\trefs/tags/playwright-boilerplate-v1.2.0',
      'b\trefs/tags/playwright-boilerplate-v1.10.0',
      'c\trefs/tags/playwright-boilerplate-v1.10.0^{}',
      'd\trefs/tags/v9.9.9',
      'e\trefs/tags/playwright-boilerplate-v1.9.3',
    ].join('\n');
    assert.equal(latestVersion(lsRemote), '1.10.0');
    assert.equal(latestVersion(''), undefined);
  });

  it('compares versions numerically', () => {
    assert.equal(isNewer('1.10.0', '1.9.0'), true);
    assert.equal(isNewer('1.2.0', '1.2.0'), false);
    assert.equal(isNewer('1.1.0', '1.2.0'), false);
  });
});

describe('planning', () => {
  const diff = [
    'diff --git a/keep.txt b/keep.txt\nindex 1..2 100644\n--- a/keep.txt\n+++ b/keep.txt\n@@ -1 +1 @@\n-a\n+b\n',
    'diff --git a/layer/a.txt b/layer/a.txt\nindex 1..2 100644\n',
    'diff --git a/layer/new.txt b/layer/new.txt\nnew file mode 100644\n',
    'diff --git a/fresh/n.txt b/fresh/n.txt\nnew file mode 100644\n',
    'diff --git a/CHANGELOG.md b/CHANGELOG.md\nindex 1..2 100644\n',
    'diff --git a/.claude/skills/x/SKILL.md b/.claude/skills/x/SKILL.md\nindex 1..2 100644\n',
  ].join('');

  it('splits a diff into one patch per file', () => {
    const files = splitPatch(diff);
    assert.deepEqual(
      files.map((file) => file.path),
      [
        'keep.txt',
        'layer/a.txt',
        'layer/new.txt',
        'fresh/n.txt',
        'CHANGELOG.md',
        '.claude/skills/x/SKILL.md',
      ]
    );
    assert.ok(files[0]?.text.startsWith('diff --git a/keep.txt') && files[0].text.endsWith('+b\n'));
  });

  it('excludes the boilerplate release history and generated entry points', () => {
    assert.equal(isExcluded('CHANGELOG.md'), true);
    assert.equal(isExcluded('config/project-profile.json'), true);
    assert.equal(isExcluded('.github/prompts/debug-test.prompt.md'), true);
    assert.equal(isExcluded('docs/CHANGELOG.md'), false);
    assert.equal(isExcluded('.github/workflows/ci.yml'), false);
  });

  it('keeps out files and new files of folders the project removed', () => {
    const fromPaths = treePaths('keep.txt\nlayer/a.txt\nconfig/x.json');
    const exists = (rel: string) => rel !== 'layer' && !rel.startsWith('layer/');
    assert.equal(removedByProject('layer/a.txt', fromPaths, exists), true);
    assert.equal(removedByProject('layer/new.txt', fromPaths, exists), true);
    assert.equal(removedByProject('fresh/n.txt', fromPaths, exists), false);
    assert.equal(
      removedByProject('keep.txt', fromPaths, () => false),
      true
    );

    const plan = planUpdate(diff, fromPaths, exists);
    assert.deepEqual(
      plan.apply.map((patch) => patch.path),
      ['keep.txt', 'fresh/n.txt']
    );
    assert.deepEqual(plan.skipped, ['layer/a.txt', 'layer/new.txt']);
    assert.deepEqual(plan.excluded, ['CHANGELOG.md', '.claude/skills/x/SKILL.md']);
    assert.deepEqual(plan.restore, []);
  });

  it('restores a protected file the project removed, when the target release has it', () => {
    const [reference = ''] = PROTECTED;
    const diff = `diff --git a/${reference} b/${reference}\n--- a/${reference}\n+++ b/${reference}\n@@ -1 +1 @@\n-a\n+b\n`;
    const fromPaths = treePaths(reference);
    const missing = () => false;
    const plan = planUpdate(diff, fromPaths, missing, treePaths(reference));
    assert.deepEqual(plan.restore, [reference]);
    assert.deepEqual(plan.skipped, []);
    assert.deepEqual(plan.apply, []);
    assert.deepEqual(planUpdate(diff, fromPaths, missing, new Set()).restore, []);
    assert.deepEqual(planUpdate(diff, fromPaths, () => true, treePaths(reference)).restore, []);
  });

  it('resolves the source from the option, the environment, then the profile', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-source-'));
    try {
      const profile = { boilerplateRepo: 'https://example.test/bp.git' };
      assert.equal(resolveSource('../bp', root, profile, {}), '../bp');
      assert.equal(resolveSource(undefined, root, profile, { BOILERPLATE_SOURCE: '/env' }), '/env');
      assert.equal(resolveSource(undefined, root, profile, {}), 'https://example.test/bp.git');
      assert.throws(() => resolveSource(undefined, root, {}, {}), /No boilerplate source/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

// End to end against real git repositories: a boilerplate with two release tags, and a project
// bootstrapped from the first one that removed a layer and edited a shared file.
describe('updateBoilerplate', () => {
  let tmp = '';
  let boilerplate = '';
  let project = '';
  const silent = () => {};

  const git = (cwd: string, ...args: string[]) => {
    const result = spawnSync(
      'git',
      [
        '-c',
        'user.name=test',
        '-c',
        'user.email=test@example.test',
        '-c',
        'core.autocrlf=false',
        ...args,
      ],
      { cwd, encoding: 'utf8' }
    );
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const write = (root: string, rel: string, content: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  };
  const read = (root: string, rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
  const pkg = (version: string, extra = '') =>
    `{\n  "name": "boilerplate",\n  "version": "${version}",\n  "description": "x",\n  "type": "module",\n  "license": "MIT",\n  "scripts": {\n    "test": "playwright test"${extra}\n  }\n}\n`;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-update-'));
    boilerplate = path.join(tmp, 'boilerplate');
    project = path.join(tmp, 'project');
    fs.mkdirSync(boilerplate);
    git(boilerplate, 'init', '--quiet');
    git(boilerplate, 'config', 'core.autocrlf', 'false');
    write(boilerplate, 'shared.txt', 'line 1\nline 2\nline 3\nline 4\nline 5\n');
    write(boilerplate, 'layer/a.txt', 'layer\n');
    write(boilerplate, 'package.json', pkg('1.0.0'));
    write(boilerplate, 'CHANGELOG.md', '# 1.0.0\n');
    write(boilerplate, 'tests/bootstrap.test.mjs', 'a\nb\nc\nd\ne\nf\ng\nh\n');
    write(boilerplate, 'tests/other.txt', 'other\n');
    write(boilerplate, 'tools/old.txt', 'a\nb\nc\nd\ne\nf\ng\nh\n');
    write(boilerplate, REFERENCE, 'reference 1.0.0\n');
    git(boilerplate, 'add', '-A');
    git(boilerplate, 'commit', '--quiet', '-m', 'v1.0.0');
    git(boilerplate, 'tag', 'playwright-boilerplate-v1.0.0');

    // The project: the 1.0.0 files without the layer, an edit of its own and a profile.
    fs.mkdirSync(project);
    git(project, 'init', '--quiet');
    git(project, 'config', 'core.autocrlf', 'false');
    write(project, 'shared.txt', 'line 1\nline 2\nline 3\nline 4\nline 5 (project)\n');
    write(project, 'package.json', pkg('1.0.0'));
    write(project, 'CHANGELOG.md', '# project\n');
    // Removed tests/bootstrap.test.mjs and the protected reference plan; kept and edited tools/old.txt.
    write(project, 'tests/other.txt', 'other\n');
    write(project, 'tools/old.txt', 'a\nb\nc\nd\ne\nf\ng\nh (project)\n');
    write(
      project,
      'config/project-profile.json',
      `${JSON.stringify({ boilerplateVersion: '1.0.0', boilerplateRepo: boilerplate }, null, 2)}\n`
    );
    git(project, 'add', '-A');
    git(project, 'commit', '--quiet', '-m', 'project');

    write(boilerplate, 'shared.txt', 'line 1 (1.1.0)\nline 2\nline 3\nline 4\nline 5\n');
    write(boilerplate, 'layer/a.txt', 'layer 1.1.0\n');
    write(boilerplate, 'layer/new.txt', 'new in layer\n');
    write(boilerplate, 'tools/new.txt', 'new tool\n');
    write(boilerplate, REFERENCE, 'reference 1.1.0\n');
    write(boilerplate, 'package.json', pkg('1.1.0', ',\n    "runs:compare": "node x.ts"'));
    write(boilerplate, 'CHANGELOG.md', '# 1.1.0\n');
    // Renames: one of a file the project removed, one of a file it kept.
    git(boilerplate, 'mv', 'tests/bootstrap.test.mjs', 'tests/bootstrap.test.ts');
    fs.rmSync(path.join(boilerplate, 'tools/old.txt'));
    write(boilerplate, 'tools/renamed.txt', 'a (1.1.0)\nb\nc\nd\ne\nf\ng\nh\n');
    git(boilerplate, 'add', '-A');
    git(boilerplate, 'commit', '--quiet', '-m', 'v1.1.0');
    git(boilerplate, 'tag', 'playwright-boilerplate-v1.1.0');
  });

  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  function runReadOnly(...args: string[]) {
    const snapshot = () =>
      fs
        .readdirSync(project, { recursive: true, encoding: 'utf8' })
        .sort()
        .map((file) => {
          const full = path.join(project, file);
          const stat = fs.statSync(full, { bigint: true });
          return [file, stat.mtimeNs, stat.isFile() ? fs.readFileSync(full) : null];
        });
    const before = snapshot();
    const script = fileURLToPath(import.meta.resolve('#scripts/harness/update-boilerplate.ts'));
    const result = spawnSync(process.execPath, [script, '--source', boilerplate, ...args], {
      cwd: project,
      env: { ...process.env, GIT_INDEX_FILE: path.join(project, '.git', 'index') },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(snapshot(), before);
    return result.stdout.trim().split(/\r?\n/);
  }

  it('--check exits successfully without writes at the latest version', () => {
    write(project, 'config/project-profile.json', JSON.stringify({ boilerplateVersion: '1.1.0' }));
    assert.deepEqual(runReadOnly('--check'), ['Already up to date — no changes required.']);
  });

  it('--check groups exact paths and skips newly introduced inactive layers without writes', () => {
    write(
      project,
      'config/project-profile.json',
      JSON.stringify({ boilerplateVersion: '1.0.0', layers: ['ui'] })
    );
    write(boilerplate, 'src/tests/api/new.spec.ts', 'api\n');
    write(boilerplate, 'src/tests/ui/new.spec.ts', 'ui\n');
    git(boilerplate, 'add', '-A');
    git(boilerplate, 'commit', '--quiet', '-m', 'new layers');
    git(boilerplate, 'tag', 'playwright-boilerplate-v1.2.0');
    assert.deepEqual(runReadOnly('--check'), [
      'Added:',
      `  ${REFERENCE}`,
      '  src/tests/ui/new.spec.ts',
      '  tools/new.txt',
      '  tools/renamed.txt',
      'Updated:',
      '  config/project-profile.json',
      '  package.json',
      '  shared.txt',
      '  tools/old.txt',
      'Skipped:',
      '  CHANGELOG.md',
      '  layer/a.txt',
      '  layer/new.txt',
      '  src/tests/api/new.spec.ts',
      '  tests/bootstrap.test.ts',
    ]);
  });

  it('leaves the entire repo untouched when a newer release is already integrated', () => {
    updateBoilerplate(project, { dryRun: false, source: boilerplate }, silent);
    git(project, 'checkout', 'HEAD', '--', 'config/project-profile.json');
    write(
      project,
      'package.json',
      read(project, 'package.json').replace('"license": "MIT"', '"license": "ISC"')
    );
    git(project, 'add', '-A');
    git(project, 'commit', '--quiet', '-m', 'backport without bumping the profile');
    const current = ['Already up to date — no changes required.'];
    assert.deepEqual(runReadOnly('--check'), current);
    assert.deepEqual(runReadOnly(), current);
  });

  it('lists the plan in a dry run and changes nothing', () => {
    const result = updateBoilerplate(project, { dryRun: true }, silent);
    assert.equal(result.to, '1.1.0');
    assert.deepEqual(result.applied.sort(), [
      'package.json',
      'shared.txt',
      'tools/new.txt',
      'tools/renamed.txt',
    ]);
    assert.deepEqual(result.skipped.sort(), [
      'layer/a.txt',
      'layer/new.txt',
      'tests/bootstrap.test.ts',
    ]);
    assert.deepEqual(result.excluded, ['CHANGELOG.md']);
    assert.deepEqual(result.restored, [REFERENCE]);
    assert.equal(git(project, 'status', '--porcelain'), '');
  });

  it('merges the release into the project, keeps pruned layers out and its own version', () => {
    const result = updateBoilerplate(project, { dryRun: false }, silent);
    assert.deepEqual(result.conflicts, []);
    assert.equal(
      read(project, 'shared.txt'),
      'line 1 (1.1.0)\nline 2\nline 3\nline 4\nline 5 (project)\n'
    );
    assert.equal(read(project, 'tools/new.txt'), 'new tool\n');
    assert.ok(!fs.existsSync(path.join(project, 'tests/bootstrap.test.ts')));
    assert.ok(!fs.existsSync(path.join(project, 'tools/old.txt')));
    assert.equal(read(project, 'tools/renamed.txt'), 'a (1.1.0)\nb\nc\nd\ne\nf\ng\nh (project)\n');
    assert.ok(!fs.existsSync(path.join(project, 'layer')));
    assert.equal(read(project, REFERENCE), 'reference 1.1.0\n');
    assert.equal(read(project, 'CHANGELOG.md'), '# project\n');
    const pkgAfter = JSON.parse(read(project, 'package.json')) as {
      version: string;
      scripts: Record<string, string>;
    };
    assert.equal(pkgAfter.version, '1.0.0');
    assert.equal(pkgAfter.scripts['runs:compare'], 'node x.ts');
    const profile = JSON.parse(read(project, 'config/project-profile.json')) as {
      boilerplateVersion: string;
    };
    assert.equal(profile.boilerplateVersion, '1.1.0');
    assert.equal(git(project, 'for-each-ref', 'refs/boilerplate'), '');
  });

  it('reports conflicts when the project changed the same lines', () => {
    write(project, 'shared.txt', 'line 1 (project)\nline 2\nline 3\nline 4\nline 5\n');
    git(project, 'commit', '--quiet', '-am', 'edit line 1');
    const result = updateBoilerplate(project, { dryRun: false }, silent);
    assert.deepEqual(result.conflicts, ['shared.txt']);
    assert.match(
      read(project, 'shared.txt'),
      /<<<<<<< [\s\S]*line 1 \(project\)[\s\S]*line 1 \(1\.1\.0\)/
    );
  });

  it('stops on uncommitted changes and when already up to date', () => {
    write(project, 'shared.txt', 'dirty\n');
    assert.throws(
      () => updateBoilerplate(project, { dryRun: false }, silent),
      /uncommitted changes/
    );
    git(project, 'checkout', '--', 'shared.txt');
    assert.equal(updateBoilerplate(project, { dryRun: false, to: '1.0.0' }, silent).upToDate, true);
  });
});
