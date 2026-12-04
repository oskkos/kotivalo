import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import {
  common,
  demoProject,
  phone,
  ROOT,
  webServer,
} from './capture/base-config.ts'

// The install dialog's screenshots (add-manifest-screenshots, decision 2):
// the guide's Finnish demo accounts and web server, but no global setup, so a
// run doesn't empty the guide's shots folder.
export default defineConfig({
  ...common,
  outputDir: join(ROOT, 'test-results/manifest'),
  use: phone,
  projects: [
    demoProject('fi'),
    {
      name: 'manifest',
      testMatch: /manifest\.screens\.ts/,
      dependencies: ['demo-fi'],
      use: { locale: 'fi-FI' },
    },
  ],
  webServer,
})
