import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import { common, phone, ROOT, webServer } from './capture/base-config.ts'
import { ENGLISH } from '../../e2e/support/language.ts'

// Fills the local database with the open demo's data (openspec: public-demo),
// which the demo's workflow then exports: `pnpm demo:fill`.
export default defineConfig({
  ...common,
  outputDir: join(ROOT, 'test-results/demo'),
  retries: 0,
  use: phone,
  projects: [
    {
      name: 'public-demo',
      testMatch: /public-demo\.setup\.ts/,
      use: ENGLISH,
    },
  ],
  webServer,
})
