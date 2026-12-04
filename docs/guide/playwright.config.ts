import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import {
  common,
  demoProject,
  GUIDE_LANGUAGES,
  phone,
  ROOT,
  webServer,
} from './capture/base-config.ts'
import { authFiles } from './capture/paths.ts'

// The guide's screenshots (design.md, decision 6, and
// add-guide-translations, decision 5): each language has a demo project that
// fills in its own demo accounts, and a language project that then walks each
// page's capture script with those accounts, the app in that language.
export default defineConfig({
  ...common,
  outputDir: join(ROOT, 'test-results/guide'),
  globalSetup: './capture/global-setup.ts',
  use: phone,
  projects: GUIDE_LANGUAGES.flatMap((language) => [
    demoProject(language),
    {
      name: language,
      testMatch: /\.capture\.ts/,
      dependencies: [`demo-${language}`],
      use: {
        locale: `${language}-FI`,
        storageState: authFiles(language).annika,
      },
    },
  ]),
  webServer,
})
