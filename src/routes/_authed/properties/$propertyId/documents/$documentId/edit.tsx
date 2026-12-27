// Editing a document (openspec: documents, "Editing a document"). Members are
// sent back to the details.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { DocumentForm } from '#/features/documents/DocumentForm'
import { getDocument } from '#/features/documents/functions'
import { groupSearch, type DocumentGroup } from '#/features/documents/kinds'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/documents/$documentId/edit',
)({
  // The group chosen in the list of the documents, to return with.
  validateSearch: z.object({ group: groupSearch }),
  loaderDeps: ({ search }) => ({ group: search.group }),
  loader: async ({ params, deps }) => {
    const result = await getDocument({
      data: { propertyId: params.propertyId, documentId: params.documentId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!result.canRecord) {
      throw redirect({
        to: '/properties/$propertyId/documents/$documentId',
        params,
        search: { group: deps.group },
      })
    }
    return result
  },
  head: () => ({ meta: [{ title: m.documents_page_title() }] }),
  component: EditDocumentRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_document_not_found_title()}
      text={m.reason_document_not_found()}
      backLabel={m.documents_back()}
    />
  ),
})

function EditDocumentRoute() {
  const { document, property, tenancies, today } = Route.useLoaderData()
  const { group } = Route.useSearch()
  const router = useRouter()
  const toDetails = (shown: DocumentGroup | undefined) =>
    router.navigate({
      to: '/properties/$propertyId/documents/$documentId',
      params: { propertyId: property.id, documentId: document.id },
      search: { group: shown },
    })
  return (
    <DocumentForm
      propertyId={property.id}
      streetAddress={property.streetAddress}
      tenancies={tenancies}
      today={today}
      editing={document}
      onClose={() => {
        void toDetails(group)
      }}
      onSaved={async (_documentId, savedGroup) => {
        await router.invalidate()
        // Moved out of the chosen group, the document wouldn't have a row
        // beside its details: show all of them.
        await toDetails(savedGroup === group ? group : undefined)
      }}
    />
  )
}
