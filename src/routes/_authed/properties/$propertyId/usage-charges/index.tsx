import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getUsageCharges } from '#/features/usage-charges/functions'
import {
  AddUsageChargeLink,
  usageChargeLinks,
} from '#/features/usage-charges/UsageChargeLinks'
import { UsageChargeMonths } from '#/features/usage-charges/UsageChargesByMonthPage'
import { UsageChargesPage } from '#/features/usage-charges/UsageChargesPage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/usage-charges/',
)({
  loader: async ({ params }) => {
    const view = await getUsageCharges({
      data: { propertyId: params.propertyId },
    })
    if (!view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return view
  },
  head: () => ({ meta: [{ title: m.usage_charges_page_title() }] }),
  component: UsageChargesRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function UsageChargesRoute() {
  const view = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  return (
    <UsageChargesPage
      view={view}
      address={view.property.streetAddress}
      {...usageChargeLinks(propertyId)}
      add={<AddUsageChargeLink propertyId={propertyId} />}
      wideAdd={<AddUsageChargeLink propertyId={propertyId} top />}
      months={
        <UsageChargeMonths
          view={view}
          propertyId={propertyId}
          onYear={(year) => {
            void router.navigate({
              to: '/properties/$propertyId/usage-charges/months',
              params: { propertyId },
              search: { year },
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
