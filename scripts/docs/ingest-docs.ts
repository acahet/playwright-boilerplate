// Ingests local functional specifications into docs/functional-analysis/md/, where agents read them.
//
//   npm run docs:ingest
//
// The source folder comes from FUNCTIONAL_DOCS_DIR (read from .env). `.md` files are copied;
// `.pdf` and `.docx` files are converted with the `markitdown` CLI (pip install 'markitdown[all]').
// The ingested text is scanned for emails, phone numbers and credentials/tokens, and warnings name
// the file and line but never print the value. Warnings are in Italian when DOCS_INGEST_LANG or
// LANG starts with `it`, English otherwise. The output folder is gitignored: raw client specs
// must not be committed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUTPUT_DIR = 'docs/functional-analysis/md';
const COPIED = new Set(['.md']);
const CONVERTED = new Set(['.pdf', '.docx']);

export type PiiKind = 'email' | 'phone' | 'secret';
export interface PiiFinding {
  kind: PiiKind;
  line: number;
}
export type Lang = 'en' | 'it';
type Log = (message: string) => void;
export type Convert = (file: string) => string;

const PII_PATTERNS: [PiiKind, RegExp][] = [
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/],
  ['phone', /(?<![\w.])(?:\+|00)\d{1,3}[\s.-]?\(?\d{2,4}\)?(?:[\s.-]?\d{2,4}){2,4}(?![\w.])/],
  [
    'secret',
    /\b(?:AKIA[0-9A-Z]{16}|gh[pousr]_\w{30,}|xox[abprs]-[\w-]{10,}|sk-[A-Za-z0-9]{20,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|passwd|pwd|secret|api[_-]?key|token)\b\s*[:=]\s*\S{6,}/i,
  ],
];

const MESSAGES = {
  en: {
    pii: (kind: PiiKind, file: string, lines: number[]) =>
      `PII warning: possible ${{ email: 'email address', phone: 'phone number', secret: 'credential or token' }[kind]} in ${file} (line ${lines.join(', ')}). Redact it in the source or do not share this file.`,
    missingDir:
      'FUNCTIONAL_DOCS_DIR is not set. Add it to .env, for example FUNCTIONAL_DOCS_DIR=../specs (see .env.example), then run npm run docs:ingest again.',
    notFound: (dir: string) => `FUNCTIONAL_DOCS_DIR does not point to a folder: ${dir}`,
    noMarkitdown: (file: string) =>
      `Cannot convert ${file}: markitdown is not installed. Install it with: pip install 'markitdown[all]'`,
    convertFailed: (file: string, reason: string) => `Could not convert ${file}: ${reason}`,
    empty: (file: string) => `Skipped ${file}: the result is empty.`,
    summary: (n: number, skipped: number, pii: number) =>
      `Ingested ${n} file(s) into ${OUTPUT_DIR}/, skipped ${skipped}, ${pii} PII warning(s).`,
    none: (dir: string) => `No .md, .pdf or .docx files found in ${dir}.`,
  },
  it: {
    pii: (kind: PiiKind, file: string, lines: number[]) =>
      `Avviso PII: possibile ${{ email: 'indirizzo email', phone: 'numero di telefono', secret: 'credenziale o token' }[kind]} in ${file} (riga ${lines.join(', ')}). Rimuovilo dal documento sorgente o non condividere questo file.`,
    missingDir:
      'FUNCTIONAL_DOCS_DIR non è impostata. Aggiungila a .env, ad esempio FUNCTIONAL_DOCS_DIR=../specs (vedi .env.example), poi rilancia npm run docs:ingest.',
    notFound: (dir: string) => `FUNCTIONAL_DOCS_DIR non punta a una cartella: ${dir}`,
    noMarkitdown: (file: string) =>
      `Impossibile convertire ${file}: markitdown non è installato. Installalo con: pip install 'markitdown[all]'`,
    convertFailed: (file: string, reason: string) =>
      `Conversione di ${file} non riuscita: ${reason}`,
    empty: (file: string) => `${file} saltato: il risultato è vuoto.`,
    summary: (n: number, skipped: number, pii: number) =>
      `Importati ${n} file in ${OUTPUT_DIR}/, saltati ${skipped}, ${pii} avvisi PII.`,
    none: (dir: string) => `Nessun file .md, .pdf o .docx trovato in ${dir}.`,
  },
};

export function resolveLang(env: NodeJS.ProcessEnv): Lang {
  const value = (env.DOCS_INGEST_LANG ?? env.LANG ?? '').toLowerCase();
  return value.startsWith('it') ? 'it' : 'en';
}

/** Finds likely PII or credentials. Returns kind and line only, never the matched value. */
export function scanPii(text: string): PiiFinding[] {
  const findings: PiiFinding[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    for (const [kind, pattern] of PII_PATTERNS) {
      if (pattern.test(line)) findings.push({ kind, line: index + 1 });
    }
  });
  return findings;
}

export const markitdownConvert: Convert = (file) => {
  const result = spawnSync('markitdown', [file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.error) {
    throw Object.assign(new Error('markitdown not found'), {
      code: (result.error as NodeJS.ErrnoException).code,
    });
  }
  if (result.status !== 0) throw new Error(result.stderr.trim() || `exit ${result.status}`);
  return result.stdout;
};

function listSources(dir: string, base = dir): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) return listSources(abs, base);
      const ext = path.extname(entry.name).toLowerCase();
      return COPIED.has(ext) || CONVERTED.has(ext) ? [path.relative(base, abs)] : [];
    })
    .sort();
}

export interface IngestOptions {
  root?: string;
  env?: NodeJS.ProcessEnv;
  convert?: Convert;
  log?: Log;
  warn?: Log;
}

/** Returns the process exit code: 0 on success (PII warnings included), 1 when nothing can run. */
export function ingestDocs({
  root = process.cwd(),
  env = process.env,
  convert = markitdownConvert,
  log = console.log,
  warn = console.warn,
}: IngestOptions = {}): number {
  const t = MESSAGES[resolveLang(env)];
  const configured = env.FUNCTIONAL_DOCS_DIR?.trim();
  if (!configured) {
    warn(t.missingDir);
    return 1;
  }
  const sourceDir = path.resolve(root, configured);
  if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
    warn(t.notFound(configured));
    return 1;
  }

  const sources = listSources(sourceDir);
  if (sources.length === 0) {
    warn(t.none(configured));
    return 0;
  }

  const outDir = path.join(root, OUTPUT_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  const used = new Set<string>();
  let ingested = 0;
  let skipped = 0;
  let piiWarnings = 0;

  for (const rel of sources) {
    const ext = path.extname(rel).toLowerCase();
    let target = rel.slice(0, -ext.length) + '.md';
    // Same base name with different extensions must not overwrite each other.
    if (used.has(target.toLowerCase())) target = `${rel}.md`;
    used.add(target.toLowerCase());

    let text: string;
    try {
      text = COPIED.has(ext)
        ? fs.readFileSync(path.join(sourceDir, rel), 'utf8')
        : convert(path.join(sourceDir, rel));
    } catch (error) {
      skipped++;
      const missing = (error as { code?: string }).code === 'ENOENT';
      warn(
        missing
          ? t.noMarkitdown(rel)
          : t.convertFailed(rel, error instanceof Error ? error.message : String(error))
      );
      continue;
    }
    if (!text.trim()) {
      skipped++;
      warn(t.empty(rel));
      continue;
    }

    fs.mkdirSync(path.dirname(path.join(outDir, target)), { recursive: true });
    fs.writeFileSync(path.join(outDir, target), text);
    ingested++;
    log(`${rel} -> ${OUTPUT_DIR}/${target}`);

    const byKind = new Map<PiiKind, number[]>();
    for (const { kind, line } of scanPii(text))
      byKind.set(kind, [...(byKind.get(kind) ?? []), line]);
    for (const [kind, lines] of byKind) {
      piiWarnings++;
      warn(t.pii(kind, `${OUTPUT_DIR}/${target}`, lines.slice(0, 10)));
    }
  }

  log(t.summary(ingested, skipped, piiWarnings));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { config } = await import('dotenv');
  config({ quiet: true });
  process.exitCode = ingestDocs();
}
