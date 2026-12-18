import { createFileRoute } from '@tanstack/react-router'
import { LegalDocumentView } from '#/features/privacy/LegalDocumentView'
import { legalDocument } from '#/features/privacy/content'
import { getLocale } from '#/paraglide/runtime.js'

// Public, like /sign-in: the terms are read before signing in.
export const Route = createFileRoute('/terms')({
  validateSearch: (search): { from?: string } =>
    typeof search.from === 'string' ? { from: search.from } : {},
  head: () => ({
    meta: [
      { title: `${legalDocument('terms', getLocale()).title} – Kotivalo` },
      { name: 'robots', content: 'index, follow' },
    ],
  }),
  component: TermsRoute,
})

function TermsRoute() {
  const { from } = Route.useSearch()
  return <LegalDocumentView kind="terms" from={from} />
}
