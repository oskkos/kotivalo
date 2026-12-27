// The form of a building contact (openspec: building-info, "Changing and
// removing a building contact"). A contact that doesn't exist or is another
// flat's is not found.
import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { ContactForm } from '#/features/building-info/ContactForm'
import { getBuildingContact } from '#/features/building-info/functions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/building/contacts/$contactId',
)({
  // A form starts from what is stored now: its defaults are read once, so
  // data cached from an earlier visit must never fill it in.
  gcTime: 0,
  loader: async ({ params }) => {
    const result = await getBuildingContact({
      data: { propertyId: params.propertyId, contactId: params.contactId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound({ data: result.reason })
    }
    return { propertyId: result.property.id, contact: result.contact }
  },
  head: () => ({ meta: [{ title: m.building_page_title() }] }),
  component: ContactRoute,
  notFoundComponent: ContactNotFound,
})

function ContactRoute() {
  const { propertyId, contact } = Route.useLoaderData()
  const router = useRouter()
  return (
    <ContactForm
      propertyId={propertyId}
      editing={contact}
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

/** The flat or the contact is not found: the page says which. */
function ContactNotFound(props: { data?: unknown }) {
  const contact = props.data === 'building_contact_not_found'
  return (
    <NotFoundView
      title={
        contact
          ? m.reason_building_contact_not_found_title()
          : m.reason_property_not_found_title()
      }
      text={
        contact
          ? m.reason_building_contact_not_found()
          : m.reason_property_not_found()
      }
      backLabel={m.property_back_to_list()}
    />
  )
}
