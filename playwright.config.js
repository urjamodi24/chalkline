import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.WEB_PORT || 3000);

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  // The first visit to a page compiles it, which is slow on the dev server: open them all first.
  globalSetup: './e2e/global-setup.js',
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  // The local dev server compiles slowly on Windows (WebAssembly compiler), so run tests one at a time there.
  workers: process.env.CI ? 2 : 1,
  use: {
    baseURL: process.env.BASE_URL || `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        // On Windows, use the Edge that is already installed instead of downloading a browser.
        channel: process.platform === 'win32' ? 'msedge' : undefined,
      },
    },
  ],
  // Start the sync server and the web app unless they are already running.
  webServer: process.env.BASE_URL
    ? undefined
    : [
        {
          command: 'npm run start --workspace apps/sync',
          url: 'http://localhost:1234',
          reuseExistingServer: true,
        },
        {
          command: process.env.CI
            ? `npm run start --workspace apps/web -- -p ${PORT}`
            : `npm run dev --workspace apps/web -- -p ${PORT}`,
          url: `http://localhost:${PORT}`,
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ],
});
