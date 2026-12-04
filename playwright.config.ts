import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const SYSTEM_CHROME_PATH = '/usr/bin/google-chrome';

function getBrowserLaunchOptions() {
  // Allow using Playwright-managed Chromium in CI while seamlessly falling back
  // to system Google Chrome locally if Playwright browsers aren't pre-downloaded.
  if (!process.env.CI && process.env.PLAYWRIGHT_USE_BUNDLED !== 'true' && fs.existsSync(SYSTEM_CHROME_PATH)) {
    return { executablePath: SYSTEM_CHROME_PATH };
  }
  return {};
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }]
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'node demo-app/server.mjs',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  },
  projects: [
    {
      name: 'ui-chromium',
      testDir: './tests/ui',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: getBrowserLaunchOptions()
      }
    },
    {
      name: 'api',
      testDir: './tests/api'
    },
    {
      name: 'ai-eval',
      testDir: './tests/ai-eval',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: getBrowserLaunchOptions()
      }
    }
  ]
});
