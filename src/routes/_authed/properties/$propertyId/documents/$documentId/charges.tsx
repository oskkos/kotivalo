// The correction page of a charge invoice's reading (openspec:
// charge-invoice-reading, "Correcting a charge invoice's reading"). Anyone who
// may not record, or a document without a reading, is sent back to the
// document.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { ChargeInvoiceCorrections } from '#/features/charge-invoice-reading/ChargeInvoiceCorrections'
import { getChargeInvoice } from '#/features/charge-invoice-reading/functions'
import { getDocument } from '#/features/documents/functions'
import { groupSearch } from '#/features/documents/kinds'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/documents/$documentId/charges',
)({
  // The group chosen in the list of the documents, to return with.
  validateSearch: z.object({ group: groupSearch }),
  loaderDeps: ({ search }) => ({ group: search.group }),
  loader: async ({ params, deps }) => {
    const [document, card] = await Promise.all([
      getDocument({
        data: { propertyId: params.propertyId, documentId: params.documentId },
      }),
      getChargeInvoice({
        data: { propertyId: params.propertyId, documentId: params.documentId },
      }),
    ])
    if (!document.ok || !card.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (card.card !== 'read') {
      throw redirect({
        to: '/properties/$propertyId/documents/$documentId',
        params,
        search: { group: deps.group },
      })
    }
    return { document, card }
  },
  head: () => ({ meta: [{ title: m.charge_invoice_fix_title() }] }),
  component: CorrectionsRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_document_not_found_title()}
      text={m.reason_document_not_found()}
      backLabel={m.documents_back()}
    />
  ),
})

function CorrectionsRoute() {
  const { document, card } = Route.useLoaderData()
  const { group } = Route.useSearch()
  const router = useRouter()
  const toDetails = () =>
    router.navigate({
      to: '/properties/$propertyId/documents/$documentId',
      params: {
        propertyId: document.property.id,
        documentId: document.document.id,
      },
      search: { group },
    })
  return (
    <ChargeInvoiceCorrections
      propertyId={document.property.id}
      documentId={document.document.id}
      documentName={document.document.name}
      streetAddress={document.property.streetAddress}
      today={document.today}
      reading={card.reading}
      version={card.version}
      resolutions={card.suggestion.resolutions}
      labels={card.labels}
      onClose={() => {
        void toDetails()
      }}
      onSaved={async () => {
        await router.invalidate()
        await toDetails()
      }}
    />
  )
}
