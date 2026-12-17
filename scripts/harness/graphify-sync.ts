// Lists the domain artifacts a task created or changed (page objects, locators, schemas, endpoints,
// test data, troubleshooting notes) and what they expose, so the local Graphify knowledge graph
// (the `.graphify/` directory, read by agents with ordinary file tools) stays in sync with the code.
//
//   node scripts/harness/graphify-sync.ts [--markdown] [--no-write]
//
// The manifest goes to stdout (JSON, or Markdown with --markdown) and progress to stderr. When
// `.graphify/` exists, `.graphify/manifest.json` is updated with the changed entries; otherwise the
// index step is skipped with a message. When `graphify-out/` exists and the official `graphify` CLI
// is on PATH, `graphify update .` also runs.
import { spawnSync } from 'node:child_process';
import { parseObject, isObject } from '#scripts/json.ts';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const GRAPHIFY_DIR = '.graphify';
export const INDEX_FILE = `${GRAPHIFY_DIR}/manifest.json`;
export const GRAPHIFY_OUT_DIR = 'graphify-out';

const ARTIFACT_RULES = [
  { test: /^src\/pages\/.+Page\.ts$/, kind: 'PageObject' },
  { test: /^src\/pages\/.+Locators\.ts$/, kind: 'Locators' },
  { test: /^src\/pages\/.+Actions\.ts$/, kind: 'Actions' },
  { test: /^src\/models\/.+\.ts$/, kind: 'Schema' },
  { test: /^src\/data\/.+\.ts$/, kind: 'TestData' },
  { test: /^lib\/api\/endpoints\/.+\.ts$/, kind: 'Endpoint' },
  { test: /^docs\/troubleshooting\.md$/, kind: 'Troubleshooting' },
] as const;
type Kind = (typeof ARTIFACT_RULES)[number]['kind'];
type Details = Partial<
  Record<'exports' | 'locatorKeys' | 'endpointPaths' | 'schemaNames' | 'headings', string[]>
>;
type State = 'new' | 'changed';
type Artifact = Details & { kind: Kind; file: string; status: State };
interface Manifest {
  total: number;
  counts: Partial<Record<Kind, number>>;
  artifacts: Artifact[];
  removed: string[];
}
interface Index {
  entries: Record<string, unknown>;
}
export const classifyArtifact = (file: string) =>
  ARTIFACT_RULES.find((rule) => rule.test.test(file))?.kind ?? null;

const unique = (matches: string[]) => [...new Set(matches)].sort();
const captures = (content: string, pattern: RegExp) =>
  unique([...String(content).matchAll(pattern)].flatMap((m) => m[1] ?? []));

export const exportedNames = (content: string) =>
  captures(
    content,
    /^export\s+(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:class|const|function\*?|interface|type|enum)\s+(\w+)/gm
  );

// `readonly name: Locator` declarations and `this.name = page.…` assignments.
export const locatorKeys = (content: string) =>
  unique([
    ...captures(content, /^\s*(?:public\s+)?readonly\s+(\w+)\s*:\s*Locator\b/gm),
    ...captures(content, /^\s*this\.(\w+)\s*=\s*(?:this\.)?\w*[pP]age\b/gm),
  ]);

// Absolute path literals in endpoint modules, e.g. '/users' or `${BASE}/users/${id}`.
export const endpointPaths = (content: string) =>
  captures(content, /['"`](\/[\w\-./:{}$]*)['"`]/g).filter((value) => value !== '/');

export const schemaNames = (content: string) =>
  captures(content, /^export\s+const\s+(\w+)\s*=\s*z\./gm);

export const troubleshootingHeadings = (content: string) =>
  captures(content, /^#{2,4}\s+(.+?)\s*$/gm);

export function extractDetails(kind: Kind, content: string): Details {
  const details: Details = { exports: exportedNames(content) };
  if (kind === 'Locators') details.locatorKeys = locatorKeys(content);
  if (kind === 'Endpoint') details.endpointPaths = endpointPaths(content);
  if (kind === 'Schema') details.schemaNames = schemaNames(content);
  if (kind === 'Troubleshooting') details.headings = troubleshootingHeadings(content);
  return Object.fromEntries(Object.entries(details).filter(([, value]) => value.length > 0));
}

const normalize = (file: string) => file.trim().replaceAll('\\', '/');

// `changed` is `git diff --name-only HEAD` (tracked files: changed), `untracked` is
// `git ls-files --others` (new); a file in both counts as new. `readFile` returns the file content,
// or null when the file no longer exists, which puts it in `removed` instead.
export function buildManifest(
  { changed = [], untracked = [] }: { changed?: string[]; untracked?: string[] },
  readFile: (file: string) => string | null = () => ''
): Manifest {
  const status = new Map<string, State>();
  for (const file of changed.map(normalize).filter(Boolean)) status.set(file, 'changed');
  for (const file of untracked.map(normalize).filter(Boolean)) status.set(file, 'new');

  const artifacts: Artifact[] = [];
  const removed = [];
  for (const [file, state] of [...status].sort(([a], [b]) => a.localeCompare(b))) {
    const kind = classifyArtifact(file);
    if (!kind) continue;
    const content = readFile(file);
    if (content === null) removed.push(file);
    else artifacts.push({ file, kind, status: state, ...extractDetails(kind, content) });
  }
  artifacts.sort((a, b) => a.kind.localeCompare(b.kind) || a.file.localeCompare(b.file));

  const counts: Manifest['counts'] = {};
  for (const { kind } of artifacts) counts[kind] = (counts[kind] ?? 0) + 1;
  return { total: artifacts.length, counts, artifacts, removed };
}

// Merges a manifest into the on-disk index: entries are keyed by file, so re-running is idempotent.
export function mergeIndex(
  existing: Index | undefined | null,
  manifest: Manifest,
  now = new Date()
) {
  const entries = { ...(existing?.entries ?? {}) };
  for (const file of manifest.removed) delete entries[file];
  for (const artifact of manifest.artifacts) {
    const entry: Partial<Artifact> & { kind: Kind } = { ...artifact };
    delete entry.file;
    delete entry.status;
    entries[artifact.file] = entry;
  }
  return {
    updatedAt: now.toISOString(),
    entries: Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function renderMarkdown(manifest: Manifest) {
  if (manifest.total === 0 && manifest.removed.length === 0)
    return 'No domain artifacts changed.\n';
  const lines = ['# Domain artifacts', ''];
  for (const artifact of manifest.artifacts) {
    lines.push(`- **${artifact.kind}** \`${artifact.file}\` (${artifact.status})`);
    for (const [key, values] of Object.entries(artifact)) {
      if (Array.isArray(values)) lines.push(`  - ${key}: ${values.join(', ')}`);
    }
  }
  for (const file of manifest.removed) lines.push(`- **removed** \`${file}\``);
  return `${lines.join('\n')}\n`;
}

// Refreshes the official Graphify CLI graph (`graphify update .`) when graphify-out/ exists. The
// CLI is optional: a missing install or a failing run is reported and never fails the task.
export function updateGraphifyOut({
  hasOutDir = fs.existsSync(GRAPHIFY_OUT_DIR),
  run = (args) => spawnSync('graphify', args, { stdio: ['ignore', 'inherit', 'inherit'] }),
}: {
  hasOutDir?: boolean;
  run?: (args: string[]) => { error?: { code?: string; message?: string }; status?: number | null };
} = {}) {
  if (!hasOutDir) return { status: 'skipped', reason: `no ${GRAPHIFY_OUT_DIR}/ directory` };
  const result = run(['update', '.']);
  if (result.error?.code === 'ENOENT')
    return {
      status: 'skipped',
      reason: 'graphify CLI not found on PATH (uv tool install graphifyy)',
    };
  if (result.error || result.status !== 0)
    return { status: 'failed', reason: result.error?.message ?? `exit code ${result.status}` };
  return { status: 'updated' };
}

const git = (args: string[]) => {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.split('\n').filter(Boolean);
};

const readOrNull = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

function main() {
  const manifest = buildManifest(
    {
      changed: git(['diff', '--name-only', 'HEAD']),
      untracked: git(['ls-files', '--others', '--exclude-standard', '--', 'src', 'lib', 'docs']),
    },
    readOrNull
  );
  process.stdout.write(
    process.argv.includes('--markdown')
      ? renderMarkdown(manifest)
      : `${JSON.stringify(manifest, null, 2)}\n`
  );

  if (process.argv.includes('--no-write')) return;
  const update = updateGraphifyOut();
  console.error(
    update.status === 'updated'
      ? 'Ran graphify update .'
      : `graphify update . ${update.status}: ${update.reason}.`
  );
  if (!fs.existsSync(GRAPHIFY_DIR)) {
    console.error(`No ${GRAPHIFY_DIR}/ directory: skipped updating the Graphify index.`);
    return;
  }
  if (manifest.total === 0 && manifest.removed.length === 0) {
    console.error('No new or changed domain artifacts: Graphify index unchanged.');
    return;
  }
  let existing: Index | undefined;
  try {
    const { entries } = parseObject(fs.readFileSync(INDEX_FILE, 'utf8'));
    if (isObject(entries)) existing = { entries };
  } catch {
    existing = undefined;
  }
  fs.writeFileSync(INDEX_FILE, `${JSON.stringify(mergeIndex(existing, manifest), null, 2)}\n`);
  console.error(`Updated ${INDEX_FILE}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
