// Fails fast when a Playwright browser binary the project needs is not installed, so a stale or
// empty browser cache never surfaces as a confusing launch error. The required engines come from
// the projects in playwright.config.ts: a project's `device` (e.g. 'Pixel 7' -> chromium,
// 'iPhone 15' -> webkit) is resolved through Playwright's own device registry. Engines no project
// uses are never required, so nobody downloads them; with `--strict` they are reported as failures.
// Plain Node. Run with `npm run browser:check`; it is part of `npm run verify:agent`.
import fs from 'node:fs';
import { parseObject } from './json.ts';
import { fileURLToPath } from 'node:url';
import { readProfile } from './ai-agents.ts';

export const ENGINES = ['chromium', 'firefox', 'webkit'] as const;

export const installCommand = (engines: string[]) => `npx playwright install ${engines.join(' ')}`;

/** Device names and engines the config refers to, in source order. */
export function extractBrowserRefs(source: string) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const refs: { index: number; value: string }[] = [];
  const collect = (pattern: RegExp) =>
    refs.push(
      ...[...code.matchAll(pattern)].map((match) => ({ index: match.index, value: match[1] ?? '' }))
    );
  collect(/\bdevice:\s*['"]([^'"]+)['"]/g);
  collect(/\bdevices\[\s*['"]([^'"]+)['"]\s*\]/g);
  collect(/\b(?:browserName|defaultBrowserType):\s*['"](chromium|firefox|webkit)['"]/g);
  return refs.sort((a, b) => a.index - b.index).map((ref) => ref.value);
}

// Used only for devices missing from the registry (e.g. a custom one).
function guessEngine(device: string) {
  if (/iphone|ipad|safari|webkit/i.test(device)) return 'webkit';
  if (/firefox/i.test(device)) return 'firefox';
  return 'chromium';
}

export function resolveRequiredEngines(
  source: string,
  {
    devices = {},
    apiOnly = false,
  }: { devices?: Record<string, { defaultBrowserType?: string }>; apiOnly?: boolean } = {}
) {
  const refs = extractBrowserRefs(source);
  if (refs.length === 0) return apiOnly ? [] : ['chromium'];
  const engines = new Set(
    refs.map((ref) =>
      ENGINES.some((engine) => engine === ref)
        ? ref
        : (devices[ref]?.defaultBrowserType ?? guessEngine(ref))
    )
  );
  return ENGINES.filter((engine) => engines.has(engine));
}

export function checkBrowserInstall({
  required,
  executablePaths,
  version,
  strict = false,
  exists = fs.existsSync,
}: {
  required: string[];
  executablePaths: Record<string, string>;
  version: string;
  strict?: boolean;
  exists?: (path: string) => boolean;
}) {
  const installed = (engine: string) => {
    const file = executablePaths[engine];
    return !!file && exists(file);
  };
  const problems = [];
  const missing = required.filter((engine) => !installed(engine));
  if (missing.length > 0) {
    const where = missing
      .map((engine) => executablePaths[engine] || `${engine}: no executable path`)
      .join(', ');
    problems.push(
      `${missing.join(', ')} for @playwright/test ${version} ${missing.length === 1 ? 'is' : 'are'} ` +
        `missing or outdated (expected ${where}). Run: ${installCommand(missing)}`
    );
  }
  if (strict) {
    const unused = ENGINES.filter((engine) => !required.includes(engine) && installed(engine));
    if (unused.length > 0) {
      problems.push(
        `${unused.join(', ')} installed but no playwright.config.ts project uses it. ` +
          `Remove it, or add a project, so every machine runs the same binaries.`
      );
    }
  }
  return problems;
}

async function main() {
  const playwright = await import('@playwright/test');
  const { version } = parseObject(
    fs.readFileSync(new URL(import.meta.resolve('@playwright/test/package.json')), 'utf8')
  );
  if (typeof version !== 'string') throw new Error('Missing Playwright version');
  const source = fs.readFileSync('playwright.config.ts', 'utf8');
  const required = resolveRequiredEngines(source, {
    devices: playwright.devices,
    apiOnly: readProfile(process.cwd()).apiOnly === true,
  });
  const executablePaths = Object.fromEntries(
    ENGINES.map((engine) => [engine, playwright[engine].executablePath()])
  );
  const problems = checkBrowserInstall({
    required,
    executablePaths,
    version,
    strict: process.argv.includes('--strict'),
  });
  if (problems.length > 0) {
    for (const problem of problems) console.error(`browser:check: ${problem}`);
    process.exit(1);
  }
  console.log(
    required.length === 0
      ? 'browser:check: no browser required (API-only project).'
      : `browser:check: ${required.join(', ')} for @playwright/test ${version} installed.`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
