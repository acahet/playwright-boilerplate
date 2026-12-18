import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkBrowserInstall,
  extractBrowserRefs,
  installCommand,
  resolveRequiredEngines,
} from '#scripts/check-browser-install.ts';

const DEVICES = {
  'Desktop Chrome': { defaultBrowserType: 'chromium' },
  'Desktop Firefox': { defaultBrowserType: 'firefox' },
  'Desktop Safari': { defaultBrowserType: 'webkit' },
  'Pixel 7': { defaultBrowserType: 'chromium' },
  'iPhone 15': { defaultBrowserType: 'webkit' },
};

const CONFIG = `
const browsers = [
  { name: 'chromium', device: 'Desktop Chrome' },
  { name: 'iphone-15', device: 'iPhone 15' },
  { name: 'pixel-7', device: 'Pixel 7' },
] as const;
// { name: 'firefox', device: 'Desktop Firefox' },
`;

describe('extractBrowserRefs with Windows line endings', () => {
  it('ignores comments in a CRLF config', () => {
    assert.deepEqual(extractBrowserRefs(CONFIG.replaceAll('\n', '\r\n')), [
      'Desktop Chrome',
      'iPhone 15',
      'Pixel 7',
    ]);
  });
});

describe('resolveRequiredEngines', () => {
  it('maps desktop and mobile emulation presets to engines, ignoring comments', () => {
    assert.deepEqual(resolveRequiredEngines(CONFIG, { devices: DEVICES }), ['chromium', 'webkit']);
  });

  it('reads devices[...] lookups and explicit browserName values', () => {
    const source = `use: { ...devices['Desktop Firefox'] }, x: { browserName: 'webkit' }`;
    assert.deepEqual(resolveRequiredEngines(source, { devices: DEVICES }), ['firefox', 'webkit']);
  });

  it('guesses the engine of a device missing from the registry', () => {
    assert.deepEqual(resolveRequiredEngines(`device: 'iPad Pro 99'`), ['webkit']);
    assert.deepEqual(resolveRequiredEngines(`device: 'Galaxy S99'`), ['chromium']);
  });

  it('defaults to chromium without references, and to nothing for API-only projects', () => {
    assert.deepEqual(resolveRequiredEngines('export default {}'), ['chromium']);
    assert.deepEqual(resolveRequiredEngines('export default {}', { apiOnly: true }), []);
  });
});

describe('extractBrowserRefs', () => {
  it('keeps source order', () => {
    assert.deepEqual(extractBrowserRefs(CONFIG), ['Desktop Chrome', 'iPhone 15', 'Pixel 7']);
  });
});

describe('checkBrowserInstall', () => {
  const executablePaths = {
    chromium: '/cache/chromium-1234/chrome',
    firefox: '/cache/firefox-1/firefox',
    webkit: '/cache/webkit-2/pw_run.sh',
  };

  it('passes when every required binary exists, ignoring unused ones', () => {
    const exists = (file: string) => file !== executablePaths.firefox;
    assert.deepEqual(
      checkBrowserInstall({
        required: ['chromium', 'webkit'],
        executablePaths,
        version: '1.65.2',
        exists,
      }),
      []
    );
  });

  it('names the version, path and exact install command for only the missing engines', () => {
    const [message, ...rest] = checkBrowserInstall({
      required: ['chromium', 'webkit'],
      executablePaths,
      version: '1.65.2',
      exists: (file) => file === executablePaths.chromium,
    });
    assert.equal(rest.length, 0);
    assert.ok(message);
    assert.match(message, /1\.65\.2/);
    assert.match(message, /webkit-2/);
    assert.ok(message.includes('Run: npx playwright install webkit'));
    assert.ok(!message.includes('install chromium'));
  });

  it('fails when Playwright reports no executable path', () => {
    const problems = checkBrowserInstall({
      required: ['chromium'],
      executablePaths: { chromium: '' },
      version: '1.65.2',
      exists: () => true,
    });
    assert.equal(problems.length, 1);
    assert.ok(problems[0]?.includes(installCommand(['chromium'])));
  });

  it('only flags unused installed engines in strict mode', () => {
    const input = {
      required: ['chromium'],
      executablePaths,
      version: '1.65.2',
      exists: () => true,
    };
    assert.deepEqual(checkBrowserInstall(input), []);
    const [message] = checkBrowserInstall({ ...input, strict: true });
    assert.ok(message);
    assert.match(message, /firefox, webkit installed but no playwright\.config\.ts project/);
  });

  it('requires nothing for an API-only project', () => {
    assert.deepEqual(
      checkBrowserInstall({
        required: [],
        executablePaths,
        version: '1.65.2',
        exists: () => false,
      }),
      []
    );
  });
});
