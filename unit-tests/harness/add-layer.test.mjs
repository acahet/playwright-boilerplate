import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addLayers,
  currentLayers,
  fetchSource,
  mergePackageJson,
  parseArgs,
  resolveLayers,
  resolveSource,
  versionTag,
} from '../../scripts/harness/add-layer.mjs';
import {
  parseArgs as parseCleanupArgs,
  runCleanup,
} from '../../scripts/harness/cleanup-bootstrap.ts';
import {
  AGENTS_DIR,
  addSkillToAgent,
  dropSkillFromAgent,
} from '../../scripts/harness/agent-skills.ts';

describe('parseArgs', () => {
  it('reads layers and the source in both spellings', () => {
    const a = parseArgs(['--layers=contract,api', '--source', '../bp', '--dry-run', '--no-sync']);
    assert.deepEqual(a.layers, ['api', 'contract']);
    assert.deepEqual([a.source, a.dryRun, a.sync], ['../bp', true, false]);
    assert.deepEqual(parseArgs(['--layers', 'zap-passive', '--ref=v1']).layers, ['zap-passive']);
  });

  it('rejects missing, unknown and malformed input', () => {
    assert.throws(() => parseArgs([]), /--layers is required/);
    assert.throws(() => parseArgs(['--layers=bogus']), /Unknown layer "bogus"/);
    assert.throws(() => parseArgs(['--layers=a11y', '--source']), /needs a value/);
    assert.throws(() => parseArgs(['--layers=a11y', '--nope']), /Unknown option/);
  });
});

describe('resolveLayers', () => {
  it('adds ui when a11y or mobile need it and it is not active', () => {
    assert.deepEqual(resolveLayers(['a11y'], ['api']), {
      add: ['ui', 'a11y'],
      present: [],
      implied: ['ui'],
    });
    assert.deepEqual(resolveLayers(['mobile'], ['ui']).implied, []);
  });

  it('skips layers that are already active', () => {
    const r = resolveLayers(['a11y', 'contract'], ['ui', 'a11y']);
    assert.deepEqual([r.add, r.present], [['contract'], ['a11y']]);
  });
});

describe('resolveSource', () => {
  let root;
  beforeEach(() => (root = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-src-'))));
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('prefers the flag, then the environment, then .env, then the profile', () => {
    const profile = { boilerplateRepo: 'https://example.test/bp.git' };
    assert.equal(
      resolveSource({ option: 'a', env: { BOILERPLATE_SOURCE: 'b' }, root, profile }),
      'a'
    );
    assert.equal(resolveSource({ env: { BOILERPLATE_SOURCE: 'b' }, root, profile }), 'b');
    fs.writeFileSync(path.join(root, '.env'), 'X=1\nBOILERPLATE_SOURCE="../c"\n');
    assert.equal(resolveSource({ env: {}, root, profile }), '../c');
    fs.rmSync(path.join(root, '.env'));
    assert.equal(resolveSource({ env: {}, root, profile }), profile.boilerplateRepo);
    assert.equal(
      resolveSource({ env: {}, root, profile: { boilerplateSource: 'p', ...profile } }),
      'p'
    );
  });

  it('fails when nothing is configured', () => {
    assert.throws(() => resolveSource({ env: {}, root, profile: {} }), /No boilerplate source/);
  });
});

describe('mergePackageJson', () => {
  it('adds only missing entries of the requested layers', () => {
    const source = {
      scripts: { 'test:a11y': 'pw a11y', 'zap:check': 'z' },
      devDependencies: { '@axe-core/playwright': '4.0.0' },
    };
    const { pkg, added } = mergePackageJson(
      { scripts: { 'zap:check': 'mine' }, devDependencies: {} },
      source,
      ['a11y', 'zap-passive']
    );
    assert.equal(pkg.scripts['zap:check'], 'mine');
    assert.equal(pkg.scripts['test:a11y'], 'pw a11y');
    assert.deepEqual(added, ['script test:a11y', 'devDependency @axe-core/playwright']);
  });
});

describe('addLayers', () => {
  let root;
  let source;
  const write = (base, rel, content = 'x') => {
    fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
    fs.writeFileSync(path.join(base, rel), content);
  };
  const read = (base, rel) => fs.readFileSync(path.join(base, rel), 'utf8');
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  const profile = () => JSON.parse(read(root, 'config/project-profile.json'));
  const run = (layers, extra = {}) =>
    addLayers({ root, sourceDir: source, layers, log: () => {}, ...extra });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-root-'));
    source = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-bp-'));
    write(
      root,
      'config/project-profile.json',
      JSON.stringify({ aiAgents: 'all', layers: ['ui'], apiOnly: true, a11y: false })
    );
    write(root, 'package.json', JSON.stringify({ scripts: { test: 't' }, devDependencies: {} }));
    write(root, 'playwright.config.ts', 'mine');
    write(root, 'src/tests/ui/a.spec.ts', 'mine');
    write(
      source,
      'package.json',
      JSON.stringify({
        scripts: { 'test:a11y': 'pw' },
        devDependencies: { '@axe-core/playwright': '4.0.0' },
      })
    );
    write(source, 'playwright.config.ts', 'boilerplate');
    write(source, 'src/config/a11y.config.ts', 'a11y');
    write(source, 'lib/a11y/axe.ts', 'axe');
    write(source, 'src/tests/a11y/home.spec.ts', 'spec');
    write(source, '.agents/skills/setup-a11y/SKILL.md', 'skill');
    write(source, 'lib/api/contract-route.ts', 'route');
    write(source, 'src/tests/ui/a.spec.ts', 'boilerplate');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(source, { recursive: true, force: true });
  });

  it('restores only the requested layers and never overwrites existing files', () => {
    write(root, 'src/tests/a11y/home.spec.ts', 'mine');
    const result = run(['a11y', 'contract']);
    assert.deepEqual(result.added, ['contract', 'a11y']);
    assert.equal(read(root, 'src/tests/a11y/home.spec.ts'), 'mine');
    assert.equal(read(root, 'playwright.config.ts'), 'mine');
    assert.equal(read(root, 'src/tests/ui/a.spec.ts'), 'mine');
    assert.ok(exists('lib/a11y/axe.ts') && exists('.agents/skills/setup-a11y/SKILL.md'));
    assert.ok(exists('lib/api/contract-route.ts'));
    assert.ok(result.skipped.includes('src/tests/a11y/home.spec.ts'));
    assert.ok(result.missing.includes('src/tests/contract'));
  });

  it('merges package.json and appends the layers to the profile', () => {
    run(['a11y']);
    const pkg = JSON.parse(read(root, 'package.json'));
    assert.equal(pkg.scripts['test:a11y'], 'pw');
    assert.equal(pkg.devDependencies['@axe-core/playwright'], '4.0.0');
    const p = profile();
    assert.deepEqual(p.layers, ['ui', 'a11y']);
    assert.ok(!('a11y' in p) && p.apiOnly === true && p.aiAgents === 'all');
  });

  it('adds ui when the project has none and clears apiOnly', () => {
    write(root, 'config/project-profile.json', JSON.stringify({ layers: ['api'], apiOnly: true }));
    const result = run(['a11y']);
    assert.deepEqual(result.added, ['ui', 'a11y']);
    const p = profile();
    assert.deepEqual(p.layers, ['ui', 'api', 'a11y']);
    assert.ok(!('apiOnly' in p));
  });

  it('changes nothing in a dry run and is idempotent otherwise', () => {
    const before = read(root, 'config/project-profile.json');
    const dry = run(['a11y'], { dryRun: true });
    assert.ok(dry.copied.includes('lib/a11y/axe.ts'));
    assert.ok(!exists('lib/a11y') && read(root, 'config/project-profile.json') === before);
    run(['a11y']);
    const again = run(['a11y']);
    assert.deepEqual([again.added, again.copied], [[], []]);
  });

  it('infers active layers from the files when the profile has none', () => {
    write(root, 'config/project-profile.json', '{}');
    write(root, 'lib/api/contract-route.ts');
    write(root, 'src/pages/Home.ts');
    assert.deepEqual(currentLayers(root, {}), ['ui', 'contract']);
  });
});

describe('fetchSource', () => {
  it('uses a local directory without git as is, and refuses the project itself', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-local-'));
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-me-'));
    try {
      assert.equal(fetchSource({ source: dir, root }).dir, dir);
      assert.throws(() => fetchSource({ source: root, root }), /this repository itself/);
      assert.throws(() => fetchSource({ source: '--upload-pack=x', root }), /Invalid --source/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('names the release tag', () => {
    assert.equal(versionTag('1.1.0'), 'playwright-boilerplate-v1.1.0');
  });
});

describe('cleanup keeps the ability to add layers', () => {
  let root;
  const write = (rel, content = 'x') => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  };
  const profile = () =>
    JSON.parse(fs.readFileSync(path.join(root, 'config/project-profile.json'), 'utf8'));

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-clean-'));
    write('scripts/harness/add-layer.mjs');
    write('.agents/skills/add-layer/SKILL.md');
    write('.agents/skills/bootstrap-repo/SKILL.md');
    write('src/tests/api/a.spec.ts');
    write('package.json', JSON.stringify({ version: '1.2.3', scripts: {}, devDependencies: {} }));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('never prunes add-layer and records layers, repo and version', () => {
    runCleanup({ root, options: parseCleanupArgs(['--layers=ui']), log: () => {} });
    assert.ok(fs.existsSync(path.join(root, 'scripts/harness/add-layer.mjs')));
    assert.ok(fs.existsSync(path.join(root, '.agents/skills/add-layer/SKILL.md')));
    assert.ok(!fs.existsSync(path.join(root, '.agents/skills/bootstrap-repo')));
    const p = profile();
    assert.deepEqual(p.layers, ['ui']);
    assert.match(p.boilerplateRepo, /playwright-boilerplate/);
    assert.equal(p.boilerplateVersion, '1.2.3');
  });

  it('keeps a recorded version and derives layers from legacy flags', () => {
    write('config/project-profile.json', JSON.stringify({ boilerplateVersion: '1.1.0' }));
    runCleanup({ root, options: parseCleanupArgs(['--no-a11y', '--no-zap']), log: () => {} });
    const p = profile();
    assert.equal(p.boilerplateVersion, '1.1.0');
    assert.deepEqual(p.layers, ['ui', 'api', 'contract']);
  });
});

describe('addSkillToAgent', () => {
  const reference =
    '---\nname: a\nskills:\n  - one\n  - two\n  - three\n---\n\nYour first action is to read these files completely:\n\n- `.agents/skills/one/SKILL.md`\n- `.agents/skills/two/SKILL.md`\n- `.agents/skills/three/SKILL.md`\n- `docs/ai/repository-guidelines.md`\n';

  it('undoes dropSkillFromAgent for any skill, at the reference position', () => {
    for (const skill of ['one', 'two', 'three']) {
      const pruned = dropSkillFromAgent(reference, skill);
      assert.notEqual(pruned, reference);
      assert.equal(addSkillToAgent(pruned, reference, skill), reference, skill);
    }
    const bare = ['one', 'two', 'three'].reduce(dropSkillFromAgent, reference);
    assert.ok(!bare.includes('skills:'));
    const rebuilt = ['two', 'one', 'three'].reduce(
      (source, skill) => addSkillToAgent(source, reference, skill),
      bare
    );
    assert.equal(rebuilt, reference);
  });

  it('changes nothing when the reference does not preload the skill or it is already there', () => {
    assert.equal(addSkillToAgent(reference, reference, 'two'), reference);
    const pruned = dropSkillFromAgent(reference, 'two');
    assert.equal(addSkillToAgent(pruned, pruned, 'two'), pruned);
  });
});

describe('subagent skills survive a cleanup and layer:add round trip', () => {
  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const COPIED = [
    '.agents',
    '.claude/agents',
    'config',
    'package.json',
    'playwright.config.ts',
    'lib',
    'src',
  ];
  let root;
  const agent = (dir, name) => fs.readFileSync(path.join(dir, AGENTS_DIR, `${name}.md`), 'utf8');
  const cleanup = (args) => runCleanup({ root, options: parseCleanupArgs(args), log: () => {} });
  const add = (layers) => addLayers({ root, sourceDir: REPO, layers, log: () => {} });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-agents-'));
    for (const rel of COPIED) {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.cpSync(path.join(REPO, rel), path.join(root, rel), { recursive: true });
    }
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('a11y: scenario-discoverer loses accessibility-checks, then gets it back as shipped', () => {
    cleanup(['--layers=ui']);
    assert.ok(!agent(root, 'scenario-discoverer').includes('accessibility-checks/SKILL.md'));
    assert.ok(!agent(root, 'scenario-discoverer').includes('  - accessibility-checks\n'));
    const result = add(['a11y']);
    assert.deepEqual(result.agents, [
      `${AGENTS_DIR}/scenario-discoverer.md (preloads accessibility-checks)`,
    ]);
    assert.equal(agent(root, 'scenario-discoverer'), agent(REPO, 'scenario-discoverer'));
  });

  it('ui: test-writer loses pom-reviewer on an API-only project, then gets it back', () => {
    cleanup(['--layers=api,contract']);
    assert.ok(!agent(root, 'test-writer').includes('pom-reviewer'));
    add(['ui']);
    assert.equal(agent(root, 'test-writer'), agent(REPO, 'test-writer'));
  });

  it('a dry run reports the change and writes nothing', () => {
    cleanup(['--layers=ui']);
    const before = agent(root, 'scenario-discoverer');
    const result = addLayers({
      root,
      sourceDir: REPO,
      layers: ['a11y'],
      dryRun: true,
      log: () => {},
    });
    assert.equal(result.agents.length, 1);
    assert.equal(agent(root, 'scenario-discoverer'), before);
  });
});
