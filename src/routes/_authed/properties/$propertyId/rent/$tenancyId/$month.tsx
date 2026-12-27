import {
  createFileRoute,
  createLink,
  notFound,
  useRouter,
} from '@tanstack/react-router'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import {
  getRentMonth,
  getRentPayments,
} from '#/features/rent-payments/functions'
import { RentMonthDetails } from '#/features/rent-payments/RentMonthDetails'
import { RentPaymentsPage } from '#/features/rent-payments/RentPaymentsPage'
import { MONTH } from '#/features/rent-payments/schemas'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/rent/$tenancyId/$month',
)({
  // The year of the rent payments page the month was opened from, if any.
  validateSearch: z.object({
    year: z.number().int().min(2000).max(2100).optional(),
  }),
  loader: async ({ params }) => {
    if (!MONTH.test(params.month)) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    // The flat's rent payments too, which wide screens show beside the month.
    const [view, list] = await Promise.all([
      getRentMonth({
        data: {
          propertyId: params.propertyId,
          tenancyId: params.tenancyId,
          month: params.month,
        },
      }),
      getRentPayments({ data: { propertyId: params.propertyId } }),
    ])
    if (!view.ok || !list.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { view, list }
  },
  head: () => ({ meta: [{ title: m.rent_month_page_title() }] }),
  component: RentMonthRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

const ButtonLink = createLink(Button)
const TextLink = createLink(Link)

function RentMonthRoute() {
  const { view, list } = Route.useLoaderData()
  const { propertyId, tenancyId, month } = Route.useParams()
  const { year } = Route.useSearch()
  const router = useRouter()
  const monthYear = Number(month.slice(0, 4))
  const toList = (chosen: number, resetScroll = true) => {
    void router.navigate({
      to: '/properties/$propertyId/rent',
      params: { propertyId },
      search: { year: chosen },
      resetScroll,
    })
  }
  const onBack = () => {
    if (year === undefined) {
      void router.navigate({
        to: '/properties/$propertyId',
        params: { propertyId },
      })
      return
    }
    toList(year)
  }
  const details = (
    <RentMonthDetails
      view={view}
      propertyId={propertyId}
      address={view.property.streetAddress}
      backTo={year === undefined ? 'flat' : 'payments'}
      onBack={onBack}
      onClose={() => {
        toList(monthYear, false)
      }}
      onChanged={() => router.invalidate()}
      exceptionAdd={
        view.canRecord ? (
          <ButtonLink
            to="/properties/$propertyId/tenancy/$tenancyId/one-off"
            params={{ propertyId, tenancyId }}
            search={{ month, from: 'payments' }}
            variant="outlined"
            sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2 }}
          >
            {m.rent_month_one_off_add()}
          </ButtonLink>
        ) : undefined
      }
      exceptionLink={
        view.canRecord
          ? (row) => (
              <TextLink
                to="/properties/$propertyId/tenancy/$tenancyId/one-off"
                params={{ propertyId, tenancyId }}
                search={{ month, from: 'payments' }}
                underline="none"
                color="inherit"
                sx={{ display: 'block' }}
              >
                {row}
              </TextLink>
            )
          : undefined
      }
    />
  )
  return (
    <RentPaymentsPage
      view={list}
      propertyId={propertyId}
      address={list.property.streetAddress}
      year={monthYear}
      onBack={onBack}
      onYear={(chosen) => {
        toList(chosen)
      }}
      onMonth={(chosen) => {
        void router.navigate({
          to: '/properties/$propertyId/rent/$tenancyId/$month',
          params: { propertyId, ...chosen },
          search: { year: monthYear },
          resetScroll: false,
        })
      }}
      onChanged={() => router.invalidate()}
      selected={{ tenancyId, month, details }}
    />
  )
}
