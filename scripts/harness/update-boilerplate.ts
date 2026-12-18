// Brings a project that was bootstrapped from this boilerplate up to a newer boilerplate release.
//
//   npm run boilerplate:update                      to the latest release
//   npm run boilerplate:update -- --to 1.3.0        to one release
//   npm run boilerplate:update -- --dry-run         list what would change
//
//   --to <version>    Target release (default: the newest playwright-boilerplate-v* tag at the source).
//   --from <version>  Release the project is on (default: boilerplateVersion in config/project-profile.json).
//   --source <value>  Git URL or local clone of the boilerplate. Defaults to BOILERPLATE_SOURCE
//                     (environment, then .env), then boilerplateSource / boilerplateRepo in the profile.
//   --dry-run         Print the files that would be applied and skipped, change nothing.
//
// It applies the boilerplate's own changes between the two release tags with a three-way merge, so
// project edits are kept and real clashes become conflict markers. A file or folder the project
// removed (a pruned layer or assistant) stays removed, and so do new files inside it, except the
// PROTECTED files, which are restored whole from the target release. Generated
// skill entry points are rebuilt by `npm run ai:skills:sync` instead of patched. The package
// version and the boilerplate's changelog are the project's own and are never touched.
//
// Self-contained (Node built-ins and git only) so a project on an older release can run it once
// from the target tag before it has the command:
//   git fetch <boilerplate-url> tag playwright-boilerplate-v<to> --no-tags
//   git show playwright-boilerplate-v<to>:scripts/harness/update-boilerplate.ts > update-boilerplate.ts
//   node update-boilerplate.ts --to <to>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROFILE_FILE = 'config/project-profile.json';
export const TAG_PREFIX = 'playwright-boilerplate-v';
const REF_NAMESPACE = 'refs/boilerplate';

/**
 * Paths never patched: the boilerplate's release history, the project's own profile (the update
 * records the new version itself) and generated entry points.
 */
export const EXCLUDED = [
  'CHANGELOG.md',
  '.release-please-manifest.json',
  'config/project-profile.json',
  '.claude/skills/',
  '.github/prompts/',
];

/**
 * Files the project must keep. One the project removed is restored whole from the target release
 * instead of staying removed: the QA subagents stop when the reference plan is missing. Kept in
 * step with REFERENCE_PLAN in agent-skills.ts by unit-tests/agents/agent-skills.test.ts (this file
 * stays self-contained, so it cannot import it).
 */
export const PROTECTED = ['docs/test-plans/example-order-checkout.md'];

export interface UpdateArgs {
  to?: string;
  from?: string;
  source?: string;
  dryRun: boolean;
}

export function parseUpdateArgs(argv: string[]): UpdateArgs {
  const args: UpdateArgs = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const [name, inline] = arg.includes('=')
      ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)]
      : [arg, undefined];
    const value = () => {
      const next = inline ?? argv[++i];
      if (!next || next.startsWith('--')) throw new Error(`${name} needs a value`);
      return next;
    };
    if (name === '--to') args.to = value().replace(/^v/, '');
    else if (name === '--from') args.from = value().replace(/^v/, '');
    else if (name === '--source') args.source = value();
    else if (arg === '--dry-run') args.dryRun = true;
    else
      throw new Error(
        `Unknown option "${arg}". See the header of scripts/harness/update-boilerplate.ts`
      );
  }
  return args;
}

export function versionTag(version: string) {
  return `${TAG_PREFIX}${version}`;
}

function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Newest release version in `git ls-remote --tags` output. */
export function latestVersion(lsRemote: string): string | undefined {
  const versions = new Set<string>();
  for (const line of lsRemote.split('\n')) {
    const match = line.match(/refs\/tags\/playwright-boilerplate-v(\d+\.\d+\.\d+)$/);
    if (match?.[1]) versions.add(match[1]);
  }
  return [...versions].sort(compareVersions).at(-1);
}

export function isNewer(to: string, from: string) {
  return compareVersions(to, from) > 0;
}

export interface FilePatch {
  /** Path in the target release. */
  path: string;
  /** Path in the old release: differs from `path` only for a rename. */
  source: string;
  text: string;
}

/** Splits `git diff` output into one patch per file, keyed by the path in the target. */
export function splitPatch(diff: string): FilePatch[] {
  const files: FilePatch[] = [];
  for (const chunk of diff.split(/^(?=diff --git )/m)) {
    if (!chunk.startsWith('diff --git ')) continue;
    const header = chunk.slice(0, chunk.indexOf('\n'));
    const match = header.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (!match?.[1] || !match[2]) continue;
    const renamedFrom = chunk.match(/^rename from (.+)$/m)?.[1];
    const renamedTo = chunk.match(/^rename to (.+)$/m)?.[1];
    files.push({
      path: renamedTo ?? match[2],
      source: renamedFrom ?? (renamedTo ? match[1] : match[2]),
      text: chunk,
    });
  }
  return files;
}

export function isExcluded(file: string) {
  return EXCLUDED.some((entry) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry));
}

/**
 * A path is skipped when the project removed it, or removed the deepest folder above it that the
 * boilerplate already had at the `from` release (a pruned layer or assistant).
 */
export function removedByProject(
  file: string,
  fromPaths: Set<string>,
  existsInProject: (rel: string) => boolean
) {
  let current = file;
  while (current && current !== '.') {
    if (fromPaths.has(current)) return !existsInProject(current);
    current = path.posix.dirname(current);
  }
  return false;
}

/** Every file and folder of a git tree listing. */
export function treePaths(lsTree: string) {
  const paths = new Set<string>();
  for (const file of lsTree.split('\n').filter(Boolean)) {
    let current = file;
    while (current && current !== '.') {
      paths.add(current);
      current = path.posix.dirname(current);
    }
  }
  return paths;
}

export interface Plan {
  apply: FilePatch[];
  skipped: string[];
  excluded: string[];
  /** Protected files the project lacks; written whole from the target release. */
  restore: string[];
}

export function planUpdate(
  diff: string,
  fromPaths: Set<string>,
  existsInProject: (rel: string) => boolean,
  toPaths = new Set<string>()
): Plan {
  const restore = PROTECTED.filter((file) => toPaths.has(file) && !existsInProject(file));
  const plan: Plan = { apply: [], skipped: [], excluded: [], restore };
  for (const patch of splitPatch(diff)) {
    if (restore.includes(patch.path)) continue;
    if (isExcluded(patch.path)) plan.excluded.push(patch.path);
    // A rename is judged by its old path: a file the project removed stays removed under its new name.
    else if (removedByProject(patch.source, fromPaths, existsInProject))
      plan.skipped.push(patch.path);
    else plan.apply.push(patch);
  }
  return plan;
}

function git(args: string[], cwd: string, input?: string) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    input,
    maxBuffer: 256 * 1024 * 1024,
  });
  return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function gitOk(args: string[], cwd: string, what: string) {
  const result = git(args, cwd);
  if (result.status !== 0)
    throw new Error(`${what}: ${result.stderr.trim() || `git ${args[0]} failed`}`);
  return result.stdout;
}

function readJson(file: string): Record<string, unknown> {
  const value: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`${file} is not a JSON object`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown) {
  return typeof value === 'string' && value ? value : undefined;
}

/** `--source` > BOILERPLATE_SOURCE (environment, then .env) > profile. */
export function resolveSource(
  option: string | undefined,
  root: string,
  profile: Record<string, unknown>,
  env: NodeJS.ProcessEnv = process.env
) {
  if (option) return option;
  if (env.BOILERPLATE_SOURCE) return env.BOILERPLATE_SOURCE;
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) {
    const match = fs.readFileSync(envFile, 'utf8').match(/^\s*BOILERPLATE_SOURCE\s*=\s*(.+?)\s*$/m);
    const fromFile = match?.[1]?.replace(/^(['"])(.*)\1$/, '$2');
    if (fromFile) return fromFile;
  }
  const fromProfile = text(profile.boilerplateSource) ?? text(profile.boilerplateRepo);
  if (fromProfile) return fromProfile;
  throw new Error(
    'No boilerplate source: pass --source <url-or-clone>, set BOILERPLATE_SOURCE, or add boilerplateRepo to config/project-profile.json'
  );
}

export interface UpdateResult {
  from: string;
  to: string;
  applied: string[];
  skipped: string[];
  excluded: string[];
  restored: string[];
  conflicts: string[];
  upToDate: boolean;
}

export function updateBoilerplate(
  root: string,
  args: UpdateArgs,
  log: (message: string) => void = console.log
): UpdateResult {
  const profileFile = path.join(root, PROFILE_FILE);
  if (!fs.existsSync(profileFile))
    throw new Error(`${PROFILE_FILE} not found: run this in a bootstrapped project`);
  const profile = readJson(profileFile);
  const from = args.from ?? text(profile.boilerplateVersion);
  if (!from) throw new Error(`No boilerplateVersion in ${PROFILE_FILE}: pass --from <version>`);

  const sourceOption = resolveSource(args.source, root, profile);
  const local = path.resolve(root, sourceOption);
  const source = fs.existsSync(local) ? local : sourceOption;
  if (source.startsWith('-')) throw new Error(`Invalid --source "${source}"`);

  if (git(['rev-parse', '--is-inside-work-tree'], root).status !== 0) {
    throw new Error(
      'The project is not a git repository: commit it first so the update can be reviewed and undone'
    );
  }
  const to =
    args.to ??
    latestVersion(gitOk(['ls-remote', '--tags', source], root, `Could not list tags of ${source}`));
  if (!to) throw new Error(`No ${TAG_PREFIX}* tag found at ${source}: pass --to <version>`);
  if (!isNewer(to, from)) {
    log(`Already on ${from}; nothing newer than ${to}.`);
    return {
      from,
      to,
      applied: [],
      skipped: [],
      excluded: [],
      restored: [],
      conflicts: [],
      upToDate: true,
    };
  }
  if (!args.dryRun && git(['status', '--porcelain'], root).stdout.trim()) {
    throw new Error('The project has uncommitted changes: commit or stash them first');
  }

  const refs = [from, to].map((version) => `${REF_NAMESPACE}/${versionTag(version)}`);
  gitOk(
    [
      'fetch',
      '--quiet',
      '--no-tags',
      source,
      ...[from, to].map((version, i) => `+refs/tags/${versionTag(version)}:${refs[i]}`),
    ],
    root,
    `Could not fetch ${versionTag(from)} and ${versionTag(to)} from ${source}`
  );
  const [fromRef = '', toRef = ''] = refs;
  const diff = gitOk(
    ['diff', '--binary', '--find-renames', fromRef, toRef],
    root,
    'Could not diff the releases'
  );
  const fromPaths = treePaths(
    gitOk(['ls-tree', '-r', '--name-only', fromRef], root, 'Could not list the old release')
  );
  const toPaths = treePaths(
    gitOk(['ls-tree', '-r', '--name-only', toRef], root, 'Could not list the new release')
  );
  const plan = planUpdate(diff, fromPaths, (rel) => fs.existsSync(path.join(root, rel)), toPaths);

  log(
    `Boilerplate ${from} -> ${to}: ${plan.apply.length} files to apply, ${plan.skipped.length} removed by this project, ${plan.excluded.length} excluded, ${plan.restore.length} protected to restore.`
  );
  const result: UpdateResult = {
    from,
    to,
    applied: plan.apply.map((patch) => patch.path),
    skipped: plan.skipped,
    excluded: plan.excluded,
    restored: plan.restore,
    conflicts: [],
    upToDate: false,
  };
  if (args.dryRun) {
    for (const file of result.applied) log(`  apply   ${file}`);
    for (const file of result.skipped) log(`  skip    ${file} (removed by this project)`);
    for (const file of result.restored) log(`  restore ${file} (protected)`);
    return result;
  }

  const packageFile = path.join(root, 'package.json');
  const versionBefore = fs.existsSync(packageFile) ? readJson(packageFile).version : undefined;

  if (plan.apply.length > 0) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'boilerplate-update-'));
    const patchFile = path.join(tmp, 'update.patch');
    fs.writeFileSync(patchFile, plan.apply.map((patch) => patch.text).join(''));
    const applied = git(['apply', '--3way', '--whitespace=nowarn', patchFile], root);
    fs.rmSync(tmp, { recursive: true, force: true });
    result.conflicts = git(['diff', '--name-only', '--diff-filter=U'], root)
      .stdout.split('\n')
      .filter(Boolean);
    if (applied.status !== 0 && result.conflicts.length === 0) {
      throw new Error(`git apply failed: ${applied.stderr.trim()}`);
    }
  }

  for (const file of plan.restore) {
    const content = gitOk(['show', `${toRef}:${file}`], root, `Could not read ${file} at ${to}`);
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
    log(`  restore ${file} (protected)`);
  }

  // The package version is the project's own, not the boilerplate's.
  if (fs.existsSync(packageFile) && !result.conflicts.includes('package.json')) {
    const pkg = readJson(packageFile);
    if (pkg.version !== versionBefore) {
      if (versionBefore === undefined) delete pkg.version;
      else pkg.version = versionBefore;
      fs.writeFileSync(packageFile, `${JSON.stringify(pkg, null, 2)}\n`);
    }
  }
  const nextProfile = readJson(profileFile);
  nextProfile.boilerplateVersion = to;
  fs.writeFileSync(profileFile, `${JSON.stringify(nextProfile, null, 2)}\n`);
  for (const ref of refs) git(['update-ref', '-d', ref], root);
  return result;
}

function main() {
  const root = process.cwd();
  const args = parseUpdateArgs(process.argv.slice(2));
  const result = updateBoilerplate(root, args);
  if (args.dryRun || result.upToDate) return;
  if (result.applied.length === 0 && result.restored.length === 0) return;
  if (result.skipped.length > 0) {
    console.log(
      `Kept removed: ${result.skipped.length} files of layers or assistants this project pruned.`
    );
  }
  if (result.conflicts.length > 0) {
    console.log('\nResolve the conflict markers in:');
    for (const file of result.conflicts) console.log(`  ${file}`);
  }
  console.log(
    `\nUpdated to ${result.to} (config/project-profile.json records it). Next:\n` +
      '  1. Resolve any conflicts above, then review the change with `git diff`.\n' +
      '  2. npm install\n' +
      '  3. npm run ai:skills:sync\n' +
      '  4. npm run type:check && npm run lint && npm run test:unit && npm test\n' +
      `  5. Read the ${result.to} release notes for steps that need a decision.`
  );
  if (result.conflicts.length > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`boilerplate:update: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
