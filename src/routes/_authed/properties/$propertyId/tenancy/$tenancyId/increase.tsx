// The form of a tenancy's rent increase terms (openspec: rent-increases,
// "Setting rent increase terms"). Those who can't record go to the tenancy's
// page.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getRentIncrease } from '#/features/rent-increases/functions'
import { RentIncreaseTermsForm } from '#/features/rent-increases/RentIncreaseTermsForm'
import { getTenancy } from '#/features/tenancies/functions'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/increase',
)({
  loader: async ({ params }) => {
    const ids = { propertyId: params.propertyId, tenancyId: params.tenancyId }
    const [result, increase] = await Promise.all([
      getTenancy({ data: ids }),
      getRentIncrease({ data: { ...ids, figures: 'all' } }),
    ])
    if (!result.ok || !increase.ok) {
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
    return { ...result, terms: increase.terms, figures: increase.figures }
  },
  head: () => ({
    meta: [
      {
        title: m.amounts_form_page_title({
          title: m.rent_increase_form_title(),
        }),
      },
    ],
  }),
  component: RentIncreaseRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function RentIncreaseRoute() {
  const { tenancy, others, rents, property, today, terms, figures } =
    Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const toPage = () =>
    router.navigate(tenancyPageLink(propertyId, tenancy, others, today))
  return (
    <RentIncreaseTermsForm
      propertyId={propertyId}
      address={property.streetAddress}
      tenancy={tenancy}
      rents={rents}
      terms={terms}
      figures={figures?.state === 'ready' ? figures.all : null}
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
