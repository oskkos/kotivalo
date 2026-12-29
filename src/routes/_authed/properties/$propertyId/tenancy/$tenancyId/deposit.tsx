// The deposit return page (openspec: deposits, "Recording a deposit
// return"). Members, and tenancies that can't have a return yet, are sent
// back to the Tenancy page.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { DepositReturnForm } from '#/features/deposits/DepositReturnForm'
import { getDepositReturn } from '#/features/deposits/functions'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'
import { tenantNames } from '#/lib/tenant-names'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/deposit',
)({
  loader: async ({ params }) => {
    const result = await getDepositReturn({
      data: { propertyId: params.propertyId, tenancyId: params.tenancyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    const { tenancy } = result
    if (
      !result.canRecord ||
      tenancy.deposit == null ||
      tenancy.validTo === null
    ) {
      throw redirect(
        tenancyPageLink(
          params.propertyId,
          tenancy,
          result.others,
          result.today,
        ),
      )
    }
    return {
      ...result,
      deposit: tenancy.deposit,
      lastRentDay: tenancy.validTo,
    }
  },
  head: () => ({ meta: [{ title: m.deposit_return_title() }] }),
  component: DepositReturnRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function DepositReturnRoute() {
  const {
    tenancy,
    others,
    property,
    today,
    depositReturn,
    missing,
    deposit,
    lastRentDay,
  } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const toPage = () =>
    router.navigate(tenancyPageLink(propertyId, tenancy, others, today))
  return (
    <DepositReturnForm
      propertyId={propertyId}
      tenancyId={tenancy.id}
      address={property.streetAddress}
      tenantName={tenantNames(tenancy.tenants)}
      deposit={deposit}
      lastRentDay={lastRentDay}
      today={today}
      missing={missing}
      editing={depositReturn}
      onSaved={async () => {
        await router.invalidate()
        await toPage()
      }}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
