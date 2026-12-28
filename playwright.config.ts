import { defineConfig } from '@playwright/test'
import { ENGLISH } from './e2e/support/language.ts'

// The app shows dates in Finnish time, and the tests compute "today" with
// `new Date()`: run them on Finnish time too, or a CI run between 22:00 and
// 24:00 UTC expects yesterday. The workers inherit this from the runner.
process.env.TZ = 'Europe/Helsinki'

const PORT = 4173
const baseURL = `http://localhost:${String(PORT)}`

// End-to-end tests run against the built app served by `vite preview`, which
// runs the Worker in workerd with local bindings (D1, R2) from wrangler.jsonc.
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  // Every test makes its own accounts and flats, so the tests of a file can
  // run at the same time, and the shards are split by test, not by file.
  fullyParallel: true,
  // A CI runner has 4 vCPUs; Playwright's default is half of them.
  workers: process.env.CI ? 4 : undefined,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never' }],
        ['./scripts/ci/flaky-reporter.ts'],
      ]
    : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    timezoneId: 'Europe/Helsinki',
    // The app is in Finnish until a language is chosen; most tests are in
    // English (e2e/support/language.ts).
    ...ENGLISH,
  },
  projects: [
    {
      // Primary target: the phone size the UI is designed for (390 × 844).
      name: 'mobile',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
      testIgnore: /wide-screen\.spec\.ts/,
    },
    {
      // Wide screens: a laptop window (1280 × 800). Only the wide-screen
      // tests run here; the rest of the suite has the same behaviour at any
      // width. Tablet scenarios set their own viewport.
      name: 'desktop',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      },
      testMatch: /wide-screen\.spec\.ts/,
    },
  ],
  // Migrations first: the local D1 database (.wrangler/state) starts empty in
  // CI and on a fresh checkout.
  webServer: {
    command: `pnpm db:migrate:local && pnpm run build && pnpm exec vite preview --port ${String(PORT)} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
