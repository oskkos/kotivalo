import Link from '@mui/material/Link'
import {
  createFileRoute,
  createLink,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getProperty } from '#/features/properties/functions'
import { ChargeExceptionForm } from '#/features/recurring-amounts/ChargeExceptionForm'
import { getRecurringAmounts } from '#/features/recurring-amounts/functions'
import { yearParam } from '#/lib/year-search'
import { m } from '#/paraglide/messages.js'

const search = z.object({
  /** `maintenance` or a financing charge's id. */
  charge: z.string().optional().catch(undefined),
  /** The month `YYYY-MM`. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  /** Opened from the income and costs page: it returns there. */
  from: z.literal('ledger').optional().catch(undefined),
  /** The year shown on the page the form was opened from, to return to. */
  year: yearParam,
})

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/amounts/one-off',
)({
  validateSearch: search,
  loaderDeps: ({ search: { charge, month } }) => ({ charge, month }),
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
      // Members see the one-off months on the page; only owners change them.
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
        title: m.amounts_form_page_title({ title: m.month_exception_title() }),
      },
    ],
  }),
  component: ChargeExceptionRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

const TextLink = createLink(Link)

function ChargeExceptionRoute() {
  const { view, address } = Route.useLoaderData()
  const { charge, month, from, year } = Route.useSearch()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  // Back where the form was opened: the income and costs page of its month,
  // or the charge amounts page.
  const toPage = () =>
    from === 'ledger'
      ? router.navigate({
          to: '/properties/$propertyId/ledger',
          params: { propertyId },
          search: { year, month },
        })
      : router.navigate({
          to: '/properties/$propertyId/amounts',
          params: { propertyId },
          search: { year },
        })
  return (
    <ChargeExceptionForm
      // A fresh form for each charge and month opened.
      key={`${charge ?? ''}-${month ?? ''}`}
      propertyId={propertyId}
      view={view}
      address={address}
      initial={{ charge, month }}
      pageLink={
        from === 'ledger' ? (
          <TextLink
            to="/properties/$propertyId/amounts"
            params={{ propertyId }}
            sx={{
              fontWeight: 800,
              minHeight: 44,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {m.month_exception_open_charges()}
          </TextLink>
        ) : undefined
      }
      onDone={() => router.invalidate().then(toPage)}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
