import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getProperty } from '#/features/properties/functions'
import { getRecurringAmounts } from '#/features/recurring-amounts/functions'
import { FinancingChargeForm } from '#/features/recurring-amounts/FinancingChargeForm'
import { yearSearch } from '#/lib/year-search'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/amounts/financing/new',
)({
  // The year shown on the page the form was opened from, to return to.
  validateSearch: yearSearch,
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
      // Members see the charges on the page; only owners add them.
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
          title: m.amounts_financing_add(),
        }),
      },
    ],
  }),
  component: NewFinancingChargeRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function NewFinancingChargeRoute() {
  const { view, address } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const { year } = Route.useSearch()
  const router = useRouter()
  const toPage = () =>
    router.navigate({
      to: '/properties/$propertyId/amounts',
      params: { propertyId },
      search: { year },
    })
  return (
    <FinancingChargeForm
      propertyId={propertyId}
      view={view}
      address={address}
      onDone={() => router.invalidate().then(toPage)}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
