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
//   --api-only          No UI: removes src/pages, UI specs, auth setup, the page fixtures and the
//                       pom-reviewer skill; leaves a single `api` project.
//   --no-a11y           Removes axe-core wiring, the a11y config/specs and the accessibility-checks skill.
//   --no-zap            Removes ZAP config, scripts, workflow and the proxy routing.
//   --no-graphify       Removes the graphify-out/ knowledge graph.
//   --dry-run           Print what would change without touching anything.
//
// Always removes the one-time setup skills (bootstrap-repo, setup-a11y, setup-zap-passive). Run
// them first when you want what they install. Idempotent; flags you omit change nothing.
import { parseObject, isStringMap } from '#scripts/json.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type Agent,
  excludedPaths,
  needsAgentsMd,
  parseAgents,
  readProfile,
  serializeAgents,
  writeProfile,
} from '#scripts/ai-agents.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const SETUP_SKILLS = ['bootstrap-repo', 'setup-a11y', 'setup-zap-passive'];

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
interface Options {
  agents?: Agent[];
  browsers?: Browser[];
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
    apiOnly: false,
    a11y: true,
    zap: true,
    graphify: true,
    dryRun: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--agents=')) options.agents = parseAgents(arg.slice(9));
    else if (arg.startsWith('--browsers=')) options.browsers = parseBrowsers(arg.slice(11));
    else if (arg === '--api-only') options.apiOnly = true;
    else if (arg === '--no-a11y') options.a11y = false;
    else if (arg === '--no-zap') options.zap = false;
    else if (arg === '--no-graphify') options.graphify = false;
    else if (arg === '--dry-run') options.dryRun = true;
    else
      throw new Error(
        `Unknown option "${arg}". See the header of scripts/harness/cleanup-bootstrap.ts`
      );
  }
  if (options.apiOnly && options.browsers) {
    throw new Error(
      '--api-only and --browsers are mutually exclusive: an API-only project has no browser'
    );
  }
  if (options.apiOnly) options.a11y = false;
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

  const profile = readProfile(root);
  const agents = options.agents ?? parseAgents(profile.aiAgents);
  const removeA11y = !options.a11y;

  // 1. One-time setup skills.
  SETUP_SKILLS.forEach((name) => remove(`.agents/skills/${name}`));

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

  // 6. Passive ZAP.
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
