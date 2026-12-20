// Correcting a tenancy's recorded ending (openspec: tenancies, "Correcting an
// ending"). Members, and a tenancy without an ending, go back to the
// tenancy's page.
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { EndTenancyForm } from '#/features/tenancies/EndTenancyForm'
import { getTenancy } from '#/features/tenancies/functions'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/ending',
)({
  loader: async ({ params }) => {
    const result = await getTenancy({
      data: { propertyId: params.propertyId, tenancyId: params.tenancyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!result.canRecord || result.tenancy.noticeGivenBy === null) {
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
  head: () => ({ meta: [{ title: m.tenancy_ending_edit_page_title() }] }),
  component: CorrectEndingRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function CorrectEndingRoute() {
  const { tenancy, others, property, today } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  // Back to where the tenancy was, before the correction.
  const back = tenancyPageLink(propertyId, tenancy, others, today)
  return (
    <EndTenancyForm
      editing
      propertyId={propertyId}
      address={property.streetAddress}
      tenancy={tenancy}
      today={today}
      onDone={async () => {
        await router.invalidate()
        await router.navigate(back)
      }}
      onClose={() => {
        void router.navigate(back)
      }}
    />
  )
}
