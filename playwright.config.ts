import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4178'
// Keep Firefox's macOS application data in the test workspace, separate
// from personal profiles. Its -profile switch only isolates the profile itself.
const firefoxHome = resolve('.cache/playwright-home')
if (process.platform === 'darwin') mkdirSync(firefoxHome, { recursive: true })
const firefoxLaunch = process.platform === 'darwin'
  ? { env: { ...process.env, CFFIXED_USER_HOME: firefoxHome } }
  : {}

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  timeout: 50_000,
  workers: 1,
  expect: { timeout: 15_000 },
  use: {
    baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure',
    actionTimeout: 15_000,
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4178 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'desktop',
      testMatch: ['**/entrance.spec.ts', '**/wheel.spec.ts', '**/portrait-source.spec.ts', '**/content.spec.ts'],
      use: { browserName: 'chromium', channel: 'chromium', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'laptop',
      testMatch: ['**/entrance.spec.ts', '**/wheel.spec.ts'],
      use: { browserName: 'chromium', channel: 'chromium', viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'phone',
      testMatch: ['**/entrance.spec.ts', '**/swipe.spec.ts'],
      use: {
        browserName: 'chromium', channel: 'chromium', isMobile: true, hasTouch: true,
        deviceScaleFactor: 3, viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'webkit-phone',
      testMatch: '**/entrance.spec.ts',
      use: {
        browserName: 'webkit', isMobile: true, hasTouch: true,
        deviceScaleFactor: 2, viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'firefox',
      testMatch: ['**/entrance.spec.ts', '**/wheel.spec.ts'],
      use: { browserName: 'firefox', launchOptions: firefoxLaunch, viewport: { width: 1440, height: 900 } },
    },
  ],
})
