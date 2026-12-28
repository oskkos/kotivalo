import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import {
  ChargeMonths,
  chargesPageView,
} from '#/features/recurring-amounts/ChargesPage'
import { getProperty } from '#/features/properties/functions'
import { getChargesByMonth } from '#/features/recurring-amounts/functions'
import { RecurringAmountsPage } from '#/features/recurring-amounts/RecurringAmountsPage'
import { useAmountActions } from '#/features/recurring-amounts/use-amount-actions'
import { yearSearch } from '#/lib/year-search'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/amounts/',
)({
  validateSearch: yearSearch,
  loader: async ({ params }) => {
    const [view, property] = await Promise.all([
      getChargesByMonth({ data: { propertyId: params.propertyId } }),
      getProperty({ data: { id: params.propertyId } }),
    ])
    if (!view.ok || !property.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { view, address: property.property.streetAddress }
  },
  head: () => ({ meta: [{ title: m.amounts_page_title() }] }),
  component: RecurringAmountsRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function RecurringAmountsRoute() {
  const { view, address } = Route.useLoaderData()
  const { year } = Route.useSearch()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const actions = useAmountActions(propertyId, year)
  return (
    <RecurringAmountsPage
      view={view}
      address={address}
      {...actions}
      months={
        <ChargeMonths
          view={chargesPageView(view)}
          propertyId={propertyId}
          year={year}
          onYear={(chosen) => {
            void router.navigate({
              to: '/properties/$propertyId/amounts',
              params: { propertyId },
              search: { year: chosen },
              resetScroll: false,
            })
          }}
        />
      }
      onBack={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
    />
  )
}
