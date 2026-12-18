// /robots.txt, from the request's origin (spec: "The public pages for search
// engines"). No session and nothing logged.
import { createFileRoute } from '@tanstack/react-router'
import { robotsTxt } from '#/features/front-page/search-engines'

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(robotsTxt(new URL(request.url).origin), {
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        }),
    },
  },
})
