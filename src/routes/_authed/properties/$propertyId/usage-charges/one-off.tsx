import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getUsageCharges } from '#/features/usage-charges/functions'
import { UsageChargeExceptionForm } from '#/features/usage-charges/UsageChargeExceptionForm'
import { m } from '#/paraglide/messages.js'

const search = z.object({
  /** The usage charge's id. */
  charge: z.string().optional().catch(undefined),
  /** The month `YYYY-MM`. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  /** The page the form was opened from. */
  from: z.enum(['usage-charges', 'ledger']).optional().catch(undefined),
  /** The ledger's year, to return to. */
  year: z.number().int().optional().catch(undefined),
})

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/usage-charges/one-off',
)({
  validateSearch: search,
  loader: async ({ params }) => {
    const view = await getUsageCharges({
      data: { propertyId: params.propertyId },
    })
    if (!view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!view.canRecord) {
      // Members see the one-off months on the page; only owners change them.
      throw redirect({
        to: '/properties/$propertyId/usage-charges',
        params: { propertyId: params.propertyId },
      })
    }
    return view
  },
  head: () => ({
    meta: [
      {
        title: m.amounts_form_page_title({ title: m.month_exception_title() }),
      },
    ],
  }),
  component: UsageChargeExceptionRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function UsageChargeExceptionRoute() {
  const view = Route.useLoaderData()
  const { charge, month } = Route.useSearch()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const toPage = () =>
    router.navigate({
      to: '/properties/$propertyId/usage-charges',
      params: { propertyId },
    })
  return (
    <UsageChargeExceptionForm
      // A fresh form for each usage charge and month opened.
      key={`${charge ?? ''}-${month ?? ''}`}
      propertyId={propertyId}
      view={view}
      address={view.property.streetAddress}
      initial={{ charge, month }}
      onDone={() => router.invalidate().then(toPage)}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
