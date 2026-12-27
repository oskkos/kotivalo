import Button from '@mui/material/Button'
import {
  createFileRoute,
  createLink,
  notFound,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { ChargeInvoiceCard } from '#/features/charge-invoice-reading/ChargeInvoiceCard'
import { getChargeInvoice } from '#/features/charge-invoice-reading/functions'
import { z } from 'zod'
import { getDocument, getDocuments } from '#/features/documents/functions'
import { DocumentsPage } from '#/features/documents/DocumentsPage'
import { groupOf, groupSearch } from '#/features/documents/kinds'
import { DocumentDetails } from '#/features/documents/DocumentDetails'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/documents/$documentId/',
)({
  // The group chosen in the list beside the document on wide screens.
  validateSearch: z.object({ group: groupSearch }),
  loader: async ({ params }) => {
    const [result, view] = await Promise.all([
      getDocument({
        data: { propertyId: params.propertyId, documentId: params.documentId },
      }),
      // The flat's documents, which wide screens show beside it.
      getDocuments({ data: { propertyId: params.propertyId } }),
    ])
    if (!result.ok || !view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    // Only a charge invoice has a card.
    const chargeInvoice =
      result.document.kind === 'housing_company'
        ? await getChargeInvoice({
            data: {
              propertyId: params.propertyId,
              documentId: params.documentId,
            },
          })
        : undefined
    return { ...result, chargeInvoice, view }
  },
  head: () => ({ meta: [{ title: m.documents_page_title() }] }),
  component: DocumentRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_document_not_found_title()}
      text={m.reason_document_not_found()}
      backLabel={m.documents_back()}
    />
  ),
})

const ButtonLink = createLink(Button)

function DocumentRoute() {
  const {
    document,
    property,
    role,
    canRecord,
    addedByYou,
    chargeInvoice,
    view,
  } = Route.useLoaderData()
  const { group } = Route.useSearch()
  const router = useRouter()
  const toList = (resetScroll = true) =>
    router.navigate({
      to: '/properties/$propertyId/documents',
      params: { propertyId: property.id },
      search: { group },
      resetScroll,
    })
  const read = chargeInvoice?.ok === true && chargeInvoice.card === 'read'
  const details = (
    <DocumentDetails
      document={document}
      property={property}
      role={role}
      canRecord={canRecord}
      addedByYou={addedByYou}
      read={read}
      editAction={
        <ButtonLink
          to="/properties/$propertyId/documents/$documentId/edit"
          params={{ propertyId: property.id, documentId: document.id }}
          search={{ group }}
          variant="contained"
          sx={{ minHeight: 52, borderRadius: 999 }}
        >
          {m.documents_edit()}
        </ButtonLink>
      }
      card={
        chargeInvoice?.ok && chargeInvoice.card !== 'none' ? (
          <ChargeInvoiceCard
            propertyId={property.id}
            documentId={document.id}
            view={chargeInvoice}
            group={group}
            onChanged={() => router.invalidate()}
            onFix={() => {
              void router.navigate({
                to: '/properties/$propertyId/documents/$documentId/charges',
                params: { propertyId: property.id, documentId: document.id },
                search: { group },
              })
            }}
            onFixSummary={() => {
              void router.navigate({
                to: '/properties/$propertyId/documents/$documentId/summary',
                params: { propertyId: property.id, documentId: document.id },
                search: { group },
              })
            }}
          />
        ) : null
      }
      onBack={() => {
        void toList()
      }}
      onClose={() => {
        // A read paper has no list beside it, so there is no place to keep.
        void toList(read)
      }}
      onDeleted={async () => {
        await router.invalidate()
        await toList()
      }}
    />
  )
  return (
    <DocumentsPage
      view={view}
      onBack={() => {
        void toList()
      }}
      group={group}
      onGroup={(chosen) => {
        if (chosen !== undefined && chosen !== groupOf(document)) {
          // The document has no row in that group, so its details close.
          void router.navigate({
            to: '/properties/$propertyId/documents',
            params: { propertyId: property.id },
            search: { group: chosen },
            resetScroll: false,
          })
          return
        }
        void router.navigate({
          to: '/properties/$propertyId/documents/$documentId',
          params: { propertyId: property.id, documentId: document.id },
          search: { group: chosen },
          resetScroll: false,
        })
      }}
      selected={{ id: document.id, details, alone: read }}
    />
  )
}
