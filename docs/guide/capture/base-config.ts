// What the guide's capture and the manifest screenshots share: the built app
// served under `vite preview`, as in the e2e tests, the phone size and the
// project that fills in the demo accounts with the e2e helpers (English; the
// accounts are then switched to their language).
import { join } from 'node:path'
import type { PlaywrightTestConfig } from '@playwright/test'
import { ENGLISH } from '../../../e2e/support/language.ts'

// The app shows dates in Finnish time, and the demo data counts its months and
// years with `new Date()`: on Finnish time too, as in playwright.config.ts. The
// workers inherit this from the runner.
process.env.TZ = 'Europe/Helsinki'

const PORT = 4173
export const baseURL = `http://localhost:${String(PORT)}`
export const ROOT = join(import.meta.dirname, '../../..')

export const phone = {
  baseURL,
  browserName: 'chromium',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  trace: 'off',
  // The guide shows the app as production has it: nothing is sold yet.
  extraHTTPHeaders: { 'x-test-payments': 'off' },
} as const satisfies PlaywrightTestConfig['use']

/** The guide's languages, each with its own demo accounts and screenshots. */
export const GUIDE_LANGUAGES = ['fi', 'sv', 'en'] as const

/**
 * The project that fills in a language's demo accounts: `demo-<language>`.
 * The e2e helpers are English, so the browser is too; the accounts are then
 * switched to the language.
 */
export function demoProject(language: (typeof GUIDE_LANGUAGES)[number]) {
  return {
    name: `demo-${language}`,
    testMatch: /[/\\]demo\.setup\.ts/,
    use: ENGLISH,
  } as const satisfies NonNullable<PlaywrightTestConfig['projects']>[number]
}

export const webServer = {
  command: `pnpm db:migrate:local && pnpm run build && pnpm exec vite preview --port ${String(PORT)} --strictPort`,
  cwd: ROOT,
  url: baseURL,
  reuseExistingServer: !process.env.CI,
  timeout: 180_000,
} as const satisfies PlaywrightTestConfig['webServer']

export const common = {
  testDir: './capture',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
} as const satisfies PlaywrightTestConfig
