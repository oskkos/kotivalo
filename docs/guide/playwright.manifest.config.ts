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
// the guide's demo accounts and web server, but no global setup, so a run
// doesn't empty the guide's shots folder.
export default defineConfig({
  ...common,
  outputDir: join(ROOT, 'test-results/manifest'),
  use: phone,
  projects: [
    demoProject,
    {
      name: 'manifest',
      testMatch: /manifest\.screens\.ts/,
      dependencies: ['demo'],
      use: { locale: 'fi-FI' },
    },
  ],
  webServer,
})
