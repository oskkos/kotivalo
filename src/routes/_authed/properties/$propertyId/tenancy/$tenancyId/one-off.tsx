import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getTenancy } from '#/features/tenancies/functions'
import { RentExceptionForm } from '#/features/tenancies/RentExceptionForm'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'

const search = z.object({
  /** The month `YYYY-MM` to open on. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  /** Where it was opened from: the Tenancy page, or the month's payments page. */
  from: z.enum(['tenancy', 'payments']).optional().catch(undefined),
})

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/one-off',
)({
  validateSearch: search,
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
        title: m.amounts_form_page_title({ title: m.month_exception_title() }),
      },
    ],
  }),
  component: RentExceptionRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function RentExceptionRoute() {
  const { tenancy, others, rents, rentExceptions, property, today } =
    Route.useLoaderData()
  const { month, from } = Route.useSearch()
  const { propertyId, tenancyId } = Route.useParams()
  const router = useRouter()
  // Back to the month's payments page when opened from it, else the Tenancy page.
  const back = () =>
    month !== undefined && from === 'payments'
      ? router.navigate({
          to: '/properties/$propertyId/rent/$tenancyId/$month',
          params: { propertyId, tenancyId, month },
          search: {},
        })
      : router.navigate(tenancyPageLink(propertyId, tenancy, others, today))
  return (
    <RentExceptionForm
      // A fresh form for each month opened.
      key={month ?? ''}
      propertyId={propertyId}
      address={property.streetAddress}
      tenancy={tenancy}
      rents={rents}
      rentExceptions={rentExceptions}
      today={today}
      initialMonth={month}
      onDone={async () => {
        await router.invalidate()
        await back()
      }}
      onClose={() => {
        void back()
      }}
    />
  )
}
