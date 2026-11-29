// What the guide's capture and the manifest screenshots share: the built app
// served under `vite preview`, as in the e2e tests, the phone size and the
// project that fills in the demo accounts with the e2e helpers (English; the
// accounts are then switched to Finnish).
import { join } from 'node:path'
import type { PlaywrightTestConfig } from '@playwright/test'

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
} as const satisfies PlaywrightTestConfig['use']

export const demoProject = {
  name: 'demo',
  testMatch: /demo\.setup\.ts/,
  use: { locale: 'en-US' },
} as const satisfies NonNullable<PlaywrightTestConfig['projects']>[number]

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
