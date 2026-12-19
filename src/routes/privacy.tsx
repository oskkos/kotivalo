import { createFileRoute } from '@tanstack/react-router'
import { LegalDocumentView } from '#/features/privacy/LegalDocumentView'
import { legalDocument } from '#/features/privacy/content'
import { requestOrigin } from '#/lib/request-origin'
import { getLocale } from '#/paraglide/runtime.js'

// Public, like /sign-in: the notice is read before signing in.
export const Route = createFileRoute('/privacy')({
  validateSearch: (search): { from?: string } =>
    typeof search.from === 'string' ? { from: search.from } : {},
  head: () => ({
    meta: [
      { title: `${legalDocument('privacy', getLocale()).title} – Kotivalo` },
      { name: 'robots', content: 'index, follow' },
    ],
    // One indexed address, whatever `from` the link carried.
    links: [{ rel: 'canonical', href: `${requestOrigin()}/privacy` }],
  }),
  component: PrivacyRoute,
})

function PrivacyRoute() {
  const { from } = Route.useSearch()
  return <LegalDocumentView kind="privacy" from={from} />
}
