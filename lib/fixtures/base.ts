import { mergeTests, test as playwrightTest } from '@playwright/test';
import { test as pages } from './page-fixture';

const ARIA_TIMEOUT_MS = 2_000;
const ARIA_MAX_CHARS = 20_000;

// Runs after every test. On failure it attaches the page's ARIA tree as `error-context`, the
// attachment scripts/harness/failure-extractor.mjs reads, unless one is already attached.
const failureContext = playwrightTest.extend<{ ariaSnapshotOnFailure: void }>({
  ariaSnapshotOnFailure: [
    async ({ page }, use, testInfo) => {
      await use();
      if (testInfo.status === testInfo.expectedStatus) return;
      if (testInfo.attachments.some((attachment) => attachment.name === 'error-context')) return;
      try {
        const tree = await page.locator('body').ariaSnapshot({ timeout: ARIA_TIMEOUT_MS });
        await testInfo.attach('error-context', {
          body: `# Page snapshot\n\n\`\`\`yaml\n${tree.slice(0, ARIA_MAX_CHARS)}\n\`\`\`\n`,
          contentType: 'text/markdown',
        });
      } catch {
        // A closed or crashed page must never mask the real test error.
      }
    },
    { auto: true },
  ],
});

export const test = mergeTests(pages, failureContext);
export { expect } from '@playwright/test';
