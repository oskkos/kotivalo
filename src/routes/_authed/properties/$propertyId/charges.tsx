import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getProperty } from '#/features/properties/functions'
import {
  ChargesPage,
  chargesPageView,
} from '#/features/recurring-amounts/ChargesPage'
import { getChargesByMonth } from '#/features/recurring-amounts/functions'
import { ChargeAmounts } from '#/features/recurring-amounts/RecurringAmountsPage'
import { useAmountActions } from '#/features/recurring-amounts/use-amount-actions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/properties/$propertyId/charges')(
  {
    validateSearch: z.object({
      year: z.number().int().min(2000).max(2100).optional(),
    }),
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
    head: () => ({ meta: [{ title: m.charges_page_title() }] }),
    component: ChargesRoute,
    notFoundComponent: () => (
      <NotFoundView
        title={m.reason_property_not_found_title()}
        text={m.reason_property_not_found()}
        backLabel={m.property_back_to_list()}
      />
    ),
  },
)

function ChargesRoute() {
  const { view, address } = Route.useLoaderData()
  const { year } = Route.useSearch()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const actions = useAmountActions(propertyId, year)
  return (
    <ChargesPage
      view={chargesPageView(view)}
      propertyId={propertyId}
      address={address}
      year={year}
      amounts={<ChargeAmounts view={view} {...actions} />}
      onBack={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
      onYear={(chosen) => {
        void router.navigate({
          to: '/properties/$propertyId/charges',
          params: { propertyId },
          search: { year: chosen },
          resetScroll: false,
        })
      }}
    />
  )
}
