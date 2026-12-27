// The add contact form of a flat's building info (openspec: building-info,
// "Adding a building contact").
import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { ContactForm } from '#/features/building-info/ContactForm'
import { getNewBuildingContact } from '#/features/building-info/functions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/building/contacts/new',
)({
  // A form starts from what is stored now: its defaults are read once, so
  // data cached from an earlier visit must never fill it in.
  gcTime: 0,
  loader: async ({ params }) => {
    const result = await getNewBuildingContact({
      data: { propertyId: params.propertyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { propertyId: result.property.id }
  },
  head: () => ({ meta: [{ title: m.building_page_title() }] }),
  component: NewContactRoute,
  notFoundComponent: PropertyNotFound,
})

function NewContactRoute() {
  const { propertyId } = Route.useLoaderData()
  const router = useRouter()
  const toDetails = () => {
    void router.invalidate().then(() =>
      router.navigate({
        to: '/properties/$propertyId',
        params: { propertyId },
      }),
    )
  }
  return (
    <ContactForm
      propertyId={propertyId}
      onClose={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
      onDone={toDetails}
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
