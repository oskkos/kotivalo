import { createFileRoute } from '@tanstack/react-router'
import { getSeller } from '#/features/plus-subscription/functions'
import { LegalDocumentView } from '#/features/privacy/LegalDocumentView'
import { legalDocument } from '#/features/privacy/content'
import { requestOrigin } from '#/lib/request-origin'
import { getLocale } from '#/paraglide/runtime.js'

// Public, like /sign-in: the terms are read before signing in.
export const Route = createFileRoute('/terms')({
  validateSearch: (search): { from?: string } =>
    typeof search.from === 'string' ? { from: search.from } : {},
  // The terms of sale name the seller.
  loader: async () => ({ seller: await getSeller() }),
  head: () => ({
    meta: [
      { title: `${legalDocument('terms', getLocale()).title} – Kotivalo` },
      { name: 'robots', content: 'index, follow' },
    ],
    // One indexed address, whatever `from` the link carried.
    links: [{ rel: 'canonical', href: `${requestOrigin()}/terms` }],
  }),
  component: TermsRoute,
})

function TermsRoute() {
  const { from } = Route.useSearch()
  const { seller } = Route.useLoaderData()
  return <LegalDocumentView kind="terms" from={from} seller={seller} />
}
