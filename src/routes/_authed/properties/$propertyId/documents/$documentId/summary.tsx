// The page that corrects a housing company paper's summary (openspec:
// charge-invoice-reading, "Correcting a paper's summary"). Anyone who may not
// record, or a document without a summary, is sent back to the document.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getChargeInvoice } from '#/features/charge-invoice-reading/functions'
import { SummaryCorrections } from '#/features/charge-invoice-reading/SummaryCorrections'
import { getDocument } from '#/features/documents/functions'
import { groupSearch } from '#/features/documents/kinds'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/documents/$documentId/summary',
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
    if (
      card.card !== 'read' ||
      (card.reading.summary?.length ?? 0) +
        (card.reading.dates?.length ?? 0) ===
        0
    ) {
      throw redirect({
        to: '/properties/$propertyId/documents/$documentId',
        params,
        search: { group: deps.group },
      })
    }
    return { document, card }
  },
  head: () => ({ meta: [{ title: m.paper_summary_fix_title() }] }),
  component: SummaryRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_document_not_found_title()}
      text={m.reason_document_not_found()}
      backLabel={m.documents_back()}
    />
  ),
})

function SummaryRoute() {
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
    <SummaryCorrections
      propertyId={document.property.id}
      documentId={document.document.id}
      documentName={document.document.name}
      streetAddress={document.property.streetAddress}
      reading={card.reading}
      version={card.version}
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
