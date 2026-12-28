import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const channel =
  process.env.PW_CHANNEL ||
  (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? 'chrome' : undefined)
const baseURL = 'http://127.0.0.1:4179'

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 3,
  timeout: 20000,
  expect: { timeout: 4000 },
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    channel,
    locale: 'zh-CN',
    timezoneId: 'America/New_York',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 850 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    // The tests serve dist on their own port even when the interactive preview is still open.
    command: 'npm run preview -- --host 127.0.0.1 --port 4179 --strictPort --bypass-lock',
    url: baseURL + '/crontab/',
    reuseExistingServer: false,
    timeout: 15000,
  },
})
