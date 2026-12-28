import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { groupSearch } from '#/features/documents/kinds'
import { getProperty } from '#/features/properties/functions'
import { getRecurringAmounts } from '#/features/recurring-amounts/functions'
import { treatmentSearch } from '#/features/recurring-amounts/schemas'
import { TreatmentForm } from '#/features/recurring-amounts/TreatmentForm'
import { yearParam } from '#/lib/year-search'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/amounts/treatment',
)({
  // Filled in from a document's card; anything else is ignored (openspec:
  // charge-invoice-reading, "Setting the treatment a document suggests").
  // The group is the one chosen in the documents' list, to return with.
  validateSearch: treatmentSearch.extend({
    group: groupSearch,
    // The year shown on the charge amounts page, to return to.
    year: yearParam,
  }),
  loader: async ({ params }) => {
    const [view, property] = await Promise.all([
      getRecurringAmounts({ data: { propertyId: params.propertyId } }),
      getProperty({ data: { id: params.propertyId } }),
    ])
    if (!view.ok || !property.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!view.canRecord) {
      // Members see the treatment on the page; only owners change it.
      throw redirect({
        to: '/properties/$propertyId/amounts',
        params: { propertyId: params.propertyId },
      })
    }
    return { view, address: property.property.streetAddress }
  },
  head: () => ({
    meta: [
      {
        title: m.amounts_form_page_title({
          title: m.amounts_treatment_form_title(),
        }),
      },
    ],
  }),
  component: TreatmentRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function TreatmentRoute() {
  const { view, address } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const { treatment, from, document, group, year } = Route.useSearch()
  const router = useRouter()
  // Back to the document the values came from, otherwise to the amounts page.
  const toPage = () =>
    document === undefined
      ? router.navigate({
          to: '/properties/$propertyId/amounts',
          params: { propertyId },
          search: { year },
        })
      : router.navigate({
          to: '/properties/$propertyId/documents/$documentId',
          params: { propertyId, documentId: document },
          search: { group },
        })
  return (
    <TreatmentForm
      propertyId={propertyId}
      view={view}
      address={address}
      initial={{ treatment, from }}
      fromDocument={document !== undefined}
      onDone={() => router.invalidate().then(toPage)}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
