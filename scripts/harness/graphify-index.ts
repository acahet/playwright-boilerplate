// Pure logic behind graphify-sync.ts: the flat, typed index schema of `.graphify/manifest.json`, how
// entries are derived from source files, and the read-only audit of an existing index.
import ts from 'typescript';
import { isObject } from '#scripts/json.ts';

export const INDEX_VERSION = 2;

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const unique = (values: Iterable<string>) => [...new Set(values)].sort(byText);
const stem = (file: string) => (file.split('/').at(-1) ?? file).replace(/\..*$/, '');

// First match wins. `domain` is a capture group, or the file name when the group is empty.
const FILE_RULES = [
  { type: 'page', test: /^src\/pages\/(?:([^/]+)\/)?.*Page\.ts$/ },
  { type: 'locators', test: /^src\/pages\/(?:([^/]+)\/)?.*Locators\.ts$/ },
  { type: 'actions', test: /^src\/pages\/(?:([^/]+)\/)?.*Actions\.ts$/ },
  { type: 'fixture', test: /^lib\/(fixtures)\/.+\.ts$/ },
  { type: 'schema', test: /^src\/models\/(?:([^/]+)\/)?.+\.ts$/ },
  { type: 'schema', test: /^src\/(config)\/schemas\/.+\.ts$/ },
  { type: 'data', test: /^src\/data\/(?:([^/]+)\/)?.+\.ts$/ },
  { type: 'endpoint', test: /^lib\/api\/endpoints\/(?:([^/]+)\/)?.+\.ts$/ },
  { type: 'spec', test: /^src\/tests\/(?:[^/]+\/)?(?:([^/]+)\/)?.*\.spec\.ts$/ },
  { type: 'setup', test: /^src\/tests\/.+\.setup\.ts$/ },
  { type: 'helper', test: /^(?:lib|src)\/(?:([^/]+)\/)?.+\.ts$/ },
] as const;

type RuleType = (typeof FILE_RULES)[number]['type'];
export interface FileEntry {
  path: string;
  type: Exclude<RuleType, 'spec'>;
  domain: string;
  exports: string[];
  uses: string[];
  usedBy: string[];
}
export interface SpecEntry {
  path: string;
  type: 'spec';
  domain: string;
  tags: string[];
  uses: string[];
}
export interface LessonEntry {
  id: string;
  type: 'lesson';
  rule: string;
  appliesTo: string[];
}
export type Entry = FileEntry | SpecEntry | LessonEntry;

export function classify(file: string): { type: RuleType; domain: string } | null {
  if (file.endsWith('.d.ts')) return null;
  for (const { type, test } of FILE_RULES) {
    const match = test.exec(file);
    if (match) return { type, domain: match[1] ?? stem(file) };
  }
  return null;
}

const parse = (file: string, content: string) =>
  ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);

function walk(node: ts.Node, visit: (node: ts.Node) => void) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

export function exportedNames(source: ts.SourceFile) {
  const names: string[] = [];
  const addBinding = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.push(name.text);
    else for (const item of name.elements) if (ts.isBindingElement(item)) addBinding(item.name);
  };
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      if (clause && ts.isNamedExports(clause))
        names.push(...clause.elements.map((e) => e.name.text));
      else if (clause) names.push(clause.name.text);
    } else if (ts.isExportAssignment(statement)) names.push('default');
    else if (
      ts.canHaveModifiers(statement) &&
      ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      if (ts.isVariableStatement(statement))
        for (const { name } of statement.declarationList.declarations) addBinding(name);
      else if (
        ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement)
      )
        names.push(statement.name?.text ?? 'default');
    }
  }
  return unique(names);
}

// Tags from the options object and from the titles of test() and test.describe() calls.
export function specTags(source: ts.SourceFile) {
  const tags: string[] = [];
  walk(source, (node) => {
    if (!ts.isCallExpression(node) || !/^test(\.|$)/.test(node.expression.getText())) return;
    const [title, options] = node.arguments;
    if (title && ts.isStringLiteralLike(title)) tags.push(...(title.text.match(/@[\w-]+/g) ?? []));
    if (!options || !ts.isObjectLiteralExpression(options)) return;
    for (const prop of options.properties) {
      if (!ts.isPropertyAssignment(prop) || prop.name.getText() !== 'tag') continue;
      const value = prop.initializer;
      for (const item of ts.isArrayLiteralExpression(value) ? value.elements : [value])
        if (ts.isStringLiteralLike(item)) tags.push(item.text);
    }
  });
  return unique(tags);
}

type Resolve = (specifier: string, from: string) => string | null;

// Resolves imports (relative, or through the tsconfig aliases) to indexed files. The project is
// mounted at a virtual root, so no disk access happens and every path stays repository-relative.
export function createResolver(files: Set<string>, aliases: ts.MapLike<string[]>): Resolve {
  const options: ts.CompilerOptions = {
    baseUrl: '/',
    paths: aliases,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
  };
  const host: ts.ModuleResolutionHost = {
    fileExists: (file) => files.has(file.replace(/^\/+/, '')),
    readFile: () => undefined,
  };
  return (specifier, from) => {
    const found = ts.resolveModuleName(specifier, `/${from}`, options, host).resolvedModule;
    return found ? found.resolvedFileName.replace(/^\/+/, '') : null;
  };
}

// Specs reach page objects through fixtures, not imports, so `uses` also needs the fixture names:
// `examplePage: ... use(new ExamplePage(page))` maps `examplePage` to the ExamplePage module.
export function fixtureTargets(source: ts.SourceFile, file: string, resolve: Resolve) {
  const imported = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const target = resolve(statement.moduleSpecifier.text, file);
    const clause = statement.importClause;
    if (!target || !clause) continue;
    if (clause.name) imported.set(clause.name.text, target);
    if (clause.namedBindings && ts.isNamedImports(clause.namedBindings))
      for (const { name } of clause.namedBindings.elements) imported.set(name.text, target);
  }
  const targets = new Map<string, string[]>();
  walk(source, (node) => {
    if (
      !ts.isCallExpression(node) ||
      !ts.isPropertyAccessExpression(node.expression) ||
      node.expression.name.text !== 'extend'
    )
      return;
    const fixtures = node.arguments[0];
    if (!fixtures || !ts.isObjectLiteralExpression(fixtures)) return;
    for (const prop of fixtures.properties) {
      if (!prop.name || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))) continue;
      const created: string[] = [];
      walk(prop, (child) => {
        if (!ts.isNewExpression(child)) return;
        const target = imported.get(child.expression.getText());
        if (target) created.push(target);
      });
      targets.set(prop.name.text, created.length > 0 ? unique(created) : [file]);
    }
  });
  return targets;
}

// Names destructured by the callbacks passed to test(), setup(), beforeEach() and similar calls.
function requestedFixtures(source: ts.SourceFile) {
  const names: string[] = [];
  walk(source, (node) => {
    if (!ts.isCallExpression(node)) return;
    for (const arg of node.arguments) {
      if (!ts.isArrowFunction(arg) && !ts.isFunctionExpression(arg)) continue;
      const pattern = arg.parameters[0]?.name;
      if (!pattern || !ts.isObjectBindingPattern(pattern)) continue;
      for (const { name, propertyName } of pattern.elements)
        names.push((propertyName ?? name).getText());
    }
  });
  return names;
}

// The text under one heading, up to the next heading of the same or a higher level.
export function markdownSection(content: string, heading: string) {
  const lines = content.split(/\r?\n/);
  const level = (line: string) => /^(#{1,6})\s/.exec(line)?.[1]?.length ?? 0;
  const matches = lines.flatMap((line, index) =>
    level(line) > 0 && line.replace(/^#+\s+/, '').trim() === heading.trim() ? [index] : []
  );
  const [start] = matches;
  if (start === undefined || matches.length > 1)
    throw new Error(`heading "${heading}" is ${matches.length > 1 ? 'ambiguous' : 'missing'}`);
  const depth = level(lines[start] ?? '');
  const end = lines.findIndex((line, i) => i > start && level(line) > 0 && level(line) <= depth);
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

// Lessons in the **Rule** / **Why** / **Do this** format. `appliesTo` holds the indexed files whose
// path or export a lesson names in backticks, plus path-like tokens as written; `*` when it names none.
export function parseLessons(content: string, files: FileEntry[] = []): LessonEntry[] {
  const text = content.replaceAll('\r\n', '\n').replace(/<!--[\s\S]*?-->/g, '');
  const ids = new Map<string, number>();
  return text
    .split(/(?=\*\*Rule:?\*\*)/)
    .filter((block) => /^\*\*Rule:?\*\*/.test(block))
    .map((block) => {
      const body = block.split(/\n\s*\n|\n#{1,6}\s/)[0] ?? '';
      const rule = body
        .replace(/^\*\*Rule:?\*\*:?/, '')
        .split(/\n\s*(?:[-*]\s+)?\*\*|\*\*(?:Why|Do this)/)[0]!
        .replace(/\s+/g, ' ')
        .trim();
      const appliesTo: string[] = [];
      for (const [, token = ''] of body.matchAll(/`([^`\n]+)`/g)) {
        const words = new Set(token.match(/[A-Za-z_$][\w$]*/g));
        const named = files.filter(
          (file) => file.path === token || file.exports.some((name) => words.has(name))
        );
        if (named.length > 0) appliesTo.push(...named.map((file) => file.path));
        else if (/^[\w.@*-]+(\/[\w.@*{},-]+)+\/?$/.test(token)) appliesTo.push(token);
      }
      const slug = (rule.toLowerCase().match(/[a-z0-9]+/g) ?? ['lesson']).slice(0, 8).join('-');
      const seen = (ids.get(slug) ?? 0) + 1;
      ids.set(slug, seen);
      return {
        id: seen > 1 ? `${slug}-${seen}` : slug,
        type: 'lesson' as const,
        rule,
        appliesTo: appliesTo.length > 0 ? unique(appliesTo) : ['*'],
      };
    });
}

// Builds every entry from the current sources, so the result never depends on an older index.
export function buildEntries(
  sources: Map<string, string>,
  { aliases = {}, lessons = '' }: { aliases?: ts.MapLike<string[]>; lessons?: string } = {}
): Entry[] {
  const known = new Set([...sources.keys()].filter((file) => classify(file)).sort(byText));
  const resolve = createResolver(known, aliases);
  const parsed = new Map([...known].map((file) => [file, parse(file, sources.get(file) ?? '')]));

  const fixtures = new Map<string, string[]>();
  for (const [file, source] of parsed) {
    if (classify(file)?.type !== 'fixture') continue;
    for (const [name, targets] of fixtureTargets(source, file, resolve))
      fixtures.set(name, unique([...(fixtures.get(name) ?? []), ...targets]));
  }

  const files: FileEntry[] = [];
  const specs: SpecEntry[] = [];
  for (const [file, source] of parsed) {
    const kind = classify(file);
    if (!kind) continue;
    const { type, domain } = kind;
    const linked = ts
      .preProcessFile(source.text)
      .importedFiles.flatMap(({ fileName }) => resolve(fileName, file) ?? []);
    if (type === 'spec' || type === 'setup')
      linked.push(...requestedFixtures(source).flatMap((name) => fixtures.get(name) ?? []));
    const uses = unique(linked.filter((target) => target !== file));
    if (type === 'spec') specs.push({ path: file, type, domain, tags: specTags(source), uses });
    else files.push({ path: file, type, domain, exports: exportedNames(source), uses, usedBy: [] });
  }

  const byPath = new Map(files.map((entry) => [entry.path, entry]));
  for (const { path, uses } of [...files, ...specs])
    for (const target of uses) byPath.get(target)?.usedBy.push(path);
  for (const entry of files) entry.usedBy = unique(entry.usedBy);

  const code = [...files, ...specs].sort((a, b) => byText(a.path, b.path));
  return [...code, ...parseLessons(lessons, files)];
}

// One entry per line: small on disk, and a grep for a path returns whole entries.
export function serializeIndex(entries: Entry[]) {
  const lines = entries.map((entry) => `    ${JSON.stringify(entry)}`).join(',\n');
  return `{\n  "version": ${INDEX_VERSION},\n  "entries": [${lines ? `\n${lines}\n  ` : ''}]\n}\n`;
}

export interface AuditItem {
  // Empty for an entry that is not tied to a file, such as a lesson or a concept node.
  path: string;
  bytes: number;
}
export interface LoadedIndex {
  current: boolean;
  items: AuditItem[];
}

const text = (value: unknown) => (typeof value === 'string' ? value.replaceAll('\\', '/') : '');
const parseJson = (content: string): unknown => {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
};

// Reads any manifest generation: the current array, or the older object keyed by file.
export function loadIndex(content: string): LoadedIndex {
  const data = parseJson(content);
  if (!isObject(data)) return { current: false, items: [] };
  const { version, entries } = data;
  if (Array.isArray(entries))
    return {
      current: version === INDEX_VERSION,
      items: entries.map((entry: unknown) => ({
        path: isObject(entry) ? text(entry.path) : '',
        bytes: Buffer.byteLength(JSON.stringify(entry)),
      })),
    };
  return {
    current: false,
    items: Object.entries(isObject(entries) ? entries : {}).map(([path, entry]) => ({
      path: text(path),
      bytes: Buffer.byteLength(JSON.stringify({ [path]: entry })),
    })),
  };
}

// Nodes of the Graphify CLI's graph.json, or null when the file is not a readable graph.
export function loadGraph(content: string): AuditItem[] | null {
  const data = parseJson(content);
  if (!isObject(data) || !Array.isArray(data.nodes)) return null;
  return data.nodes.map((node: unknown) => ({
    path: isObject(node) ? text(node.source_file) : '',
    bytes: Buffer.byteLength(JSON.stringify(node)),
  }));
}

// Generated by scripts/sync-ai-skills.ts from .agents/skills/.
const MIRROR = /^(\.claude\/skills\/|\.claude\/agents\/pom-reviewer\.md$|\.github\/prompts\/)/;

export type Category = 'keep' | 'slim' | 'unsupported' | 'duplicate' | 'noisy' | 'stale';
interface Tally {
  entries: number;
  bytes: number;
}
export interface Audit {
  total: Tally;
  categories: Record<Category, Tally & { samples: string[] }>;
  folders: [string, Tally][];
  fileTypes: [string, Tally][];
}

export function auditItems(
  items: AuditItem[],
  {
    exists,
    ignored,
    legacyManifest = false,
  }: { exists: (path: string) => boolean; ignored: Set<string>; legacyManifest?: boolean }
): Audit {
  const tally = (): Tally => ({ entries: 0, bytes: 0 });
  const category = () => ({ ...tally(), samples: [] as string[] });
  const total = tally();
  const categories: Audit['categories'] = {
    keep: category(),
    slim: category(),
    unsupported: category(),
    duplicate: category(),
    noisy: category(),
    stale: category(),
  };
  const folders = new Map<string, Tally>();
  const fileTypes = new Map<string, Tally>();
  const categorize = (path: string): Category => {
    if (!path) return 'keep';
    if (MIRROR.test(path)) return 'duplicate';
    if (ignored.has(path)) return 'noisy';
    if (!exists(path)) return 'stale';
    if (!legacyManifest) return 'keep';
    return classify(path) ? 'slim' : 'unsupported';
  };
  for (const { path, bytes } of items) {
    const segments = path.split('/');
    const folder = segments.length > 1 ? segments.slice(0, -1).slice(0, 2).join('/') : '(root)';
    const extension = /[^/](\.[^./]+)$/.exec(path)?.[1] ?? '(none)';
    const group = (map: Map<string, Tally>, key: string) => {
      const found = map.get(key) ?? tally();
      map.set(key, found);
      return found;
    };
    const matched = categories[categorize(path)];
    if (matched.samples.length < 3 && path && !matched.samples.includes(path))
      matched.samples.push(path);
    for (const target of [
      total,
      matched,
      group(folders, path ? folder : '(no file)'),
      group(fileTypes, path ? extension : '(no file)'),
    ]) {
      target.entries += 1;
      target.bytes += bytes;
    }
  }
  const top = (map: Map<string, Tally>) =>
    [...map].sort(([, a], [, b]) => b.entries - a.entries || b.bytes - a.bytes).slice(0, 8);
  return { total, categories, folders: top(folders), fileTypes: top(fileTypes) };
}

export const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

const ACTIONS: Record<Category, [action: string, reason: string]> = {
  keep: ['Keep', 'Useful and current'],
  slim: ['Slim down', 'Rewritten in the flat, typed schema'],
  unsupported: ['Remove', 'Not part of the slim schema; read the file directly'],
  duplicate: ['Remove', 'Generated copy of `.agents/skills/`'],
  noisy: ['Remove', 'Matched by `.graphifyignore` or `.gitignore`'],
  stale: ['Remove', 'File no longer on disk'],
};

export function renderAudit(name: string, audit: Audit) {
  const list = (rows: [string, Tally][]) =>
    rows.map(([key, t]) => `${key} ${t.entries} (${formatBytes(t.bytes)})`).join(', ') || 'none';
  const rows = Object.entries(audit.categories)
    .filter(([, { entries }]) => entries > 0)
    .map(([key, { entries, bytes, samples }]) => {
      const [action, reason] = ACTIONS[key as Category];
      const examples = samples.map((sample) => `\`${sample}\``).join(', ') || '-';
      return `| ${action} | ${entries} | ${formatBytes(bytes)} | ${reason} | ${examples} |`;
    });
  return [
    `## ${name}`,
    '',
    `- Total: ${audit.total.entries} entries (${formatBytes(audit.total.bytes)})`,
    `- Top folders: ${list(audit.folders)}`,
    `- File types: ${list(audit.fileTypes)}`,
    '',
    '| Action | Entries | Size | Why | Examples |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

export function summarize(
  before: LoadedIndex & { bytes: number },
  entries: Entry[],
  {
    afterBytes,
    skipped,
    exists,
  }: { afterBytes: number; skipped: number; exists: (path: string) => boolean }
) {
  const old = new Set(before.items.map(({ path }) => path).filter(Boolean));
  const now = new Set(entries.flatMap((entry) => ('path' in entry ? [entry.path] : [])));
  const removed = [...old].filter((path) => !now.has(path));
  const stale = removed.filter((path) => !exists(path)).length;
  const kept = [...now].filter((path) => old.has(path)).length;
  const lessons = entries.length - now.size;
  return [
    `Before: ${before.items.length} entries, ${formatBytes(before.bytes)}.`,
    `After: ${entries.length} entries, ${formatBytes(afterBytes)}.`,
    `Files: ${kept} kept, ${now.size - kept} added, ${removed.length} removed (${stale} stale), ${skipped} skipped. Lessons: ${lessons}.`,
  ].join('\n');
}
