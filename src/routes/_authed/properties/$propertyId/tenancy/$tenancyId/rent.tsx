import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getTenancy } from '#/features/tenancies/functions'
import { TenancyRentForm } from '#/features/tenancies/TenancyRentForm'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/rent',
)({
  loader: async ({ params }) => {
    const result = await getTenancy({
      data: { propertyId: params.propertyId, tenancyId: params.tenancyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!result.canRecord) {
      throw redirect(
        tenancyPageLink(
          params.propertyId,
          result.tenancy,
          result.others,
          result.today,
        ),
      )
    }
    return result
  },
  head: () => ({
    meta: [
      {
        title: m.amounts_form_page_title({
          title: m.amounts_form_change_rent(),
        }),
      },
    ],
  }),
  component: TenancyRentRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function TenancyRentRoute() {
  const { tenancy, others, rents, property, today } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const toPage = () =>
    router.navigate(tenancyPageLink(propertyId, tenancy, others, today))
  return (
    <TenancyRentForm
      propertyId={propertyId}
      address={property.streetAddress}
      tenancy={tenancy}
      rents={rents}
      today={today}
      onDone={async () => {
        await router.invalidate()
        await toPage()
      }}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
