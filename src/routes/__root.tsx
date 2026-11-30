import { useEffect, type ReactNode } from 'react'
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import nunitoCss from '@fontsource-variable/nunito/wght.css?url'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { ErrorView } from '#/components/ErrorView'
import { NotFoundView } from '#/components/NotFoundView'
import { installClientLogging } from '#/lib/client-log'
import { registerServiceWorker } from '#/lib/service-worker'
import { THEME_COLOR } from '#/theme/theme-color'
import { themeFor } from '#/theme/theme'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { name: 'theme-color', content: THEME_COLOR.light },
      // The name under the icon on an iPhone's home screen.
      { name: 'apple-mobile-web-app-title', content: 'Kotivalo' },
      { title: 'Kotivalo' },
    ],
    links: [
      // Nunito is self-hosted (bundled from npm), so no request goes to Google.
      { rel: 'stylesheet', href: nunitoCss },
      // Installable app (public/; icons from scripts/generate-icons.ts).
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
  errorComponent: ErrorView,
  // Every address that matches no page (spec: "Showing that a page was not
  // found").
  notFoundComponent: () => (
    <NotFoundView
      title={m.not_found_title()}
      text={m.not_found_text()}
      backLabel={m.not_found_home()}
    />
  ),
})

function RootDocument({ children }: { children: ReactNode }) {
  const locale = getLocale()
  useEffect(() => {
    installClientLogging()
    registerServiceWorker()
  }, [])
  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        {/* The cookie is the only per-device record of the appearance, so MUI
            keeps nothing in localStorage. Light until the dark scheme is turned
            on (spec: "Following the device's dark mode"). */}
        <ThemeProvider
          theme={themeFor(locale)}
          storageManager={null}
          defaultMode="light"
        >
          <CssBaseline />
          {children}
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
