// @ts-check
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import { SITE_TITLE, starlightSidebar } from './lib/sidebar.ts'

// The guide's site (openspec/changes/archive/2026-11-29-add-user-guide, design.md, decisions 1
// and 7). Finnish is the root language, with Swedish under /sv/ and English
// under /en/; the title and the sidebar are in each page's language.
export default defineConfig({
  site: 'https://ohje.kotivalo.app',
  integrations: [
    starlight({
      title: { ...SITE_TITLE },
      logo: { src: './src/assets/logo.svg', alt: 'Kotivalo' },
      favicon: '/favicon.svg',
      defaultLocale: 'root',
      locales: {
        root: { label: 'Suomi', lang: 'fi' },
        sv: { label: 'Svenska', lang: 'sv' },
        en: { label: 'English', lang: 'en' },
      },
      customCss: [
        '@fontsource-variable/nunito/index.css',
        './src/styles/theme.css',
      ],
      sidebar: starlightSidebar(),
    }),
  ],
})
