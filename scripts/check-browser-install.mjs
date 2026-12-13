// Fails fast when the Playwright Chromium build pinned by @playwright/test is not installed on
// this machine, so a stale or empty browser cache never surfaces as a confusing launch error.
// Plain Node. Run with `npm run browser:check`; it is part of `npm run verify:agent`.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const INSTALL_COMMAND = 'npx playwright install chromium';

/**
 * @param {{ executablePath: string, version: string, exists?: (path: string) => boolean }} input
 * @returns {string[]} one message per problem; empty when the pinned Chromium is installed
 */
export function checkBrowserInstall({ executablePath, version, exists = fs.existsSync }) {
  if (executablePath && exists(executablePath)) return [];
  return [
    `Chromium for @playwright/test ${version} is missing or outdated (expected ` +
      `${executablePath || 'no executable path'}). Run: ${INSTALL_COMMAND}`,
  ];
}

function main() {
  const require = createRequire(import.meta.url);
  const { chromium } = require('@playwright/test');
  const { version } = require('@playwright/test/package.json');
  const problems = checkBrowserInstall({ executablePath: chromium.executablePath(), version });
  if (problems.length > 0) {
    for (const problem of problems) console.error(`browser:check: ${problem}`);
    process.exit(1);
  }
  console.log(`browser:check: Chromium for @playwright/test ${version} is installed.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
