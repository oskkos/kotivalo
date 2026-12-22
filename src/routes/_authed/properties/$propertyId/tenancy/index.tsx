import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import {
  createFileRoute,
  createLink,
  notFound,
  useHydrated,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { NotFoundView } from '#/components/NotFoundView'
import { RentInvoiceSection } from '#/features/rent-invoices/RentInvoiceSection'
import { getRentInvoiceCard } from '#/features/rent-invoices/functions'
import { getTenancies } from '#/features/tenancies/functions'
import { useTenancyActions } from '#/features/tenancies/tenancy-actions'
import { CancelEndingDialog } from '#/features/tenancies/CancelEndingDialog'
import { ChargesNextCard } from '#/features/tenancies/ChargesNextCard'
import { tenancyStatus } from '#/features/tenancies/status'
import type { Tenancy } from '#/features/tenancies/tenancy.repository.server'
import { TenancyPage } from '#/features/tenancies/TenancyPage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/',
)({
  loader: async ({ params }) => {
    const [view, invoice] = await Promise.all([
      getTenancies({ data: { propertyId: params.propertyId } }),
      getRentInvoiceCard({ data: { propertyId: params.propertyId } }),
    ])
    if (!view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { ...view, rentInvoice: invoice.ok ? invoice.card : null }
  },
  head: () => ({ meta: [{ title: m.tenancy_page_title() }] }),
  component: TenancyRoute,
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

/**
 * Whether the user arrived by saving a new tenant (history state, not the
 * URL): taken once when the page mounts and cleared from the history entry, so
 * that a reload or a return doesn't show the pointer again.
 */
function useChargesNext(): boolean {
  const navigate = useNavigate()
  const fromHistory = useLocation({
    select: (location) =>
      (location.state as { tenantAdded?: unknown }).tenantAdded === true,
  })
  const hydrated = useHydrated()
  const [shown] = useState(fromHistory && hydrated)
  useEffect(() => {
    if (!fromHistory) {
      return
    }
    void navigate({
      to: '.',
      replace: true,
      state: (previous) => ({ ...previous, tenantAdded: undefined }),
    })
  }, [fromHistory, navigate])
  return shown
}

function TenancyRoute() {
  const view = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const [cancelling, setCancelling] = useState<Tenancy>()
  const { actions, dialogs } = useTenancyActions(propertyId, view.tenancies)
  const chargesNext = useChargesNext()
  return (
    <>
      <TenancyPage
        {...actions}
        view={view}
        top={
          chargesNext && view.neverHadCharges && view.canRecord ? (
            <ChargesNextCard propertyId={propertyId} />
          ) : null
        }
        address={view.property.streetAddress}
        onBack={() => {
          void router.navigate({
            to: '/properties/$propertyId',
            params: { propertyId },
          })
        }}
        addAction={
          <ButtonLink
            to="/properties/$propertyId/tenancy/new"
            params={{ propertyId }}
            sx={{ minHeight: 48, px: 2.5 }}
          >
            {m.tenancy_add()}
          </ButtonLink>
        }
        otherRow={(tenancy, row) => (
          <TextLink
            to="/properties/$propertyId/tenancy/$tenancyId"
            params={{ propertyId, tenancyId: tenancy.id }}
            underline="none"
            color="inherit"
            sx={{ display: 'block' }}
          >
            {row}
          </TextLink>
        )}
        earlierAction={
          <TextLink
            to="/properties/$propertyId/tenancy/new"
            params={{ propertyId }}
            sx={{
              alignSelf: 'center',
              minHeight: 44,
              display: 'inline-flex',
              alignItems: 'center',
              fontWeight: 800,
            }}
          >
            {m.tenancy_add_earlier()}
          </TextLink>
        }
        rentInvoice={(tenancy) =>
          view.rentInvoice?.tenancyId === tenancy.id ? (
            <RentInvoiceSection
              propertyId={propertyId}
              card={view.rentInvoice}
              onChanged={() => router.invalidate()}
            />
          ) : null
        }
        returnAction={(tenancy) => (
          <ButtonLink
            to="/properties/$propertyId/tenancy/$tenancyId/deposit"
            params={{ propertyId, tenancyId: tenancy.id }}
            variant="outlined"
            sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2 }}
          >
            {m.deposit_pending_action()}
          </ButtonLink>
        )}
        currentActions={(tenancy) => {
          const status = tenancyStatus(tenancy, view.today)
          return (
            <Stack sx={{ gap: 1 }}>
              <ButtonLink
                to="/properties/$propertyId/tenancy/$tenancyId/edit"
                params={{ propertyId, tenancyId: tenancy.id }}
                variant="outlined"
                aria-label={m.tenancy_edit_label()}
                sx={{ minHeight: 48 }}
              >
                {m.tenancy_edit()}
              </ButtonLink>
              {/* A tenancy that hasn't started has no notice date that is
                  both on or after its start and not in the future. */}
              {tenancy.noticeGivenBy === null &&
              status.kind !== 'ended' &&
              status.kind !== 'starts' ? (
                <ButtonLink
                  to="/properties/$propertyId/tenancy/$tenancyId/end"
                  params={{ propertyId, tenancyId: tenancy.id }}
                  variant="outlined"
                  sx={{ minHeight: 48 }}
                >
                  {m.tenancy_end_title()}
                </ButtonLink>
              ) : null}
              {/* Correcting a recorded ending (openspec: tenancies,
                  "Correcting an ending"). */}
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
              {/* A tenancy with a last day (a fixed term, or an ending
                  recorded) can be followed by the next one. */}
              {tenancy.validTo !== null ? (
                <ButtonLink
                  to="/properties/$propertyId/tenancy/new"
                  params={{ propertyId }}
                  sx={{ minHeight: 48 }}
                >
                  {m.tenancy_add_next()}
                </ButtonLink>
              ) : null}
              {status.kind === 'notice_given' ? (
                <>
                  <Button
                    variant="text"
                    color="inherit"
                    onClick={() => {
                      setCancelling(tenancy)
                    }}
                    sx={{ textDecoration: 'underline' }}
                  >
                    {m.tenancy_cancel()}
                  </Button>
                </>
              ) : null}
            </Stack>
          )
        }}
      />
      {dialogs}
      {cancelling ? (
        <CancelEndingDialog
          propertyId={propertyId}
          tenancy={cancelling}
          open
          onClose={() => {
            setCancelling(undefined)
          }}
          onDone={async () => {
            setCancelling(undefined)
            await router.invalidate()
          }}
        />
      ) : null}
    </>
  )
}
