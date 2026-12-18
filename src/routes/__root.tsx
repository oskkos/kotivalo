import { useEffect, useState, type ReactNode } from 'react'
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import CssBaseline from '@mui/material/CssBaseline'
import InitColorSchemeScript from '@mui/material/InitColorSchemeScript'
import { ThemeProvider } from '@mui/material/styles'
import nunitoCss from '@fontsource-variable/nunito/wght.css?url'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { ErrorView } from '#/components/ErrorView'
import { NotFoundView } from '#/components/NotFoundView'
import { installClientLogging } from '#/lib/client-log'
import { INSTALL_HEAD_SCRIPT } from '#/lib/install-head-script'
import { registerServiceWorker } from '#/lib/service-worker'
import { renderedColorScheme } from '#/lib/rendered-color-scheme'
import { themeColorMeta } from '#/theme/theme-color'
import { themeFor } from '#/theme/theme'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      // The name under the icon on an iPhone's home screen.
      { name: 'apple-mobile-web-app-title', content: 'Kotivalo' },
      { title: 'Kotivalo' },
      // Not indexed unless a page says so: the front page (signed out),
      // /privacy and /terms (spec: "The public pages for search engines").
      // The router keeps the deepest page's tag for a name.
      { name: 'robots', content: 'noindex' },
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
  // Read once: after hydration MUI owns the attribute and the browser bar's
  // tags. A later render from a changed cookie would take the attribute away
  // from `system` on a dark device, and MUI sets it only when its resolved
  // scheme changes.
  const [scheme] = useState(renderedColorScheme)
  useEffect(() => {
    installClientLogging()
    registerServiceWorker()
  }, [])
  return (
    // A chosen scheme is rendered by the server; for `system` the script
    // below sets the attribute before the body paints, which React can't know.
    <html
      lang={locale}
      data-color-scheme={scheme === 'system' ? undefined : scheme}
      suppressHydrationWarning
    >
      <head>
        {/* Not in head(): the router keeps one meta tag for each name, and
            the device's two colours differ only by their media query. */}
        {themeColorMeta(scheme).map((meta) => (
          <meta key={meta.media ?? 'chosen'} {...meta} />
        ))}
        <HeadContent />
        {/* Keeps `beforeinstallprompt` from before hydration (src/lib/install.ts). */}
        {/* eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- a fixed string, no user data */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_HEAD_SCRIPT }} />
      </head>
      <body>
        {scheme === 'system' ? (
          <InitColorSchemeScript
            attribute="data-color-scheme"
            defaultMode="system"
          />
        ) : null}
        {/* The cookie is the only per-device record of the appearance, so MUI
            keeps nothing in localStorage. */}
        <ThemeProvider
          theme={themeFor(locale)}
          storageManager={null}
          defaultMode={scheme}
        >
          <CssBaseline />
          {children}
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
