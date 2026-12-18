// /sitemap.xml, from the request's origin (spec: "The public pages for search
// engines"). No session and nothing logged.
import { createFileRoute } from '@tanstack/react-router'
import { sitemapXml } from '#/features/front-page/search-engines'

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(sitemapXml(new URL(request.url).origin), {
          headers: { 'content-type': 'application/xml; charset=utf-8' },
        }),
    },
  },
})
