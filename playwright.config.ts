import { defineConfig, devices } from '@playwright/test';
import { environment } from '@config/environments';
import { storageStatePath } from '@lib/auth';

const browsers = [
  { name: 'chromium', device: 'Desktop Chrome' },
  { name: 'firefox', device: 'Desktop Firefox' },
  { name: 'webkit', device: 'Desktop Safari' },
] as const;

// scripts/run-suite.mjs sets TEST_GREP (e.g. `@smoke`). It is applied per spec project, never to the
// setup projects: a CLI `--grep` would also filter out the auth setup tests that specs depend on.
const suiteGrep = process.env.TEST_GREP ? new RegExp(process.env.TEST_GREP) : undefined;

export default defineConfig({
  testDir: './src/tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? '100%' : undefined,
  // json feeds `npm run runs:compare`; CI passes its own --reporter list, which replaces this one.
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-runs/last-run.json' }],
  ],
  use: { baseURL: environment.BASE_URL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer:
    environment.ENV === 'local'
      ? {
          command: 'node scripts/demo-server.mjs',
          url: `${environment.BASE_URL}/health`,
          reuseExistingServer: false,
        }
      : undefined,
  projects: browsers.flatMap(({ name, device }) => [
    { name: `${name}-setup`, testMatch: /auth\.ui\.setup\.ts/, use: { ...devices[device] } },
    {
      name,
      testMatch: /\.spec\.ts$/,
      dependencies: [`${name}-setup`],
      grep: suiteGrep,
      use: { ...devices[device], storageState: storageStatePath(name) },
    },
  ]),
});
