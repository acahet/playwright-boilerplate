// Adds testing layers that `setup:cleanup --layers=...` pruned, long after the project was bootstrapped.
// Run it through the `add-layer` skill or by hand:
//
//   npm run layer:add -- --layers=a11y,contract
//   npm run layer:add -- --layers=zap-passive --source ../playwright-boilerplate
//
//   --layers=<list>   Layers to add: ui, api, contract, a11y, mobile, zap-passive, zap-active.
//                     a11y and mobile need ui; ui is added automatically when it is not active yet.
//   --source <value>  Local checkout or git URL of the boilerplate. Defaults to BOILERPLATE_SOURCE
//                     (environment or .env), then `boilerplateSource` / `boilerplateRepo` in
//                     config/project-profile.json.
//   --ref <value>     Git ref to read instead of the recorded tag (playwright-boilerplate-v<version>).
//   --no-sync         Skip `npm run ai:skills:sync`.
//   --dry-run         Print what would change without touching anything.
//
// Only copies files that do not exist yet, so src/, tests and a customised playwright.config.ts are
// never overwritten. Shared wiring (fixtures, projects, CI) is left to the layer's setup skill.
// One exception: a restored skill goes back into the `skills:` and read-first lists of every
// subagent in .claude/agents/ whose boilerplate copy preloads it, since setup:cleanup took it out.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROFILE_FILE, readProfile, writeProfile } from '../ai-agents.ts';
import { AGENTS_DIR, addSkillToAgent } from './agent-skills.ts';
import { LAYER_CATALOG, parseLayers } from './cleanup-bootstrap.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const ZAP_FILES = ['config/zap', 'scripts/security', 'unit-tests/zap'];

/** What `setup:cleanup` removes per layer; also what this script restores. */
export const LAYER_FILES = {
  ui: [
    'src/pages',
    'src/tests/ui',
    'src/tests/setup',
    'lib/fixtures/page-fixture.ts',
    '.agents/skills/pom-reviewer',
  ],
  api: ['src/tests/api', 'src/models'],
  contract: ['lib/api/contract-route.ts', 'src/tests/contract'],
  a11y: [
    'src/config/a11y.config.ts',
    'lib/a11y',
    'src/tests/a11y',
    '.agents/skills/accessibility-checks',
    '.agents/skills/setup-a11y',
  ],
  mobile: [],
  'zap-passive': [
    ...ZAP_FILES,
    '.github/workflows/zap-passive.yml',
    '.agents/skills/setup-zap-passive',
  ],
  'zap-active': [
    ...ZAP_FILES,
    'src/tests/security',
    '.github/workflows/zap-active.yml',
    '.agents/skills/setup-zap-passive',
  ],
};

/** package.json entries a layer needs; merged only when missing. */
export const LAYER_PACKAGE = {
  a11y: { scripts: ['test:a11y'], devDependencies: ['@axe-core/playwright'] },
  'zap-passive': { scripts: ['zap:check'], devDependencies: [] },
  'zap-active': { scripts: ['zap:check'], devDependencies: [] },
};

// Where the restored files still need wiring into files this script never touches.
export const LAYER_NEXT = {
  ui: 'run the create-page-object skill: re-add the page fixtures to lib/fixtures/base.ts and the browser projects to playwright.config.ts',
  api: 'add an `api` project to playwright.config.ts (or run the restored specs under an existing project)',
  contract:
    'import fulfillWithContract from lib/api/contract-route.ts in the specs that mock routes',
  a11y: 'run the setup-a11y skill to wire the makeAxeBuilder fixture and the @a11y suite',
  mobile:
    "add 'pixel-7' / 'iphone-15' to the `browsers` array in playwright.config.ts and to the CI matrix",
  'zap-passive': 'run the setup-zap-passive skill to restore the proxy routing and the alert gate',
  'zap-active':
    'run the setup-zap-passive skill, then review config/zap/active.json before staging',
};

const PROFILE_MARKERS = {
  ui: 'src/pages',
  api: 'src/tests/api',
  contract: 'lib/api/contract-route.ts',
  a11y: 'src/config/a11y.config.ts',
  'zap-passive': 'config/zap',
  'zap-active': 'src/tests/security',
};

export function parseArgs(argv) {
  const options = {
    layers: undefined,
    source: undefined,
    ref: undefined,
    sync: true,
    dryRun: false,
  };
  const value = (flag, index) => {
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) throw new Error(`${flag} needs a value`);
    return next;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--layers=')) options.layers = parseRequested(arg.slice(9));
    else if (arg === '--layers') options.layers = parseRequested(value(arg, i++));
    else if (arg.startsWith('--source=')) options.source = arg.slice(9);
    else if (arg === '--source') options.source = value(arg, i++);
    else if (arg.startsWith('--ref=')) options.ref = arg.slice(6);
    else if (arg === '--ref') options.ref = value(arg, i++);
    else if (arg === '--no-sync') options.sync = false;
    else if (arg === '--dry-run') options.dryRun = true;
    else
      throw new Error(`Unknown option "${arg}". See the header of scripts/harness/add-layer.mjs`);
  }
  if (!options.layers) {
    throw new Error(`--layers is required. Use: ${Object.keys(LAYER_CATALOG).join(', ')}`);
  }
  return options;
}

// Dependencies are resolved against the active layers later, so only validate the names here.
function parseRequested(value) {
  const names = [];
  for (const raw of String(value).split(',')) {
    const token = raw.trim().toLowerCase();
    if (!token) continue;
    if (!(token in LAYER_CATALOG)) {
      throw new Error(
        `Unknown layer "${raw.trim()}". Use: ${Object.keys(LAYER_CATALOG).join(', ')}`
      );
    }
    names.push(token);
  }
  if (names.length === 0) throw new Error('--layers needs at least one layer');
  return parseLayers(['ui', ...names].join(',')).filter((name) => names.includes(name));
}

/** Layers currently enabled: the recorded profile, else inferred from files that still exist. */
export function currentLayers(root, profile) {
  if (Array.isArray(profile.layers)) return profile.layers;
  const browsers = profile.browsers ?? [];
  return Object.keys(LAYER_CATALOG).filter((name) => {
    if (name === 'mobile') return browsers.some((b) => b === 'pixel-7' || b === 'iphone-15');
    return fs.existsSync(path.join(root, PROFILE_MARKERS[name]));
  });
}

/**
 * @returns {{ add: string[], present: string[], implied: string[] }} `add` is in catalog order and
 * includes `ui` when a11y/mobile need it and it is not active.
 */
export function resolveLayers(requested, active) {
  const wanted = new Set(requested);
  const implied = [];
  if ((wanted.has('a11y') || wanted.has('mobile')) && !wanted.has('ui') && !active.includes('ui')) {
    wanted.add('ui');
    implied.push('ui');
  }
  const ordered = Object.keys(LAYER_CATALOG).filter((name) => wanted.has(name));
  return {
    add: ordered.filter((name) => !active.includes(name)),
    present: ordered.filter((name) => active.includes(name)),
    implied,
  };
}

/** `--source` > BOILERPLATE_SOURCE (environment, then .env) > profile. */
export function resolveSource({ option, env = process.env, root, profile }) {
  if (option) return option;
  if (env.BOILERPLATE_SOURCE) return env.BOILERPLATE_SOURCE;
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) {
    const match = fs.readFileSync(envFile, 'utf8').match(/^\s*BOILERPLATE_SOURCE\s*=\s*(.+?)\s*$/m);
    const fromFile = match?.[1].replace(/^(['"])(.*)\1$/, '$2');
    if (fromFile) return fromFile;
  }
  const fromProfile = profile.boilerplateSource ?? profile.boilerplateRepo;
  if (fromProfile) return fromProfile;
  throw new Error(
    'No boilerplate source: pass --source <path-or-url>, set BOILERPLATE_SOURCE in .env, or add boilerplateRepo to config/project-profile.json'
  );
}

export function versionTag(version) {
  return `playwright-boilerplate-v${version}`;
}

const git = (args, cwd) => spawnSync('git', args, { cwd, encoding: 'utf8' });

/**
 * Materialises the boilerplate at `ref`. A local directory without .git is used as-is.
 * @returns {{ dir: string, cleanup: () => void }}
 */
export function fetchSource({ source, ref, root }) {
  if (source.startsWith('-')) throw new Error(`Invalid --source "${source}"`);
  const local = path.resolve(root, source);
  const isDir = fs.existsSync(local) && fs.statSync(local).isDirectory();
  if (isDir && local === root) throw new Error('--source points at this repository itself');
  if (isDir && !fs.existsSync(path.join(local, '.git'))) return { dir: local, cleanup() {} };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-add-'));
  const dir = path.join(tmp, 'boilerplate');
  const args = ['clone', '--quiet', '--depth', '1'];
  if (ref) args.push('--branch', ref);
  args.push('--', isDir ? local : source, dir);
  const result = git(args);
  if (result.status !== 0) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw new Error(
      `Could not read ${source}${ref ? ` at ${ref}` : ''}: ${result.stderr.trim() || 'git clone failed'}. Use --ref to pick another tag or branch`
    );
  }
  return { dir, cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

// Copies files that do not exist yet. Returns the relative paths created and skipped.
function copyMissing(from, to, rel, copied, skipped) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(from)) {
      if (entry === '.git' || entry === 'node_modules') continue;
      copyMissing(path.join(from, entry), path.join(to, entry), `${rel}/${entry}`, copied, skipped);
    }
  } else if (fs.existsSync(to)) {
    skipped.push(rel);
  } else {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    copied.push(rel);
  }
}

/** Adds the missing script / devDependency entries of `layers`; existing entries win. */
export function mergePackageJson(pkg, sourcePkg, layers) {
  const next = {
    ...pkg,
    scripts: { ...pkg.scripts },
    devDependencies: { ...pkg.devDependencies },
  };
  const added = [];
  for (const layer of layers) {
    const wanted = LAYER_PACKAGE[layer];
    if (!wanted) continue;
    for (const key of wanted.scripts) {
      if (!(key in next.scripts) && sourcePkg.scripts?.[key]) {
        next.scripts[key] = sourcePkg.scripts[key];
        added.push(`script ${key}`);
      }
    }
    for (const key of wanted.devDependencies) {
      if (!(key in next.devDependencies) && sourcePkg.devDependencies?.[key]) {
        next.devDependencies[key] = sourcePkg.devDependencies[key];
        added.push(`devDependency ${key}`);
      }
    }
  }
  return { pkg: next, added };
}

export function updateProfile(profile, active, added) {
  const next = { ...profile };
  const layers = new Set([...active, ...added]);
  next.layers = Object.keys(LAYER_CATALOG).filter((name) => layers.has(name));
  if (added.includes('ui')) delete next.apiOnly;
  if (added.includes('a11y')) delete next.a11y;
  if (added.some((name) => name.startsWith('zap-'))) delete next.zap;
  return next;
}

export function addLayers({ root = ROOT, sourceDir, layers, dryRun = false, log = console.log }) {
  const prefix = dryRun ? '[dry-run] ' : '';
  const profile = readProfile(root);
  const active = currentLayers(root, profile);
  const { add, present, implied } = resolveLayers(layers, active);
  implied.forEach((name) => log(`Adding "${name}" too: the requested layers need it`));
  present.forEach((name) => log(`Layer "${name}" is already active, skipping`));

  const result = {
    added: add,
    copied: [],
    skipped: [],
    missing: [],
    packageChanges: [],
    agents: [],
  };
  if (add.length === 0) return result;

  for (const layer of add) {
    for (const rel of LAYER_FILES[layer]) {
      const from = path.join(sourceDir, rel);
      if (!fs.existsSync(from)) {
        if (!result.missing.includes(rel)) result.missing.push(rel);
        continue;
      }
      if (dryRun) {
        const stat = fs.statSync(from);
        const files = stat.isDirectory() ? listFiles(from, rel) : [rel];
        for (const file of files) {
          if (fs.existsSync(path.join(root, file))) result.skipped.push(file);
          else result.copied.push(file);
        }
      } else {
        copyMissing(from, path.join(root, rel), rel, result.copied, result.skipped);
      }
    }
  }
  result.copied = [...new Set(result.copied)];
  result.skipped = [...new Set(result.skipped)];
  result.copied.forEach((file) => log(`${prefix}added ${file}`));
  result.skipped.forEach((file) => log(`${prefix}kept existing ${file}`));
  result.missing.forEach((rel) => log(`not in the boilerplate source: ${rel}`));

  result.agents = restoreAgentSkills({ root, sourceDir, layers: add, dryRun });
  result.agents.forEach((change) => log(`${prefix}updated ${change}`));

  const packageFile = path.join(root, 'package.json');
  const sourcePackage = path.join(sourceDir, 'package.json');
  if (fs.existsSync(packageFile) && fs.existsSync(sourcePackage)) {
    const merged = mergePackageJson(
      JSON.parse(fs.readFileSync(packageFile, 'utf8')),
      JSON.parse(fs.readFileSync(sourcePackage, 'utf8')),
      add
    );
    result.packageChanges = merged.added;
    if (merged.added.length > 0) {
      if (!dryRun) fs.writeFileSync(packageFile, `${JSON.stringify(merged.pkg, null, 2)}\n`);
      log(`${prefix}updated package.json (${merged.added.join(', ')})`);
    }
  }

  if (!dryRun) {
    writeProfile(root, updateProfile(profile, active, add));
    log(`updated ${PROFILE_FILE}`);
  }
  return result;
}

/**
 * Puts the skills of the added layers back into the project's subagents, wherever the boilerplate's
 * copy of the same subagent preloads them.
 * @returns {string[]} One "<agent file> (preloads <skill>)" entry per change.
 */
export function restoreAgentSkills({ root, sourceDir, layers, dryRun = false }) {
  const skills = new Set(
    layers
      .flatMap((layer) => LAYER_FILES[layer])
      .map((rel) => /^\.agents\/skills\/([a-z0-9-]+)$/.exec(rel)?.[1])
      .filter((skill) => skill && fs.existsSync(path.join(sourceDir, '.agents/skills', skill)))
  );
  const agentsDir = path.join(root, AGENTS_DIR);
  if (skills.size === 0 || !fs.existsSync(agentsDir)) return [];
  const changes = [];
  for (const name of fs
    .readdirSync(agentsDir)
    .filter((file) => file.endsWith('.md'))
    .sort()) {
    const reference = path.join(sourceDir, AGENTS_DIR, name);
    if (!fs.existsSync(reference)) continue;
    const referenceText = fs.readFileSync(reference, 'utf8');
    const file = path.join(agentsDir, name);
    const before = fs.readFileSync(file, 'utf8');
    let after = before;
    for (const skill of skills) {
      const next = addSkillToAgent(after, referenceText, skill);
      if (next !== after) changes.push(`${AGENTS_DIR}/${name} (preloads ${skill})`);
      after = next;
    }
    if (after !== before && !dryRun) fs.writeFileSync(file, after);
  }
  return changes;
}

function listFiles(dir, rel) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '.git' || entry.name === 'node_modules') return [];
    const child = `${rel}/${entry.name}`;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), child) : [child];
  });
}

export function nextSteps(added, packageChanges = []) {
  const steps = added.map((name) => `${name}: ${LAYER_NEXT[name]}`);
  if (packageChanges.some((change) => change.startsWith('devDependency'))) {
    steps.push('npm install   # installs the new devDependencies');
  }
  steps.push('npm run format', 'npm run verify:agent');
  return steps;
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`layer:add: ${error.message}`);
    process.exit(1);
  }
  let fetched;
  try {
    const profile = readProfile(ROOT);
    const source = resolveSource({ option: options.source, root: ROOT, profile });
    const ref =
      options.ref ?? (profile.boilerplateVersion && versionTag(profile.boilerplateVersion));
    if (!ref) console.warn('layer:add: no boilerplateVersion recorded; reading the default branch');
    fetched = fetchSource({ source, ref, root: ROOT });
    const result = addLayers({
      sourceDir: fetched.dir,
      layers: options.layers,
      dryRun: options.dryRun,
    });
    if (options.dryRun || result.added.length === 0) {
      if (result.added.length === 0) console.log('Nothing to add.');
      return;
    }
    if (options.sync) {
      const sync = spawnSync('npm', ['run', 'ai:skills:sync'], { cwd: ROOT, stdio: 'inherit' });
      if (sync.status !== 0) throw new Error('npm run ai:skills:sync failed');
    }
    console.log('\nNext:');
    nextSteps(result.added, result.packageChanges).forEach((step) => console.log(`  ${step}`));
  } catch (error) {
    console.error(`layer:add: ${error.message}`);
    process.exitCode = 1;
  } finally {
    fetched?.cleanup();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
