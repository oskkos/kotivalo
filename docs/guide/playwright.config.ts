import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import {
  common,
  demoProject,
  phone,
  ROOT,
  webServer,
} from './capture/base-config.ts'

// The guide's screenshots (design.md, decision 6): the demo project fills in
// the demo accounts; the language projects then walk each page's capture
// script with those accounts. Only Finnish for now.
export default defineConfig({
  ...common,
  outputDir: join(ROOT, 'test-results/guide'),
  globalSetup: './capture/global-setup.ts',
  use: phone,
  projects: [
    demoProject,
    {
      name: 'fi',
      testMatch: /\.capture\.ts/,
      dependencies: ['demo'],
      use: { locale: 'fi-FI' },
    },
  ],
  webServer,
})
