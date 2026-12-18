import { parseObject, isObject } from '#scripts/json.ts';
import { readProfile, type Agent } from '#scripts/ai-agents.ts';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAiSkills } from '#scripts/check-ai-skills.ts';
import { applySync, planSync } from '#scripts/sync-ai-skills.ts';
import {
  apiOnlyConfig,
  parseArgs,
  parseBrowsers,
  parseLayers,
  pruneBrowsersInCi,
  pruneBrowsersInConfig,
  LEAD_WORKER_SKILL,
  dropSkillFromAgent,
  runCleanup,
  stripA11yFixture,
  stripZapProxy,
  standaloneClaudeMd,
  updatePackageJson,
} from '#scripts/harness/cleanup-bootstrap.ts';

const CONFIG = `import { defineConfig, devices } from '@playwright/test';
import { storageStatePath } from '@lib/auth';

const browsers = [
  { name: 'chromium', device: 'Desktop Chrome' },
  { name: 'firefox', device: 'Desktop Firefox' },
  { name: 'webkit', device: 'Desktop Safari' },
] as const;

const suiteGrep = undefined;

export default defineConfig({
  use: { baseURL: 'x', proxy: process.env.ZAP_PROXY_URL ? { server: process.env.ZAP_PROXY_URL } : undefined },
  projects: browsers.flatMap(({ name, device }) => [
    { name: \`\${name}-setup\`, use: { ...devices[device] } },
    { name, grep: suiteGrep },
  ]),
});
`;

describe('parseBrowsers', () => {
  it('accepts engines, mobile presets and all-desktop in any spelling', () => {
    assert.deepEqual(parseBrowsers('webkit, chromium'), ['chromium', 'webkit']);
    assert.deepEqual(parseBrowsers('all-desktop'), ['chromium', 'firefox', 'webkit']);
    assert.deepEqual(parseBrowsers('Chromium,Pixel 7,iPhone_15'), [
      'chromium',
      'pixel-7',
      'iphone-15',
    ]);
  });

  it('rejects unknown browsers and empty lists', () => {
    assert.throws(() => parseBrowsers('chrome'), /Unknown browser "chrome"/);
    assert.throws(() => parseBrowsers(' , '), /at least one/);
  });
});

describe('parseArgs', () => {
  it('reads every documented flag', () => {
    const options = parseArgs([
      '--agents=claude,copilot',
      '--browsers=chromium',
      '--no-a11y',
      '--no-zap',
      '--dry-run',
    ]);
    assert.deepEqual(options.agents, ['claude', 'copilot']);
    assert.deepEqual(options.browsers, ['chromium']);
    assert.equal(options.a11y, false);
    assert.equal(options.zap, false);
    assert.equal(options.dryRun, true);
  });

  it('treats --api-only as no UI, no a11y, and incompatible with --browsers', () => {
    const options = parseArgs(['--api-only']);
    assert.equal(options.apiOnly, true);
    assert.equal(options.a11y, false);
    assert.throws(() => parseArgs(['--api-only', '--browsers=chromium']), /mutually exclusive/);
  });

  it('maps --api-only to --layers=api,contract', () => {
    const options = parseArgs(['--api-only']);
    assert.deepEqual(options.layers, ['api', 'contract']);
    assert.equal(options.apiOnly, true);
    assert.equal(options.a11y, false);
  });

  it('derives the legacy switches from --layers', () => {
    const options = parseArgs(['--layers=ui,api,contract,a11y']);
    assert.deepEqual([options.apiOnly, options.a11y, options.zap], [false, true, false]);
    assert.deepEqual(options.prune, {
      api: false,
      contract: false,
      zapPassive: true,
      zapActive: true,
    });
    assert.equal(parseArgs(['--layers=ui,zap-active']).zap, true);
  });

  it('validates layers and their combinations', () => {
    assert.throws(() => parseLayers('ui,bogus'), /Unknown layer "bogus"/);
    assert.throws(() => parseLayers('api,a11y'), /"a11y" requires the "ui" layer/);
    assert.throws(() => parseLayers('api,mobile'), /"mobile" requires the "ui" layer/);
    assert.throws(() => parseLayers(' , '), /at least one/);
    assert.throws(() => parseArgs(['--layers=api', '--browsers=chromium']), /no browser/);
    assert.throws(() => parseArgs(['--layers=ui', '--browsers=pixel-7']), /"mobile" layer is not/);
    assert.throws(() => parseArgs(['--layers=ui,mobile', '--browsers=chromium']), /needs pixel-7/);
    assert.throws(() => parseArgs(['--layers=ui', '--no-zap']), /cannot be combined/);
  });

  it('rejects unknown flags and agents', () => {
    assert.throws(() => parseArgs(['--nope']), /Unknown option/);
    assert.throws(() => parseArgs(['--agents=cursor']), /Unknown AI agent/);
  });
});

describe('text transforms', () => {
  it('prunes the browsers array, keeping mobile presets', () => {
    const out = pruneBrowsersInConfig(CONFIG, ['chromium', 'iphone-15']);
    assert.match(out, /name: 'iphone-15', device: 'iPhone 15'/);
    assert.ok(!out.includes('Desktop Firefox'));
    assert.ok(out.includes('browsers.flatMap'));
  });

  it('fails loudly when the browsers block is missing', () => {
    assert.throws(
      () => pruneBrowsersInConfig('export default {}', ['chromium']),
      /no `const browsers/
    );
  });

  it('rewrites the CI matrix', () => {
    const ci = '        browser: [chromium, firefox, webkit]\n';
    assert.equal(
      pruneBrowsersInCi(ci, ['chromium', 'pixel-7']),
      '        browser: [chromium, pixel-7]\n'
    );
  });

  it('turns the config into a single api project', () => {
    const out = apiOnlyConfig(CONFIG);
    assert.match(out, /import \{ defineConfig \} from/);
    assert.ok(!out.includes('storageStatePath') && !out.includes('browsers'));
    assert.match(
      out,
      /projects: \[\{ name: 'api', testMatch: \/\\\.spec\\\.ts\$\/, grep: suiteGrep \}\]/
    );
  });

  it('removes the ZAP proxy routing only', () => {
    const out = stripZapProxy('use: {\n  a: 1,\n  proxy: process.env.ZAP_PROXY_URL ? 1 : 2,\n}\n');
    assert.equal(out, 'use: {\n  a: 1,\n}\n');
  });

  it('removes the axe fixture from the merged tests', () => {
    const source = `import { mergeTests, test as playwrightTest } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { a11yTags } from '@config/a11y.config';

const accessibility = playwrightTest.extend<{ makeAxeBuilder: () => AxeBuilder }>({
  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags([...a11yTags]));
  },
});

export const test = mergeTests(pages, failureContext, accessibility);
`;
    const out = stripA11yFixture(source);
    assert.ok(!/axe|accessibility|a11y/i.test(out.replace('mergeTests', '')));
    assert.match(out, /mergeTests\(pages, failureContext\)/);
  });

  it('makes CLAUDE.md self-contained once AGENTS.md is gone', () => {
    const source =
      'Follow [`AGENTS.md`](AGENTS.md). It points to `docs/ai/repository-guidelines.md`, the shared source\nof truth for this repository, and lists the reusable skills in `.agents/skills/`.\n';
    const out = standaloneClaudeMd(source);
    assert.ok(!out.includes('AGENTS.md'));
    assert.match(out, /docs\/ai\/repository-guidelines\.md/);
  });

  it('drops a deleted skill from a subagent preload and read-first list only', () => {
    const agent =
      '---\nname: a\ntools: Read\nskills:\n  - discover-test-scenarios\n  - accessibility-checks\n---\n\nRead:\n\n- `.agents/skills/discover-test-scenarios/SKILL.md`\n- `.agents/skills/accessibility-checks/SKILL.md`\n- `docs/ai/repository-guidelines.md`\n';
    const out = dropSkillFromAgent(agent, 'accessibility-checks');
    assert.ok(!out.includes('accessibility-checks'));
    assert.match(out, /skills:\n {2}- discover-test-scenarios\n---/);
    assert.match(out, /- `\.agents\/skills\/discover-test-scenarios\/SKILL\.md`\n- `docs/);
    const none = dropSkillFromAgent(out, 'discover-test-scenarios');
    assert.ok(!none.includes('skills:') && none.startsWith('---\nname: a\ntools: Read\n---\n'));
    assert.equal(dropSkillFromAgent(none, 'debug-test'), none);
  });
});

describe('updatePackageJson', () => {
  const pkg = {
    scripts: {
      test: 't',
      'test:chromium': 'c',
      'test:firefox': 'f',
      'test:webkit': 'w',
      'test:list': 'l',
      'test:a11y': 'a',
      'zap:check': 'z',
    },
    devDependencies: { '@axe-core/playwright': '4.0.0', zod: '1' },
  };
  const keep = { a11y: true, zap: true, apiOnly: false };

  it('keeps one test script per selected project, in place', () => {
    const out = updatePackageJson(pkg, { ...keep, browsers: ['chromium', 'pixel-7'] });
    assert.deepEqual(Object.keys(out.scripts), [
      'test',
      'test:chromium',
      'test:pixel-7',
      'test:list',
      'test:a11y',
      'zap:check',
    ]);
    assert.match(out.scripts['test:pixel-7'] ?? '', /--project=pixel-7/);
  });

  it('leaves browser scripts alone when no browsers were chosen', () => {
    assert.deepEqual(updatePackageJson(pkg, { ...keep, browsers: undefined }), pkg);
  });

  it('drops the a11y and zap wiring when those capabilities are off', () => {
    const out = updatePackageJson(pkg, { ...keep, browsers: undefined, a11y: false, zap: false });
    assert.ok(!('test:a11y' in out.scripts) && !('zap:check' in out.scripts));
    assert.deepEqual(out.devDependencies, { zod: '1' });
  });
});

describe('runCleanup', () => {
  let root: string;
  const write = (rel: string, content = 'x') => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  };
  const exists = (rel: string) => fs.existsSync(path.join(root, rel));
  const run = (args: string[]) => runCleanup({ root, options: parseArgs(args), log: () => {} });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'cleanup-'));
    for (const skill of [
      'bootstrap-repo',
      'setup-a11y',
      'setup-zap-passive',
      'accessibility-checks',
      'pom-reviewer',
      'debug-test',
    ]) {
      write(`.agents/skills/${skill}/SKILL.md`);
    }
    for (const file of [
      '.claude/settings.json',
      '.claude/agents/test-writer.md',
      'unit-tests/hooks/guard-paths.test.mjs',
      '.github/prompts/a.prompt.md',
      '.github/copilot-instructions.md',
      'AGENTS.md',
      'src/pages/example/ExamplePage.ts',
      'src/tests/ui/a.spec.ts',
      'src/tests/setup/auth.ui.setup.ts',
      'config/zap/zap.config.json',
      'scripts/security/zap-passive-check.mjs',
      'graphify-out/graph.json',
      'unit-tests/harness/cleanup-bootstrap.test.ts',
    ]) {
      write(file);
    }
    write(
      'CLAUDE.md',
      'Follow [`AGENTS.md`](AGENTS.md). It points to `docs/ai/repository-guidelines.md`, the shared source\nof truth for this repository, and lists the reusable skills in `.agents/skills/`.\n'
    );
    write('config/project-profile.json', '{\n  "aiAgents": "all"\n}\n');
    write('playwright.config.ts', CONFIG);
    write(
      'lib/fixtures/base.ts',
      "import { mergeTests } from '@playwright/test';\nexport const test = mergeTests(pages, failureContext);\n"
    );
    write('lib/fixtures/page-fixture.ts');
    write('.github/workflows/ci.yml', '        browser: [chromium, firefox, webkit]\n');
    write(
      'package.json',
      JSON.stringify({ scripts: { 'test:firefox': 'f' }, devDependencies: {} })
    );
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('only removes the one-time setup skills and bootstrap tests when no flags are given', () => {
    run([]);
    assert.ok(!exists('.agents/skills/bootstrap-repo') && !exists('.agents/skills/setup-a11y'));
    assert.ok(!exists('.agents/skills/setup-zap-passive'));
    assert.ok(!exists('unit-tests/harness/cleanup-bootstrap.test.ts'));
    assert.ok(exists('.agents/skills/accessibility-checks') && exists('.claude/settings.json'));
    assert.ok(exists('.claude/agents/test-writer.md'));
    assert.ok(exists('config/zap/zap.config.json') && exists('src/pages'));
  });

  it('keeps Copilot only: removes Claude files and records it in the profile', () => {
    run(['--agents=copilot']);
    assert.ok(!exists('.claude') && !exists('CLAUDE.md') && !exists('unit-tests/hooks'));
    assert.ok(!exists('.claude/agents/test-writer.md'));
    assert.ok(exists('.github/prompts') && exists('AGENTS.md'));
    assert.equal(readProfile(root).aiAgents, 'copilot');
  });

  it('keeps Claude only: removes AGENTS.md and Copilot files, CLAUDE.md stays standalone', () => {
    run(['--agents=claude']);
    assert.ok(
      !exists('AGENTS.md') &&
        !exists('.github/prompts') &&
        !exists('.github/copilot-instructions.md')
    );
    assert.ok(exists('.claude/settings.json'));
    assert.ok(!fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8').includes('AGENTS.md'));
  });

  it('keeps Codex only: AGENTS.md survives, both vendor folders go', () => {
    run(['--agents=codex']);
    assert.ok(exists('AGENTS.md') && exists('.agents/skills/debug-test'));
    assert.ok(!exists('.claude') && !exists('.github/prompts') && !exists('CLAUDE.md'));
  });

  it('prunes browsers in config, CI and package.json', () => {
    run(['--browsers=chromium,pixel-7']);
    assert.ok(
      !fs.readFileSync(path.join(root, 'playwright.config.ts'), 'utf8').includes('Desktop Safari')
    );
    assert.equal(
      fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8').trim(),
      'browser: [chromium, pixel-7]'
    );
    const scripts = parseObject(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;
    assert.ok(isObject(scripts));
    assert.deepEqual(Object.keys(scripts), ['test:chromium', 'test:pixel-7']);
  });

  it('removes the UI layer and pom-reviewer for API-only projects', () => {
    run(['--api-only']);
    for (const gone of [
      'src/pages',
      'src/tests/ui',
      'src/tests/setup',
      'lib/fixtures/page-fixture.ts',
      '.agents/skills/pom-reviewer',
      '.agents/skills/accessibility-checks',
    ]) {
      assert.ok(!exists(gone), gone);
    }
    assert.ok(exists('src/tests/api/health.spec.ts'));
    assert.match(fs.readFileSync(path.join(root, 'playwright.config.ts'), 'utf8'), /name: 'api'/);
    assert.equal(readProfile(root).apiOnly, true);
  });

  it('--layers=api,contract prunes UI, a11y, ZAP and records the layers', () => {
    fs.mkdirSync(path.join(root, 'lib/api'), { recursive: true });
    fs.writeFileSync(path.join(root, 'lib/api/contract-route.ts'), '');
    run(['--layers=api,contract']);
    for (const gone of ['src/pages', 'src/tests/ui', 'config/zap', '.agents/skills/pom-reviewer']) {
      assert.ok(!exists(gone), gone);
    }
    assert.ok(exists('lib/api/contract-route.ts') && exists('src/tests/api/health.spec.ts'));
    const profile = parseObject(
      fs.readFileSync(path.join(root, 'config/project-profile.json'), 'utf8')
    );
    assert.deepEqual(profile.layers, ['api', 'contract']);
  });

  it('--layers=ui,a11y prunes api, contract and ZAP layers but keeps UI and a11y', () => {
    fs.mkdirSync(path.join(root, 'src/models'), { recursive: true });
    fs.mkdirSync(path.join(root, 'src/tests/api'), { recursive: true });
    fs.writeFileSync(path.join(root, 'src/models/user.ts'), '');
    fs.mkdirSync(path.join(root, 'lib/api'), { recursive: true });
    fs.writeFileSync(path.join(root, 'lib/api/contract-route.ts'), '');
    run(['--layers=ui,a11y']);
    assert.ok(!exists('src/models') && !exists('src/tests/api'));
    assert.ok(!exists('lib/api/contract-route.ts') && !exists('config/zap'));
    assert.ok(exists('src/pages') && exists('.agents/skills/pom-reviewer'));
    assert.ok(exists('.agents/skills/accessibility-checks'));
  });

  it('--layers keeps ZAP infrastructure when only zap-active is selected', () => {
    run(['--layers=ui,zap-active']);
    assert.ok(exists('config/zap'));
    assert.ok(!exists('.github/workflows/zap-passive.yml'));
    assert.ok(!exists('.agents/skills/accessibility-checks'));
  });

  it('removes ZAP and graphify on request', () => {
    run(['--no-zap', '--no-graphify']);
    assert.ok(!exists('config/zap') && !exists('scripts/security') && !exists('graphify-out'));
    assert.ok(
      !fs.readFileSync(path.join(root, 'playwright.config.ts'), 'utf8').includes('ZAP_PROXY_URL')
    );
  });

  it('changes nothing in a dry run, and is idempotent otherwise', () => {
    run(['--agents=copilot', '--no-zap', '--dry-run']);
    assert.ok(exists('.claude') && exists('config/zap') && exists('.agents/skills/bootstrap-repo'));
    run(['--agents=copilot', '--no-zap']);
    assert.deepEqual(run(['--agents=copilot', '--no-zap']), []);
  });
});

describe('runCleanup pruning matrix on a copy of the repository', () => {
  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const COPIED = [
    '.agents',
    '.claude',
    '.github',
    'AGENTS.md',
    'CLAUDE.md',
    'config',
    'scripts',
    'package.json',
    'playwright.config.ts',
    'lib',
    'src',
    'unit-tests/hooks',
  ];
  let root: string;
  const exists = (rel: string) => fs.existsSync(path.join(root, rel));
  const run = (args: string[]) => runCleanup({ root, options: parseArgs(args), log: () => {} });
  const skillsOk = (agents: Agent[]) => {
    const { outdated, stale } = planSync({ root, agents });
    applySync({ root, outdated, stale, log: () => {} });
    assert.deepEqual(checkAiSkills({ root, agents }), []);
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'cleanup-matrix-'));
    for (const rel of COPIED) {
      const src = path.join(REPO, rel);
      if (!fs.existsSync(src)) continue;
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.cpSync(src, path.join(root, rel), { recursive: true });
    }
    fs.mkdirSync(path.join(root, '.agents/skills', LEAD_WORKER_SKILL), { recursive: true });
    fs.writeFileSync(
      path.join(root, '.agents/skills', LEAD_WORKER_SKILL, 'SKILL.md'),
      `---\nname: ${LEAD_WORKER_SKILL}\ndescription: Codex lead hands bounded work to a Claude worker.\n---\n\nBody.\n`
    );
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('Copilot-only + UI + a11y + no ZAP', () => {
    run(['--agents=copilot', '--browsers=chromium', '--no-zap']);
    for (const gone of [
      '.claude',
      'CLAUDE.md',
      `.agents/skills/${LEAD_WORKER_SKILL}`,
      '.agents/skills/setup-a11y',
      '.agents/skills/setup-zap-passive',
      '.agents/skills/bootstrap-repo',
      'config/zap',
    ]) {
      assert.ok(!exists(gone), gone);
    }
    assert.ok(exists('AGENTS.md') && exists('.github/prompts') && exists('src/pages'));
    assert.ok(exists('.agents/skills/accessibility-checks'));
    skillsOk(['copilot']);
    assert.ok(exists('.github/prompts/debug-test.prompt.md'));
    assert.ok(!exists('.github/prompts/setup-a11y.prompt.md'));
  });

  it('API-only + Codex-only', () => {
    run(['--agents=codex', '--api-only', '--no-a11y', '--no-zap']);
    for (const gone of [
      'src/pages',
      '.agents/skills/pom-reviewer',
      '.agents/skills/accessibility-checks',
      '.claude',
      '.github/prompts',
    ]) {
      assert.ok(!exists(gone), gone);
    }
    assert.ok(exists('AGENTS.md') && exists('src/tests/api/health.spec.ts'));
    skillsOk(['codex']);
    assert.ok(
      !fs
        .readFileSync(path.join(root, 'AGENTS.md'), 'utf8')
        .includes('(.agents/skills/pom-reviewer/')
    );
  });

  it('Claude + no a11y: subagents stop preloading and reading the deleted skill', () => {
    run(['--agents=claude', '--layers=ui']);
    assert.ok(!exists('.agents/skills/accessibility-checks'));
    skillsOk(['claude']);
    const discoverer = fs.readFileSync(
      path.join(root, '.claude/agents/scenario-discoverer.md'),
      'utf8'
    );
    assert.ok(!discoverer.includes('  - accessibility-checks\n'));
    assert.ok(!discoverer.includes('.agents/skills/accessibility-checks/'));
    assert.ok(discoverer.includes('  - discover-test-scenarios\n'));
    assert.ok(discoverer.includes('- `.agents/skills/discover-test-scenarios/SKILL.md`'));
  });

  it('Lead/Worker: delegate-to-claude survives only with both claude and codex', () => {
    run(['--agents=claude,codex']);
    assert.ok(exists(`.agents/skills/${LEAD_WORKER_SKILL}`));
    skillsOk(['claude', 'codex']);
    for (const single of ['claude', 'codex', 'claude,copilot']) {
      fs.rmSync(root, { recursive: true, force: true });
      root = fs.mkdtempSync(path.join(os.tmpdir(), 'cleanup-matrix-'));
      for (const rel of COPIED) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.cpSync(path.join(REPO, rel), path.join(root, rel), { recursive: true });
      }
      fs.mkdirSync(path.join(root, '.agents/skills', LEAD_WORKER_SKILL), { recursive: true });
      fs.writeFileSync(
        path.join(root, '.agents/skills', LEAD_WORKER_SKILL, 'SKILL.md'),
        `---\nname: ${LEAD_WORKER_SKILL}\ndescription: Worker.\n---\n`
      );
      run([`--agents=${single}`]);
      assert.ok(!exists(`.agents/skills/${LEAD_WORKER_SKILL}`), single);
    }
  });
});
