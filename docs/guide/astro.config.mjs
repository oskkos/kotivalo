// @ts-check
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import { starlightLanguageOptions } from './lib/sidebar.ts'

// The guide's site (openspec/changes/archive/2026-11-29-add-user-guide, design.md, decisions 1
// and 7). Finnish is the root language, with Swedish under /sv/ and English
// under /en/; the title and the sidebar are in each page's language.
export default defineConfig({
  site: 'https://ohje.kotivalo.app',
  integrations: [
    starlight({
      // The title, the locales and the sidebar, by language.
      ...starlightLanguageOptions(),
      logo: { src: './src/assets/logo.svg', alt: 'Kotivalo' },
      favicon: '/favicon.svg',
      // A link to the app in the header (src/components/AppLink.astro).
      components: { SocialIcons: './src/components/AppLink.astro' },
      customCss: [
        '@fontsource-variable/nunito/index.css',
        './src/styles/theme.css',
      ],
    }),
  ],
})
