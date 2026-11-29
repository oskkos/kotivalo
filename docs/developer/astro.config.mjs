// @ts-check
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import mermaid from 'astro-mermaid'

// The developer reference (#147): pages generated from the code by
// `pnpm docs:generate` (scripts/docs/) into src/content/docs/reference/ and
// specs/, which are gitignored. English only. The colours and logo are the user
// guide's, so both sites look like Kotivalo.
export default defineConfig({
  site: 'https://dev.kotivalo.app',
  integrations: [
    // Mermaid diagrams (the schema's ER diagram) are drawn in the browser;
    // it must come before Starlight.
    mermaid({
      autoTheme: true,
      enableLog: false,
    }),
    starlight({
      title: 'Kotivalo – Developer reference',
      logo: { src: '../guide/src/assets/logo.svg', alt: 'Kotivalo' },
      favicon: '/favicon.svg',
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/oskkos/kotivalo',
        },
      ],
      customCss: [
        '@fontsource-variable/nunito/index.css',
        '../guide/src/styles/theme.css',
      ],
      sidebar: [
        { slug: '', label: 'Overview' },
        {
          label: 'Reference',
          items: [{ autogenerate: { directory: 'reference' } }],
        },
        {
          label: 'Specs and tests',
          items: [{ autogenerate: { directory: 'specs' } }],
        },
      ],
    }),
  ],
})
