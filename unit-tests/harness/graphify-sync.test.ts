import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildManifest,
  classifyArtifact,
  endpointPaths,
  exportedNames,
  extractDetails,
  locatorKeys,
  mergeIndex,
  renderMarkdown,
  updateGraphifyOut,
  schemaNames,
} from '#scripts/harness/graphify-sync.ts';

describe('classifyArtifact', () => {
  it('maps domain files to their kind', () => {
    assert.equal(classifyArtifact('src/pages/example/ExamplePage.ts'), 'PageObject');
    assert.equal(classifyArtifact('src/pages/example/ExampleLocators.ts'), 'Locators');
    assert.equal(classifyArtifact('src/pages/example/ExampleActions.ts'), 'Actions');
    assert.equal(classifyArtifact('src/models/user/user.schema.ts'), 'Schema');
    assert.equal(classifyArtifact('src/data/example.data.ts'), 'TestData');
    assert.equal(classifyArtifact('lib/api/endpoints/users.ts'), 'Endpoint');
    assert.equal(classifyArtifact('docs/troubleshooting.md'), 'Troubleshooting');
  });

  it('ignores everything else', () => {
    for (const file of [
      'src/tests/ui/example/example.spec.ts',
      'lib/fixtures/base.ts',
      'docs/ai/repository-guidelines.md',
      'src/pages/example/notes.md',
    ]) {
      assert.equal(classifyArtifact(file), null, file);
    }
  });
});

describe('extractors', () => {
  it('lists exported classes, functions, constants and types', () => {
    const source = [
      'export class LoginPage {}',
      'export async function login() {}',
      'export const userSchema = {};',
      'export type User = {};',
      'const hidden = 1;',
    ].join('\n');
    assert.deepEqual(exportedNames(source), ['LoginPage', 'User', 'login', 'userSchema']);
  });

  // The example page object is absent in API-only projects (npm run setup:cleanup -- --api-only).
  const hasExamplePage = fs.existsSync('src/pages/example/ExampleLocators.ts');
  it('reads locator keys from the real example page object', { skip: !hasExamplePage }, () => {
    const source = fs.readFileSync('src/pages/example/ExampleLocators.ts', 'utf8');
    assert.deepEqual(locatorKeys(source), [
      'displayName',
      'error',
      'nameValidation',
      'signIn',
      'signOut',
      'welcome',
    ]);
    assert.deepEqual(extractDetails('Locators', source).exports, ['ExampleLocators']);
  });

  it('reads endpoint paths and schema names', () => {
    const endpoints = [
      "const BASE = '/api/users';",
      'export const usersEndpoints = {',
      '  list: BASE,',
      '  byId: (id: string) => `${BASE}/${id}`,',
      "  search: '/api/users/search',",
      '};',
    ].join('\n');
    assert.deepEqual(endpointPaths(endpoints), ['/api/users', '/api/users/search']);
    assert.deepEqual(
      schemaNames(
        'export const userSchema = z.object({});\nexport const id = 5;\nexport const listSchema = z.array(userSchema);'
      ),
      ['listSchema', 'userSchema']
    );
  });

  it('lists troubleshooting headings', () => {
    assert.deepEqual(
      extractDetails(
        'Troubleshooting',
        '# Troubleshooting\n\n## Strict mode violation\n\n### ZodError\n'
      ).headings,
      ['Strict mode violation', 'ZodError']
    );
  });
});

describe('buildManifest', () => {
  const files: Record<string, string> = {
    'src/pages/login/LoginLocators.ts':
      'export class LoginLocators {\n  readonly submit: Locator;\n}',
    'src/pages/example/ExamplePage.ts': 'export class ExamplePage {}',
    'lib/api/endpoints/users.ts': "export const users = { list: '/api/users' };",
    'docs/troubleshooting.md': '## Timeout\n',
    'package.json': '{}',
  };
  const read = (file: string) => files[file] ?? null;

  it('separates new from changed, drops unrelated files and sorts by kind', () => {
    const manifest = buildManifest(
      {
        changed: ['src/pages/example/ExamplePage.ts', 'package.json', 'docs/troubleshooting.md'],
        untracked: ['src/pages/login/LoginLocators.ts', 'lib/api/endpoints/users.ts'],
      },
      read
    );
    assert.equal(manifest.total, 4);
    assert.deepEqual(manifest.counts, {
      Endpoint: 1,
      Locators: 1,
      PageObject: 1,
      Troubleshooting: 1,
    });
    assert.deepEqual(
      manifest.artifacts.map((a) => [a.kind, a.status]),
      [
        ['Endpoint', 'new'],
        ['Locators', 'new'],
        ['PageObject', 'changed'],
        ['Troubleshooting', 'changed'],
      ]
    );
    assert.deepEqual(manifest.artifacts[0]?.endpointPaths, ['/api/users']);
    assert.deepEqual(manifest.artifacts[1]?.locatorKeys, ['submit']);
  });

  it('counts a file listed as both changed and untracked once, as new', () => {
    const file = 'src/pages/example/ExamplePage.ts';
    const manifest = buildManifest({ changed: [file], untracked: [file] }, read);
    assert.equal(manifest.total, 1);
    assert.equal(manifest.artifacts[0]?.status, 'new');
  });

  it('reports deleted artifacts as removed', () => {
    const manifest = buildManifest({ changed: ['src/data/old.data.ts'] }, () => null);
    assert.deepEqual(manifest, {
      total: 0,
      counts: {},
      artifacts: [],
      removed: ['src/data/old.data.ts'],
    });
  });

  it('is empty when nothing relevant changed', () => {
    assert.equal(buildManifest({ changed: ['package.json'] }, read).total, 0);
  });
});

describe('mergeIndex', () => {
  const NOW = new Date('2026-01-01T00:00:00Z');

  it('adds and replaces entries by file and drops removed files', () => {
    const existing = {
      entries: {
        'src/data/old.data.ts': { kind: 'TestData', exports: ['old'] },
        'src/pages/a/APage.ts': { kind: 'PageObject', exports: ['Stale'] },
      },
    };
    const manifest: ReturnType<typeof buildManifest> = {
      total: 1,
      counts: { PageObject: 1 },
      artifacts: [
        { file: 'src/pages/a/APage.ts', kind: 'PageObject', status: 'changed', exports: ['APage'] },
      ],
      removed: ['src/data/old.data.ts'],
    };
    const index = mergeIndex(existing, manifest, NOW);
    assert.equal(index.updatedAt, '2026-01-01T00:00:00.000Z');
    assert.deepEqual(index.entries, {
      'src/pages/a/APage.ts': { kind: 'PageObject', exports: ['APage'] },
    });
  });

  it('starts a fresh index when none exists', () => {
    const index = mergeIndex(undefined, { total: 0, counts: {}, artifacts: [], removed: [] }, NOW);
    assert.deepEqual(index.entries, {});
  });
});

describe('renderMarkdown', () => {
  it('lists artifacts with their extracted names', () => {
    const manifest = buildManifest(
      { untracked: ['src/pages/login/LoginLocators.ts'] },
      () => 'export class LoginLocators {\n  readonly submit: Locator;\n}'
    );
    const markdown = renderMarkdown(manifest);
    assert.match(markdown, /\*\*Locators\*\* `src\/pages\/login\/LoginLocators\.ts` \(new\)/);
    assert.match(markdown, /locatorKeys: submit/);
  });

  it('says so when nothing changed', () => {
    assert.match(renderMarkdown(buildManifest({})), /No domain artifacts changed/);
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
