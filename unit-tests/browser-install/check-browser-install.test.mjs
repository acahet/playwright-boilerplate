import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkBrowserInstall, INSTALL_COMMAND } from '../../scripts/check-browser-install.mjs';

describe('checkBrowserInstall', () => {
  it('passes when the pinned executable exists', () => {
    assert.deepEqual(
      checkBrowserInstall({
        executablePath: '/cache/chrome',
        version: '1.65.2',
        exists: () => true,
      }),
      []
    );
  });

  it('names the version, path and exact install command when the binary is missing', () => {
    const [msg] = checkBrowserInstall({
      executablePath: '/cache/chromium-1234/chrome',
      version: '1.65.2',
      exists: () => false,
    });
    assert.match(msg, /1\.65\.2/);
    assert.match(msg, /chromium-1234/);
    assert.ok(msg.includes(INSTALL_COMMAND));
    assert.equal(INSTALL_COMMAND, 'npx playwright install chromium');
  });

  it('fails when Playwright reports no executable path', () => {
    assert.equal(
      checkBrowserInstall({ executablePath: '', version: '1.65.2', exists: () => true }).length,
      1
    );
  });
});
