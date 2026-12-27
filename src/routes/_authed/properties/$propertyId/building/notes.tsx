// The notes form of a flat's building info (openspec: building-info, "Notes
// about the building").
import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getBuildingNotes } from '#/features/building-info/functions'
import { NotesForm } from '#/features/building-info/NotesForm'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/building/notes',
)({
  // A form starts from what is stored now: its defaults are read once, so
  // data cached from an earlier visit must never fill it in.
  gcTime: 0,
  loader: async ({ params }) => {
    const result = await getBuildingNotes({
      data: { propertyId: params.propertyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { propertyId: result.property.id, notes: result.notes }
  },
  head: () => ({ meta: [{ title: m.building_page_title() }] }),
  component: NotesRoute,
  notFoundComponent: PropertyNotFound,
})

function NotesRoute() {
  const { propertyId, notes } = Route.useLoaderData()
  const router = useRouter()
  return (
    <NotesForm
      propertyId={propertyId}
      notes={notes}
      onClose={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
      onDone={() => {
        void router.invalidate().then(() =>
          router.navigate({
            to: '/properties/$propertyId',
            params: { propertyId },
          }),
        )
      }}
    />
  )
}

/** The same for a flat that doesn't exist and one without access. */
function PropertyNotFound() {
  return (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  )
}
