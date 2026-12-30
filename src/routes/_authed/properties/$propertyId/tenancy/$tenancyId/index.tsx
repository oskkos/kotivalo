// The page of a tenancy other than the current one (openspec: tenancies, "The
// page of another tenancy"); the current tenancy's address leads to the Tenancy
// page.
import Button from '@mui/material/Button'
import {
  createFileRoute,
  createLink,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getTenancyPage } from '#/features/tenancies/functions'
import { OtherTenancyPage } from '#/features/tenancies/OtherTenancyPage'
import { useTenancyActions } from '#/features/tenancies/tenancy-actions'
import { m } from '#/paraglide/messages.js'

const ButtonLink = createLink(Button)

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/',
)({
  loader: async ({ params }) => {
    const result = await getTenancyPage({
      data: { propertyId: params.propertyId, tenancyId: params.tenancyId },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (result.isCurrent) {
      throw redirect({
        to: '/properties/$propertyId/tenancy',
        params: { propertyId: params.propertyId },
      })
    }
    return result
  },
  head: () => ({ meta: [{ title: m.tenancy_page_title() }] }),
  component: OtherTenancyRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenancy_not_found_title()}
      text={m.reason_tenancy_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function OtherTenancyRoute() {
  const view = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const { tenancy } = view
  // The tenancy with its periods, under the names of the cards.
  const withPeriods = {
    ...tenancy,
    rent: view.rents,
    rentExceptions: view.rentExceptions,
    occupants: view.occupants,
    fees: view.fees,
  }
  const { actions, dialogs, notice } = useTenancyActions(
    propertyId,
    [withPeriods],
    view.today,
  )
  return (
    <>
      <OtherTenancyPage
        {...actions}
        top={notice}
        role={view.role}
        recording={view.recording}
        canRecord={view.canRecord}
        today={view.today}
        address={view.property.streetAddress}
        tenancy={withPeriods}
        leases={view.leases}
        increaseTerms={view.increaseTerms}
        depositReturn={view.depositReturn}
        onBack={() => {
          void router.navigate({
            to: '/properties/$propertyId/tenancy',
            params: { propertyId },
          })
        }}
        currentActions={() => (
          <>
            <ButtonLink
              to="/properties/$propertyId/tenancy/$tenancyId/edit"
              params={{ propertyId, tenancyId: tenancy.id }}
              variant="outlined"
              aria-label={m.tenancy_edit_label()}
              sx={{ minHeight: 48 }}
            >
              {m.tenancy_edit()}
            </ButtonLink>
            {tenancy.noticeGivenBy !== null ? (
              <ButtonLink
                to="/properties/$propertyId/tenancy/$tenancyId/ending"
                params={{ propertyId, tenancyId: tenancy.id }}
                variant="outlined"
                sx={{ minHeight: 48 }}
              >
                {m.tenancy_ending_edit()}
              </ButtonLink>
            ) : null}
          </>
        )}
      />
      {dialogs}
    </>
  )
}
