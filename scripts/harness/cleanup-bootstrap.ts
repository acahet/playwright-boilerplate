// Prunes a project adopting this boilerplate down to what it actually uses, then records the choice
// in config/project-profile.json. Run it through the `bootstrap-repo` skill or by hand:
//
//   npm run setup:cleanup -- --agents=claude,copilot --browsers=chromium,pixel-7 --no-zap
//
//   --agents=<list>     AI assistants to keep: all | claude | copilot | codex (comma-separated).
//                       Deletes the others' files and records `aiAgents` so ai:skills:sync never
//                       recreates them.
//   --browsers=<list>   Projects to keep: chromium, firefox, webkit, all-desktop, pixel-7,
//                       iphone-15. Rewrites playwright.config.ts, the CI browser matrix and the
//                       per-browser test:<name> scripts.
//   --layers=<list>     Testing layers to keep (comma-separated); everything else is pruned:
//                         ui          Browser UI end-to-end tests (src/pages/, POMs, pom-reviewer)
//                         api         Direct HTTP/REST API tests (APIRequestContext, src/models/)
//                         contract    Consumer contract & mock-drift checks (Zod .passthrough() +
//                                     fulfillWithContract)
//                         a11y        WCAG 2.1 AA checks (axe-core, 320px reflow, keyboard/ARIA);
//                                     requires ui
//                         mobile      Mobile viewport emulation (Pixel 7, iPhone 15); requires ui
//                         zap-passive CI-safe OWASP ZAP passive proxy scan
//                         zap-active  Staging-only ZAP active scan + multi-role IDOR checks
//                       Without ui there is no browser: a single `api` project remains.
//                       Presets: ui,api,contract,a11y | api,contract | ui,api,contract,a11y,zap-passive
//   --api-only          Legacy alias for --layers=api,contract.
//   --no-a11y           Legacy: removes axe-core wiring, the a11y config/specs and the accessibility-checks skill.
//   --no-zap            Legacy: removes ZAP config, scripts, workflow and the proxy routing.
//   --no-graphify       Removes the graphify-out/ knowledge graph.
//   --dry-run           Print what would change without touching anything.
//
// Always removes the one-time setup skills (bootstrap-repo, setup-a11y, setup-zap-passive) and the
// bootstrap's own unit tests. Run the skills first when you want what they install. Idempotent; flags you omit change nothing.
//
// Records the active `layers`, `boilerplateRepo` and `boilerplateVersion` in config/project-profile.json
// and never prunes scripts/harness/add-layer.mjs or the add-layer skill: `npm run layer:add` restores
// any pruned layer later.
import { parseObject, isStringMap } from '#scripts/json.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type Agent,
  type ProjectProfile,
  excludedPaths,
  needsAgentsMd,
  parseAgents,
  readProfile,
  serializeAgents,
  writeProfile,
} from '#scripts/ai-agents.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const SETUP_SKILLS = ['bootstrap-repo', 'setup-a11y', 'setup-zap-passive'];

const CLAUDE_AGENTS_DIR = '.claude/agents';

/**
 * Removes one skill from a subagent file: its `  - <skill>` item in the `skills:` frontmatter (and
 * the `skills:` key once the list is empty) and its `` - `.agents/skills/<skill>/SKILL.md` `` line
 * in the read-first list. Everything else is left untouched.
 */
export function dropSkillFromAgent(source: string, skill: string) {
  const header = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(source)?.[0];
  if (!header) return source;
  const frontmatter = header
    .replace(new RegExp(String.raw`^[ \t]+- ${skill}[ \t]*\r?\n`, 'm'), '')
    .replace(/^skills:[ \t]*\r?\n(?![ \t]+- )/m, '');
  const body = source
    .slice(header.length)
    .replace(new RegExp(String.raw`^- \`\.agents/skills/${skill}/SKILL\.md\`[ \t]*\r?\n`, 'm'), '');
  return frontmatter + body;
}

// Tests of the bootstrap itself: they need the full boilerplate, so they fail once a project is pruned.
export const BOOTSTRAP_TESTS = ['unit-tests/harness/cleanup-bootstrap.test.ts'];

// Survive every cleanup so a lean project can grow new layers and take newer releases later.
export const PROTECTED_PATHS = [
  'scripts/harness/add-layer.mjs',
  '.agents/skills/add-layer',
  'scripts/harness/update-boilerplate.ts',
  '.agents/skills/update-boilerplate',
];

export const BOILERPLATE_REPO = 'https://github.com/acahet/playwright-boilerplate.git';

// Lead/worker skill: only meaningful when Claude (worker) and Codex (lead) are both kept.
export const LEAD_WORKER_SKILL = 'delegate-to-claude';

export const BROWSER_CATALOG = {
  chromium: 'Desktop Chrome',
  firefox: 'Desktop Firefox',
  webkit: 'Desktop Safari',
  'pixel-7': 'Pixel 7',
  'iphone-15': 'iPhone 15',
};
type Browser = keyof typeof BROWSER_CATALOG;
interface LayerPrune {
  api: boolean;
  contract: boolean;
  zapPassive: boolean;
  zapActive: boolean;
}
interface Options {
  agents?: Agent[];
  browsers?: Browser[];
  layers?: Layer[];
  prune?: LayerPrune;
  legacyApiOnly?: boolean;
  legacyNoA11y?: boolean;
  legacyNoZap?: boolean;
  apiOnly: boolean;
  a11y: boolean;
  zap: boolean;
  graphify: boolean;
  dryRun: boolean;
}
interface PackageConfig {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
}
const DESKTOP_BROWSERS = ['chromium', 'firefox', 'webkit'];

export const API_PROJECT = 'api';

export const LAYER_CATALOG = {
  ui: 'Browser UI end-to-end tests (src/pages/, POMs, pom-reviewer)',
  api: 'Direct HTTP/REST API functional tests (APIRequestContext, src/models/)',
  contract: 'Consumer contract & mock-drift checks (Zod .passthrough() + fulfillWithContract)',
  a11y: 'WCAG 2.1 AA accessibility checks (axe-core, 320px reflow, keyboard/ARIA); requires ui',
  mobile: 'Mobile device viewport emulation (Pixel 7, iPhone 15); requires ui',
  'zap-passive': 'CI-safe OWASP ZAP passive proxy security scan',
  'zap-active': 'Staging-only OWASP ZAP active attack scan + multi-role IDOR checks',
};
type Layer = keyof typeof LAYER_CATALOG;
const MOBILE_BROWSERS: string[] = ['pixel-7', 'iphone-15'];

/** Layers still enabled once the (possibly legacy) cleanup options are applied. */
export function activeLayers(options: Options, profile: ProjectProfile): string[] {
  if (options.layers) return options.layers;
  const browsers = options.browsers ?? profile.browsers ?? [];
  const hasMobile = browsers.some((name) => MOBILE_BROWSERS.includes(name));
  const dropped = new Set<string>();
  if (options.apiOnly) ['ui', 'a11y', 'mobile'].forEach((n) => dropped.add(n));
  if (!options.a11y) dropped.add('a11y');
  if (!options.zap) ['zap-passive', 'zap-active'].forEach((n) => dropped.add(n));
  if (!hasMobile) dropped.add('mobile');
  const base = Array.isArray(profile.layers) ? profile.layers : Object.keys(LAYER_CATALOG);
  return base.filter((name) => !dropped.has(name));
}

/**
 * @param value e.g. "ui,api,contract,a11y"
 * @returns layer names in catalog order
 */
export function parseLayers(value: string): Layer[] {
  const names = new Set<string>();
  for (const raw of String(value).split(',')) {
    const token = raw.trim().toLowerCase();
    if (!token) continue;
    if (!(token in LAYER_CATALOG)) {
      throw new Error(
        `Unknown layer "${raw.trim()}". Use: ${Object.keys(LAYER_CATALOG).join(', ')}`
      );
    }
    names.add(token);
  }
  if (names.size === 0) throw new Error('--layers needs at least one layer');
  for (const dependent of ['a11y', 'mobile']) {
    if (names.has(dependent) && !names.has('ui')) {
      throw new Error(`Layer "${dependent}" requires the "ui" layer: add ui to --layers`);
    }
  }
  return Object.keys(LAYER_CATALOG).filter((name): name is Layer => names.has(name));
}

const PLAYWRIGHT_CONFIG = 'playwright.config.ts';
const CI_WORKFLOW = '.github/workflows/ci.yml';
const FIXTURE_FILE = 'lib/fixtures/base.ts';

/** Normalize aliases such as all-desktop and Pixel 7 into catalog order. */
export function parseBrowsers(value: string) {
  const names = new Set<string>();
  for (const raw of String(value).split(',')) {
    const token = raw
      .trim()
      .toLowerCase()
      .replaceAll(/[\s_-]/g, '');
    if (!token) continue;
    if (token === 'alldesktop' || token === 'all') DESKTOP_BROWSERS.forEach((n) => names.add(n));
    else if (token === 'pixel7') names.add('pixel-7');
    else if (token === 'iphone15') names.add('iphone-15');
    else if (DESKTOP_BROWSERS.includes(token)) names.add(token);
    else {
      throw new Error(
        `Unknown browser "${raw.trim()}". Use: chromium, firefox, webkit, all-desktop, pixel-7, iphone-15`
      );
    }
  }
  if (names.size === 0) throw new Error('--browsers needs at least one browser');
  return Object.keys(BROWSER_CATALOG).filter((name): name is Browser => names.has(name));
}

export function parseArgs(argv: string[]) {
  const options: Options = {
    agents: undefined,
    browsers: undefined,
    layers: undefined,
    apiOnly: false,
    a11y: true,
    zap: true,
    graphify: true,
    dryRun: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--agents=')) options.agents = parseAgents(arg.slice(9));
    else if (arg.startsWith('--browsers=')) options.browsers = parseBrowsers(arg.slice(11));
    else if (arg.startsWith('--layers=')) options.layers = parseLayers(arg.slice(9));
    else if (arg === '--api-only') options.legacyApiOnly = true;
    else if (arg === '--no-a11y') options.legacyNoA11y = true;
    else if (arg === '--no-zap') options.legacyNoZap = true;
    else if (arg === '--no-graphify') options.graphify = false;
    else if (arg === '--dry-run') options.dryRun = true;
    else
      throw new Error(
        `Unknown option "${arg}". See the header of scripts/harness/cleanup-bootstrap.ts`
      );
  }
  const legacy = (['legacyApiOnly', 'legacyNoA11y', 'legacyNoZap'] as const).filter(
    (key) => options[key]
  );
  if (options.layers && legacy.length > 0) {
    throw new Error(
      '--layers cannot be combined with --api-only, --no-a11y or --no-zap: list the layers to keep instead'
    );
  }
  if (options.legacyApiOnly) options.layers = ['api', 'contract'];
  if (options.legacyNoA11y) options.a11y = false;
  if (options.legacyNoZap) options.zap = false;
  delete options.legacyApiOnly;
  delete options.legacyNoA11y;
  delete options.legacyNoZap;

  if (options.layers) {
    const layers = options.layers;
    const has = (name: Layer) => layers.includes(name);
    options.apiOnly = !has('ui');
    options.a11y = has('a11y');
    options.zap = has('zap-passive') || has('zap-active');
    options.prune = {
      api: !has('api'),
      contract: !has('contract'),
      zapPassive: !has('zap-passive'),
      zapActive: !has('zap-active'),
    };
    if (options.apiOnly && options.browsers) {
      throw new Error(
        '--browsers is mutually exclusive with a layer set without "ui": there is no browser. Drop --browsers or add ui to --layers'
      );
    }
    if (options.browsers) {
      const hasMobile = options.browsers.some((name) => MOBILE_BROWSERS.includes(name));
      if (has('mobile') && !hasMobile) {
        throw new Error('Layer "mobile" needs pixel-7 or iphone-15 in --browsers');
      }
      if (!has('mobile') && hasMobile) {
        throw new Error('--browsers lists a mobile device but the "mobile" layer is not selected');
      }
    }
  }
  if (options.apiOnly && options.browsers && !options.layers) {
    throw new Error(
      '--api-only and --browsers are mutually exclusive: an API-only project has no browser'
    );
  }
  return options;
}

// ---- pure text transforms (each returns the input unchanged when there is nothing to do) ----

export function pruneBrowsersInConfig(source: string, names: Browser[]) {
  const block = names
    .map((name) => `  { name: '${name}', device: '${BROWSER_CATALOG[name]}' },`)
    .join('\n');
  if (!/const browsers = \[[\s\S]*?\] as const;/.test(source)) {
    throw new Error(`${PLAYWRIGHT_CONFIG}: no \`const browsers = [...] as const;\` block to prune`);
  }
  return source.replace(
    /const browsers = \[[\s\S]*?\] as const;/,
    `const browsers = [\n${block}\n] as const;`
  );
}

export function apiOnlyConfig(source: string) {
  return source
    .replace('import { defineConfig, devices } from', 'import { defineConfig } from')
    .replace(/import \{ storageStatePath \} from '@lib\/auth';\n/, '')
    .replace(/const browsers = \[[\s\S]*?\] as const;\n\n/, '')
    .replace(
      / {2}projects: browsers\.flatMap\([\s\S]*\]\),\n\}\);/,
      `  projects: [{ name: '${API_PROJECT}', testMatch: /\\.spec\\.ts$/, grep: suiteGrep }],\n});`
    );
}

export function stripZapProxy(source: string) {
  return source.replace(/^.*ZAP_PROXY_URL.*\n/gm, '');
}

export function pruneBrowsersInCi(source: string, projectNames: string[]) {
  return source.replace(/browser:\s*\[[^\]]*\]/, `browser: [${projectNames.join(', ')}]`);
}

export function apiOnlyFixtures() {
  return `export { test, expect } from '@playwright/test';\n`;
}

export function stripA11yFixture(source: string) {
  return source
    .replace(/import AxeBuilder from '@axe-core\/playwright';\n/, '')
    .replace(/import \{ a11yTags \} from '@config\/a11y\.config';\n/, '')
    .replace(/const accessibility = playwrightTest\.extend<[\s\S]*?\n\}\);\n\n?/, '')
    .replace(/,\s*accessibility(?=\))/, '');
}

export function standaloneClaudeMd(source: string) {
  return source.replace(
    /Follow \[`AGENTS\.md`\]\(AGENTS\.md\)\.[\s\S]*?`\.agents\/skills\/`\./,
    'Read and follow [`docs/ai/repository-guidelines.md`](docs/ai/repository-guidelines.md), the\n' +
      'shared source of truth for this repository. The reusable skills live in `.agents/skills/`.'
  );
}

/** Rebuilds package.json scripts: per-browser `test:<name>` entries match the chosen projects. */
export function updatePackageJson(
  pkg: PackageConfig,
  { browsers, apiOnly, a11y, zap }: Pick<Options, 'browsers' | 'apiOnly' | 'a11y' | 'zap'>
) {
  const next: PackageConfig = { ...pkg, scripts: {}, devDependencies: { ...pkg.devDependencies } };
  const browserScript = (name: string) => `test:${name}`;
  const isBrowserScript = (key: string) =>
    Object.keys(BROWSER_CATALOG).some((n) => key === browserScript(n));
  const wanted = apiOnly ? [] : browsers;
  let emitted = wanted === undefined;
  const emit = () => {
    for (const name of wanted ?? []) {
      next.scripts[browserScript(name)] =
        `playwright test --project=${name} --grep-invert @destructive`;
    }
    emitted = true;
  };
  for (const [key, value] of Object.entries(pkg.scripts)) {
    if (isBrowserScript(key) && wanted !== undefined) {
      if (!emitted) emit();
      continue;
    }
    next.scripts[key] = value;
  }
  if (!emitted) emit();
  if (apiOnly) {
    for (const key of ['test:headed', 'test:ui']) delete next.scripts[key];
  }
  if (!a11y) {
    delete next.scripts['test:a11y'];
    delete next.devDependencies['@axe-core/playwright'];
  }
  if (!zap) delete next.scripts['zap:check'];
  return next;
}

// ---- file operations ----

export function runCleanup({
  root = ROOT,
  options,
  log = console.log,
}: {
  root?: string;
  options: Options;
  log?: (message: string) => void;
}) {
  const changes: string[] = [];
  const note = (message: string) => {
    changes.push(message);
    log(`${options.dryRun ? '[dry-run] ' : ''}${message}`);
  };
  const abs = (rel: string) => path.join(root, rel);
  const remove = (rel: string) => {
    if (PROTECTED_PATHS.includes(rel)) return;
    const skill = /^\.agents\/skills\/([a-z0-9-]+)$/.exec(rel)?.[1];
    if (skill) dropSkillFromAgents(skill);
    if (!fs.existsSync(abs(rel))) return;
    if (!options.dryRun) fs.rmSync(abs(rel), { recursive: true, force: true });
    note(`removed ${rel}`);
  };
  const edit = (rel: string, transform: (source: string) => string) => {
    if (!fs.existsSync(abs(rel))) return;
    const before = fs.readFileSync(abs(rel), 'utf8');
    const after = transform(before);
    if (after === before) return;
    if (!options.dryRun) fs.writeFileSync(abs(rel), after);
    note(`updated ${rel}`);
  };
  // A subagent stops when a file in its read-first list is missing, so a deleted skill leaves the
  // `skills:` frontmatter and the read-first list of every subagent with it.
  function dropSkillFromAgents(skill: string) {
    if (!fs.existsSync(abs(CLAUDE_AGENTS_DIR))) return;
    for (const file of fs.readdirSync(abs(CLAUDE_AGENTS_DIR)).filter((f) => f.endsWith('.md'))) {
      edit(`${CLAUDE_AGENTS_DIR}/${file}`, (source) => dropSkillFromAgent(source, skill));
    }
  }

  const profile = readProfile(root);
  const agents = options.agents ?? parseAgents(profile.aiAgents);
  const removeA11y = !options.a11y;
  const prune: Partial<LayerPrune> = options.prune ?? {};

  // 1. One-time setup skills, and the tests of the bootstrap itself.
  SETUP_SKILLS.forEach((name) => remove(`.agents/skills/${name}`));
  BOOTSTRAP_TESTS.forEach(remove);

  // 2. AI assistants. Claude's hook unit tests import .claude/scripts, so they go with it.
  if (options.agents) {
    excludedPaths(agents).forEach(remove);
    if (!needsAgentsMd(agents)) {
      edit('CLAUDE.md', standaloneClaudeMd);
    }
    if (!(agents.includes('claude') && agents.includes('codex'))) {
      remove(`.agents/skills/${LEAD_WORKER_SKILL}`);
    }
  }

  // 3. UI vs API-only.
  if (options.apiOnly) {
    ['src/pages', 'src/tests/ui', 'src/tests/setup', 'lib/fixtures/page-fixture.ts'].forEach(
      remove
    );
    remove('.agents/skills/pom-reviewer');
    edit(PLAYWRIGHT_CONFIG, apiOnlyConfig);
    edit(FIXTURE_FILE, apiOnlyFixtures);
    edit(CI_WORKFLOW, (source) => pruneBrowsersInCi(source, [API_PROJECT]));
    if (!options.dryRun) writeStarterApiSpec(root, note);
  }

  // 4. Browsers and mobile emulation.
  const { browsers } = options;
  if (browsers) {
    edit(PLAYWRIGHT_CONFIG, (source) => pruneBrowsersInConfig(source, browsers));
    edit(CI_WORKFLOW, (source) => pruneBrowsersInCi(source, browsers));
  }

  // 5. Accessibility.
  if (removeA11y) {
    [
      'src/config/a11y.config.ts',
      'lib/a11y',
      'src/tests/a11y',
      '.agents/skills/accessibility-checks',
    ].forEach(remove);
    edit(FIXTURE_FILE, stripA11yFixture);
  }

  // 5b. Testing layers that are neither UI nor a11y.
  if (prune.api) ['src/tests/api', 'src/models'].forEach(remove);
  if (prune.contract) ['lib/api/contract-route.ts', 'src/tests/contract'].forEach(remove);
  if (prune.zapPassive && options.zap) remove('.github/workflows/zap-passive.yml');
  if (prune.zapActive) {
    [
      'src/tests/security',
      '.github/workflows/zap-active.yml',
      'config/zap/active.json',
      'scripts/security/zap-active.mjs',
    ].forEach(remove);
  }

  // 6. ZAP (config, scripts, proxy routing) goes only when no ZAP layer is kept.
  if (!options.zap) {
    [
      'config/zap',
      'scripts/security',
      'unit-tests/zap',
      '.github/workflows/zap-passive.yml',
      'zap-report.json',
    ].forEach(remove);
    edit(PLAYWRIGHT_CONFIG, stripZapProxy);
  }

  // 7. Graphify.
  if (!options.graphify) remove('graphify-out');

  // 8. package.json and the recorded profile.
  edit('package.json', (source) => {
    const pkg = parseObject(source);
    const { scripts, devDependencies = {} } = pkg;
    if (!isStringMap(scripts) || !isStringMap(devDependencies))
      throw new TypeError('Invalid scripts or devDependencies in package.json');
    const updated = updatePackageJson(
      { ...pkg, scripts, devDependencies },
      {
        browsers: options.browsers,
        apiOnly: options.apiOnly,
        a11y: !removeA11y,
        zap: options.zap,
      }
    );
    return `${JSON.stringify(updated, null, 2)}\n`;
  });

  const nextProfile = { ...profile };
  if (options.agents) nextProfile.aiAgents = serializeAgents(agents);
  if (options.browsers) nextProfile.browsers = options.browsers;
  nextProfile.layers = activeLayers(options, profile);
  nextProfile.boilerplateRepo ??= BOILERPLATE_REPO;
  nextProfile.boilerplateVersion ??= readPackageVersion(root);
  if (options.apiOnly) {
    nextProfile.apiOnly = true;
    delete nextProfile.browsers;
  }
  if (removeA11y) nextProfile.a11y = false;
  if (!options.zap) nextProfile.zap = false;
  if (!options.graphify) nextProfile.graphify = false;
  if (JSON.stringify(nextProfile) !== JSON.stringify(profile)) {
    if (!options.dryRun) writeProfile(root, nextProfile);
    note('updated config/project-profile.json');
  }

  return changes;
}

function readPackageVersion(root: string): string | undefined {
  try {
    const { version } = parseObject(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    return typeof version === 'string' ? version : undefined;
  } catch {
    return undefined;
  }
}

function writeStarterApiSpec(root: string, note: (message: string) => void) {
  const rel = 'src/tests/api/health.spec.ts';
  if (fs.existsSync(path.join(root, rel))) return;
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(
    path.join(root, rel),
    `import { test, expect } from '@fixtures/base';

test('health endpoint responds', async ({ request }) => {
  const response = await request.get('/health');
  expect(response.status()).toBe(200);
});
`
  );
  note(`created ${rel}`);
}

export function nextSteps(options: Options) {
  const steps = ['npm run ai:skills:sync'];
  if (!options.a11y) steps.push('npm install   # refreshes package-lock.json');
  steps.push('npm run format', 'npm run verify:agent');
  return steps;
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`setup:cleanup: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
  const changes = runCleanup({ options });
  if (changes.length === 0) console.log('Nothing to clean up.');
  if (options.dryRun) return;
  if (options.agents) console.log(`\nAI assistants kept: ${options.agents.join(', ')}`);
  console.log('Next:');
  nextSteps(options).forEach((step) => console.log(`  ${step}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
