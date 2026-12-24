// Keeps the local Graphify knowledge graph small and in sync with the code.
//
//   node scripts/harness/graphify-sync.ts             sync; prints the entries this task changed
//   node scripts/harness/graphify-sync.ts --audit     read-only Keep / Slim down / Remove report
//   node scripts/harness/graphify-sync.ts --init      also create .graphify/ when it is missing
//   node scripts/harness/graphify-sync.ts --prune     apply the audit, after a person confirmed it
//   options: --markdown (readable output), --no-write (print only)
//
// `.graphify/manifest.json` is rebuilt from the sources in the flat schema of graphify-index.ts when
// `.graphify/` exists. When `graphify-out/` exists and the official `graphify` CLI is on PATH,
// `graphify update .` also runs. An index that predates the slim schema, or a graph that still holds
// ignored paths, is left untouched until --prune: `graphify update .` would silently drop those nodes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { readProfile } from '#scripts/ai-agents.ts';
import {
  auditItems,
  buildEntries,
  classify,
  type Entry,
  loadGraph,
  loadIndex,
  type LoadedIndex,
  markdownSection,
  renderAudit,
  serializeIndex,
  summarize,
} from './graphify-index.ts';

export const GRAPHIFY_DIR = '.graphify';
export const INDEX_FILE = `${GRAPHIFY_DIR}/manifest.json`;
export const GRAPHIFY_OUT_DIR = 'graphify-out';
export const IGNORE_FILE = '.graphifyignore';
const GRAPH_FILE = `${GRAPHIFY_OUT_DIR}/graph.json`;
const DEFAULT_LESSONS = 'docs/ai/troubleshoot.md';
const MAX_BUFFER = 256 * 1024 * 1024;

type Changed = Entry & { status: 'new' | 'changed' };
export interface Changes {
  total: number;
  entries: Changed[];
  removed: string[];
}

// Keeps the entries of the files a task touched. `lessonsFile` stands for every lesson entry.
export function selectChanges(
  entries: Entry[],
  { changed, untracked }: { changed: string[]; untracked: string[] },
  { lessonsFile, exists }: { lessonsFile: string; exists: (file: string) => boolean }
): Changes {
  const added = new Set(untracked);
  const touched = new Set([...changed, ...untracked]);
  const selected = entries.flatMap((entry): Changed[] => {
    const file = 'path' in entry ? entry.path : lessonsFile;
    return touched.has(file) ? [{ ...entry, status: added.has(file) ? 'new' : 'changed' }] : [];
  });
  const removed = [...touched].filter((file) => classify(file) && !exists(file)).sort();
  return { total: selected.length, entries: selected, removed };
}

export function renderMarkdown({ entries, removed }: Changes) {
  if (entries.length === 0 && removed.length === 0) return 'No domain artifacts changed.\n';
  const lines = ['# Domain artifacts', ''];
  for (const entry of entries) {
    lines.push(
      `- **${entry.type}** \`${'path' in entry ? entry.path : entry.id}\` (${entry.status})`
    );
    for (const [key, values] of Object.entries(entry))
      if (Array.isArray(values) && values.length > 0)
        lines.push(`  - ${key}: ${values.join(', ')}`);
  }
  for (const file of removed) lines.push(`- **removed** \`${file}\``);
  return `${lines.join('\n')}\n`;
}

// Refreshes the official Graphify CLI graph (`graphify update .`) when graphify-out/ exists. The
// CLI is optional: a missing install or a failing run is reported and never fails the task.
export function updateGraphifyOut({
  hasOutDir = fs.existsSync(GRAPHIFY_OUT_DIR),
  held = false,
  run = (args) => spawnSync('graphify', args, { stdio: ['ignore', 'inherit', 'inherit'] }),
}: {
  hasOutDir?: boolean;
  held?: boolean;
  run?: (args: string[]) => { error?: { code?: string; message?: string }; status?: number | null };
} = {}) {
  if (!hasOutDir) return { status: 'skipped', reason: `no ${GRAPHIFY_OUT_DIR}/ directory` };
  if (held)
    return {
      status: 'held',
      reason: 'it would drop existing nodes of ignored paths, see the audit',
    };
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

const toPosix = (file: string) => file.replaceAll('\\', '/');
const readOrNull = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

function git(
  args: string[],
  { input, okCodes = [0] }: { input?: string; okCodes?: number[] } = {}
) {
  const result = spawnSync('git', args, { encoding: 'utf8', input, maxBuffer: MAX_BUFFER });
  if (result.error) throw result.error;
  if (result.status === null || !okCodes.includes(result.status))
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.split('\0').filter(Boolean);
}

// Lets git evaluate .graphifyignore (same syntax as .gitignore), on tracked and missing files alike.
// Paths outside the project, such as remote sources, are never ignored.
export function ignoredPaths(files: string[]) {
  const local = [...new Set(files)].filter(
    (file) => file && !path.isAbsolute(file) && !/^\.\.?(\/|$)|^\w+:/.test(file)
  );
  if (local.length === 0) return new Set<string>();
  const args = ['-c', `core.excludesFile=${toPosix(path.resolve(IGNORE_FILE))}`];
  return new Set(
    git([...args, 'check-ignore', '--no-index', '--stdin', '-z'], {
      input: `${local.join('\0')}\0`,
      okCodes: [0, 1],
    })
  );
}

// Graph nodes may carry absolute paths; make the ones inside the project relative.
export function toProjectPath(file: string, root = process.cwd()) {
  if (!path.isAbsolute(file)) return file.replace(/^\.\//, '');
  const relative = toPosix(path.relative(root, file));
  return relative.startsWith('../') || path.isAbsolute(relative) ? file : relative;
}

function readAliases() {
  const config = ts.readConfigFile('tsconfig.json', (file) => ts.sys.readFile(file));
  if (config.error) return {};
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
  const base = path.resolve(options.baseUrl ?? '.');
  return Object.fromEntries(
    Object.entries(options.paths ?? {}).map(([alias, targets]) => [
      alias,
      targets.map(
        (target) => `./${toPosix(path.relative(process.cwd(), path.resolve(base, target)))}`
      ),
    ])
  );
}

// `troubleshootPath` is relative to the git root (which differs from cwd in a monorepo). A configured
// file or heading that cannot be read is reported, never replaced by the default file.
function readLessons() {
  const { troubleshootPath, troubleshootSection } = readProfile(process.cwd());
  let file = DEFAULT_LESSONS;
  if (troubleshootPath) {
    const root = git(['rev-parse', '--show-toplevel']).join('').trim();
    file = toPosix(
      path.relative(fs.realpathSync.native(process.cwd()), path.resolve(root, troubleshootPath))
    );
  }
  const content = readOrNull(file);
  if (content === null) {
    if (troubleshootPath) console.error(`Lessons skipped: ${troubleshootPath} does not exist.`);
    return { file, content: '' };
  }
  if (!troubleshootSection) return { file, content };
  try {
    return { file, content: markdownSection(content, troubleshootSection) };
  } catch (error) {
    console.error(
      `Lessons skipped: ${error instanceof Error ? error.message : String(error)} in ${file}.`
    );
    return { file, content: '' };
  }
}

function auditExisting() {
  const manifest = readOrNull(INDEX_FILE);
  const graph = readOrNull(GRAPH_FILE);
  const index: LoadedIndex & { bytes: number } =
    manifest === null
      ? { current: true, items: [], bytes: 0 }
      : { ...loadIndex(manifest), bytes: Buffer.byteLength(manifest) };
  const nodes = graph === null ? [] : loadGraph(graph);
  const reports: string[] = [];
  let graphHeld = nodes === null;

  if (manifest !== null) {
    const ignored = ignoredPaths(index.items.map((item) => item.path));
    const audit = auditItems(index.items, {
      exists: fs.existsSync,
      ignored,
      legacyManifest: !index.current,
    });
    reports.push(renderAudit(`${INDEX_FILE}${index.current ? '' : ' (older schema)'}`, audit));
  }
  if (graph !== null && nodes) {
    const items = nodes.map((node) => ({ ...node, path: toProjectPath(node.path) }));
    const ignored = ignoredPaths(items.map((item) => item.path));
    graphHeld = ignored.size > 0;
    reports.push(renderAudit(GRAPH_FILE, auditItems(items, { exists: fs.existsSync, ignored })));
  } else if (graph !== null) reports.push(`## ${GRAPH_FILE}\n\nNot a readable graph.\n`);

  return { index, manifestHeld: !index.current, graphHeld, report: reports.join('\n') };
}

function main() {
  const flag = (name: string) => process.argv.includes(name);
  const existing = auditExisting();
  if (flag('--audit')) {
    process.stdout.write(existing.report || 'No Graphify index found: nothing to audit.\n');
    return;
  }

  const listed = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  const present = [...new Set(listed)].filter((file) => fs.existsSync(file));
  const candidates = present.filter((file) => classify(file));
  const ignored = ignoredPaths(candidates);
  const files = candidates.filter((file) => !ignored.has(file));
  const lessons = readLessons();
  const entries = buildEntries(
    new Map(files.map((file) => [file, fs.readFileSync(file, 'utf8')])),
    {
      aliases: readAliases(),
      lessons: lessons.content,
    }
  );

  const changes = selectChanges(
    entries,
    {
      changed: git(['diff', '-z', '--name-only', '--no-renames', '--relative', 'HEAD']),
      untracked: git(['ls-files', '-z', '--others', '--exclude-standard']),
    },
    { lessonsFile: lessons.file, exists: fs.existsSync }
  );
  process.stdout.write(
    flag('--markdown') ? renderMarkdown(changes) : `${JSON.stringify(changes, null, 2)}\n`
  );
  if (flag('--no-write')) return;

  const prune = flag('--prune');
  const update = updateGraphifyOut({ held: existing.graphHeld && !prune });
  console.error(
    update.status === 'updated'
      ? 'Ran graphify update .'
      : `graphify update . ${update.status}: ${update.reason}.`
  );

  const manifestHeld = existing.manifestHeld && !prune;
  if (manifestHeld) console.error(`${INDEX_FILE} held: it uses an older schema.`);
  else if (!fs.existsSync(GRAPHIFY_DIR) && !flag('--init'))
    console.error(`No ${GRAPHIFY_DIR}/ directory: skipped the index (create it with --init).`);
  else {
    const content = serializeIndex(entries);
    fs.mkdirSync(GRAPHIFY_DIR, { recursive: true });
    fs.writeFileSync(INDEX_FILE, content);
    const summary = summarize(existing.index, entries, {
      afterBytes: Buffer.byteLength(content),
      skipped: present.length - files.length,
      exists: fs.existsSync,
    });
    console.error(`Updated ${INDEX_FILE}.\n${summary}`);
  }
  if (manifestHeld || update.status === 'held')
    console.error(
      `\n${existing.report}\nNothing was pruned. Show this to the user and rerun with --prune only after they confirm.`
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
