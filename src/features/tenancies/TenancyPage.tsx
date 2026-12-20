// A flat's Tenancy page (Design canvas: Vuokrasuhde, · irtisanottu,
// · vapaa, · vuokra ja muutokset): the current tenant with the status,
// contact links and contract details, its rent card, the flat's other
// tenancies with their latest rent, or the vacant prompt (openspec:
// tenancies, "The tenancy page"). Owners get the actions from the route.
import { recordingNote } from '#/features/plus/recording-note'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import type { DocumentRow } from '#/features/documents/document.repository.server'
import type { Period } from '#/features/recurring-amounts/periods'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { contractLabel, datesLabel, statusLabel } from './labels'
import { depositStatus, pendingReturns } from '#/features/deposits/deposit'
import { PendingReturnCard } from '#/features/deposits/PendingReturnCard'
import type { TenancyPeriods } from './month'
import { card, TenancyCards, type TenancyCardActions } from './TenancyCards'
import { currentTenancy, flatStatus, tenancyStatus } from './status'
import type { Tenancy } from './tenancy.repository.server'
import { Page } from '#/components/Page'

export interface TenancyPageView {
  role: 'owner' | 'member'
  /** A member with recording rights (openspec: sharing). */
  recording: boolean
  /**
   * The user may record on the flat: an owner within their plan, or a member
   * with recording rights within the owners' plan (plus).
   */
  canRecord: boolean
  today: string
  /** Newest first, each with its periods. */
  tenancies: readonly (Tenancy & TenancyPeriods)[]
  /** The leases naming the current tenancy, newest first. */
  leases?: readonly DocumentRow[]
  /** Each tenancy's deposit return, if recorded. */
  depositReturns?: Partial<
    Record<string, { returnedOn: string; rentKept: number; damageKept: number }>
  >
}

interface Props extends TenancyCardActions {
  view: TenancyPageView
  address: string
  onBack: () => void
  /** Owners only: the Add tenant action (a link from the route). */
  addAction?: ReactNode
  /** Owners only: wraps another tenancy's row, e.g. in a link to its page. */
  otherRow?: (tenancy: Tenancy, row: ReactNode) => ReactNode
  /** Owners only: adding an earlier tenancy while the flat has a current one. */
  earlierAction?: ReactNode
  /** Owners only: the link that opens a tenancy's deposit return. */
  returnAction?: (tenancy: Tenancy) => ReactNode
}

function BackIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 5 L8 12 L15 19" />
    </svg>
  )
}

function Vacant(props: { since: string | null; action?: ReactNode }) {
  return (
    <Stack
      component="section"
      aria-labelledby="vacant-title"
      sx={{
        ...card,
        border: `1.5px dashed ${roles.line.dashed}`,
        alignItems: 'center',
        textAlign: 'center',
        gap: 1.25,
        px: 2.25,
        py: 2.75,
      }}
    >
      <Typography
        id="vacant-title"
        component="h2"
        sx={{ fontSize: 18, fontWeight: 900 }}
      >
        {m.tenancy_vacant_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {props.since === null
          ? m.tenancy_vacant_none()
          : m.tenancy_vacant_since({ date: formatDate(props.since) })}{' '}
        {m.tenancy_vacant_prompt()}
      </Typography>
      {props.action}
    </Stack>
  )
}

/** A tenancy's latest rent, in cents. */
const latestRent = (rents: readonly Period<number>[] | undefined) =>
  rents?.at(-1)?.value

export function TenancyPage(props: Props) {
  const { view } = props
  // An owner of a read-only flat sees the tenancy but changes nothing.
  const owner = view.canRecord
  const current = currentTenancy(view.tenancies, view.today)
  const status = flatStatus(view.tenancies, view.today)
  const others = view.tenancies.filter((t) => t !== current)
  const returns = view.depositReturns ?? {}
  const pending = pendingReturns(
    view.tenancies,
    new Set(Object.keys(returns)),
    view.today,
  )
  const statusLine = (tenancy: Tenancy) => {
    const state = depositStatus(tenancy, returns[tenancy.id], view.today)
    switch (state.kind) {
      case 'none':
        return m.deposit_status_none()
      case 'held':
        return m.deposit_status_held({ amount: formatMoney(state.amount) })
      case 'pending':
        return m.deposit_status_pending()
      case 'returned':
        return state.kept > 0
          ? m.deposit_status_returned_kept({
              date: formatDate(state.on),
              amount: formatMoney(state.returned),
              kept: formatMoney(state.kept),
            })
          : m.deposit_status_returned({
              date: formatDate(state.on),
              amount: formatMoney(state.returned),
            })
    }
  }
  return (
    <Page width="page">
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton aria-label={m.tenancy_back()} onClick={props.onBack}>
          <BackIcon />
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {m.tenancy_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {props.address}
          </Typography>
        </Stack>
      </Box>
      <Stack component="main" sx={{ gap: 1.75, px: 2.5, pt: 1.25, pb: 3 }}>
        {pending.map((tenancy) => (
          <PendingReturnCard
            key={tenancy.id}
            tenantName={tenancy.tenantName}
            deposit={tenancy.deposit ?? 0}
            lastRentDay={tenancy.validTo ?? view.today}
            action={owner ? props.returnAction?.(tenancy) : undefined}
          />
        ))}
        {current ? (
          <TenancyCards
            {...props}
            tenancy={current}
            today={view.today}
            leases={view.leases ?? []}
            canRecord={owner}
          />
        ) : (
          <Vacant
            since={status.kind === 'vacant' ? status.since : null}
            action={owner ? props.addAction : undefined}
          />
        )}
        {others.length > 0 ? (
          <Stack
            component="section"
            aria-labelledby="others"
            sx={{ gap: 0.75 }}
          >
            <Typography
              id="others"
              component="h2"
              sx={{ fontSize: 15, fontWeight: 900 }}
            >
              {m.tenancy_others()}
            </Typography>
            <Box
              component="ul"
              sx={{ ...card, m: 0, px: 2, py: 0, listStyle: 'none' }}
            >
              {others.map((tenancy, i) => {
                const row = (
                  <Stack
                    direction="row"
                    sx={{ alignItems: 'center', gap: 1.5, minHeight: 56 }}
                  >
                    <Stack sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 14, fontWeight: 900 }}>
                        {tenancy.tenantName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {m.tenancy_other_line({
                          dates: datesLabel(tenancy.validFrom, tenancy.validTo),
                          contract: contractLabel[tenancy.contractType](),
                        })}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {statusLine(tenancy)}
                      </Typography>
                    </Stack>
                    <Stack sx={{ alignItems: 'flex-end' }}>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 800, color: 'text.secondary' }}
                      >
                        {statusLabel(tenancyStatus(tenancy, view.today))}
                      </Typography>
                      {latestRent(tenancy.rent) === undefined ? null : (
                        <Typography sx={{ fontSize: 13, fontWeight: 900 }}>
                          {m.amounts_per_month({
                            amount: formatMoney(latestRent(tenancy.rent) ?? 0),
                          })}
                        </Typography>
                      )}
                    </Stack>
                  </Stack>
                )
                return (
                  <Box
                    key={tenancy.id}
                    component="li"
                    sx={{
                      borderTop:
                        i === 0 ? 'none' : `1px solid ${roles.line.divider}`,
                    }}
                  >
                    {owner && props.otherRow
                      ? props.otherRow(tenancy, row)
                      : row}
                  </Box>
                )
              })}
            </Box>
          </Stack>
        ) : null}
        {owner && current ? props.earlierAction : null}
        {recordingNote(view) ? (
          <Typography variant="body2" color="text.secondary">
            {recordingNote(view)}
          </Typography>
        ) : null}
      </Stack>
    </Page>
  )
}
