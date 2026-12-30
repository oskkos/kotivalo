// The cards of one tenancy: the details with the status and contact links,
// the occupants, the rent, the fees on top of it, the deposit and the lease.
// The Tenancy page shows them for the current tenancy and the page of another
// tenancy for that one (openspec: tenancies, "The tenancy page", "The page of
// another tenancy"). Presentational: the route supplies every link and dialog.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import type { DocumentRow } from '#/features/documents/document.repository.server'
import type { MonthException } from '#/features/recurring-amounts/periods'
import { RentIncreaseCard } from '#/features/rent-increases/RentIncreaseCard'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import { formatDate } from '#/lib/format'
import { fullName, tenantNames } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { depositStatus } from '#/features/deposits/deposit'
import { ContractNotMadeChip } from './ContractNotMadeChip'
import { DepositCard } from './DepositCard'
import { depositStatusText } from './deposit-status-text'
import { FeesCard } from './FeesCard'
import type { FeeOfTenancy } from './fees'
import { contractLabel, endingLabel, statusLabel } from './labels'
import { LeaseCard } from './LeaseCard'
import type { TenancyPeriods } from './month'
import { OccupantsCard } from './OccupantsCard'
import { RentCard } from './RentCard'
import { tenancyStatus } from './status'
import type { Tenancy } from './tenancy.repository.server'

/** A recorded deposit return, as the status needs it. */
interface DepositReturnFields {
  returnedOn: string
  rentKept: number
  damageKept: number
}

/** What the cards offer an owner; each is left out for a member. */
export interface TenancyCardActions {
  /** The actions in the details card. */
  currentActions?: (tenancy: Tenancy) => ReactNode
  /** Marking the contract made, in the details card while it isn't. */
  contractMark?: (tenancy: Tenancy) => ReactNode
  /** The rent invoice card below the fees card (openspec: rent-invoices). */
  rentInvoice?: (tenancy: Tenancy) => ReactNode
  /** The link that adds or edits the tenancy's rent increase terms. */
  increaseEdit?: (tenancy: Tenancy, stored: boolean) => ReactNode
  /** The link to change the tenancy's rent. */
  rentChange?: (tenancy: Tenancy) => ReactNode
  /** The link to add a one-off month to the tenancy's rent. */
  exceptionAdd?: (tenancy: Tenancy) => ReactNode
  /** Wraps a one-off month's row in the link that opens its form. */
  exceptionLink?: (
    tenancy: Tenancy,
    exception: MonthException,
    row: ReactNode,
  ) => ReactNode
  /** Undoing the tenancy's latest rent change. */
  onUndoRent?: (tenancy: Tenancy) => void
  /** The link to add a fee to the tenancy. */
  feeAdd?: (tenancy: Tenancy) => ReactNode
  /** The link to change a fee of the tenancy. */
  feeChange?: (tenancy: Tenancy, fee: FeeOfTenancy) => ReactNode
  /**
   * The link to the return's page of an ended tenancy, told whether a return
   * is recorded.
   */
  depositReturnLink?: (tenancy: Tenancy, recorded: boolean) => ReactNode
  /** The link to the correction form that sets the deposit. */
  depositChange?: (tenancy: Tenancy) => ReactNode
  /** Wraps a lease's row in a link to its details page (also for a member). */
  leaseLink?: (lease: DocumentRow, row: ReactNode) => ReactNode
  /** The link that adds a lease to the tenancy. */
  leaseAdd?: (tenancy: Tenancy) => ReactNode
  /** Opening the dialog that changes the occupants. */
  onChangeOccupants?: (tenancy: Tenancy) => void
  /** Undoing the latest occupants change. */
  onUndoOccupants?: (tenancy: Tenancy) => void
}

export const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** Up to two initials of a name, for the avatar. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

function Avatar(props: { name: string; size?: number }) {
  const size = props.size ?? 48
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        bgcolor: roles.tint.lavender,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size / 3,
        fontWeight: 900,
        flexShrink: 0,
      }}
    >
      {initials(props.name)}
    </Box>
  )
}

function Chip(props: { tone: 'green' | 'yellow' | 'lavender'; text: string }) {
  const bg = {
    green: roles.tint.green,
    yellow: roles.tint.yellow,
    lavender: roles.tint.lavender,
  }[props.tone]
  return (
    <Box
      component="span"
      sx={{
        bgcolor: bg,
        borderRadius: 999,
        px: 1.25,
        py: 0.5,
        fontSize: 12,
        fontWeight: 900,
      }}
    >
      {props.text}
    </Box>
  )
}

function Rows(props: { rows: [string, string][] }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {props.rows.map(([label, value], i) => (
        <Stack
          key={label}
          direction="row"
          sx={{
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1.5,
            minHeight: 44,
            borderTop: i === 0 ? 'none' : `1px solid ${roles.line.divider}`,
          }}
        >
          <Typography
            component="dt"
            variant="body2"
            sx={{ fontWeight: 800, color: 'text.secondary' }}
          >
            {label}
          </Typography>
          <Typography
            component="dd"
            sx={{ m: 0, fontSize: 14, fontWeight: 900, textAlign: 'right' }}
          >
            {value}
          </Typography>
        </Stack>
      ))}
    </Box>
  )
}

function Current(props: {
  tenancy: Tenancy
  today: string
  contractMark?: ReactNode
  actions?: ReactNode
}) {
  const { tenancy } = props
  const status = tenancyStatus(tenancy, props.today)
  const tone =
    status.kind === 'active'
      ? 'green'
      : status.kind === 'starts'
        ? 'lavender'
        : 'yellow'
  const rows: [string, string][] = [
    [m.tenancy_contract(), contractLabel[tenancy.contractType]()],
    [
      m.tenancy_contract_made(),
      tenancy.contractMade === null
        ? m.tenancy_contract_not_made_value()
        : formatDate(tenancy.contractMade),
    ],
    [m.tenancy_start(), formatDate(tenancy.validFrom)],
  ]
  if (tenancy.noticeGivenBy !== null && tenancy.validTo !== null) {
    rows.push([m.tenancy_last_day(), formatDate(tenancy.validTo)])
  } else if (tenancy.termEnd !== null) {
    rows.push([m.tenancy_term_end(), formatDate(tenancy.termEnd)])
  }
  rows.push([
    m.tenancy_due_day(),
    m.tenancy_due_day_value({ day: String(tenancy.dueDay) }),
  ])
  if (tenancy.noticeGivenBy !== null && tenancy.noticeDate !== null) {
    rows.push([
      m.tenancy_ending(),
      m.tenancy_ending_value({
        how: endingLabel[tenancy.noticeGivenBy](),
        date: formatDate(tenancy.noticeDate),
      }),
    ])
  }
  const contact = {
    minHeight: 44,
    borderRadius: `${String(radii.input)}px`,
    bgcolor: 'background.default',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 800,
    color: 'text.primary',
    textDecoration: 'none',
  } as const
  return (
    <Stack
      component="section"
      aria-labelledby="tenant-name"
      sx={{ ...card, gap: 1.25, px: 2, py: 1.75 }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
        <Avatar name={fullName(tenancy.tenants[0])} />
        <Stack sx={{ flex: 1, minWidth: 0, gap: 0.5 }}>
          <Typography
            id="tenant-name"
            component="h2"
            sx={{ fontSize: 18, fontWeight: 900 }}
          >
            {tenantNames(tenancy.tenants)}
          </Typography>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}
          >
            <Chip tone={tone} text={statusLabel(status)} />
            {tenancy.contractMade === null ? <ContractNotMadeChip /> : null}
          </Stack>
        </Stack>
      </Stack>
      {tenancy.tenants.map((tenant) =>
        tenant.phone !== null || tenant.email !== null ? (
          <Stack
            key={`${tenant.firstName}-${tenant.lastName ?? ''}-${tenant.phone ?? ''}-${tenant.email ?? ''}`}
            sx={{ gap: 0.5 }}
          >
            {tenancy.tenants.length > 1 ? (
              <Typography variant="body2" color="text.secondary">
                {fullName(tenant)}
              </Typography>
            ) : null}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(0, 1fr))',
                gap: 1,
              }}
            >
              {tenant.phone !== null ? (
                <Link
                  href={`tel:${tenant.phone.replace(/\s/g, '')}`}
                  aria-label={m.tenancy_call({
                    name: fullName(tenant),
                    phone: tenant.phone,
                  })}
                  sx={contact}
                >
                  {tenant.phone}
                </Link>
              ) : null}
              {tenant.email !== null ? (
                <Link
                  href={`mailto:${tenant.email}`}
                  aria-label={m.tenancy_email_label({
                    name: fullName(tenant),
                    email: tenant.email,
                  })}
                  sx={contact}
                >
                  {m.tenancy_email()}
                </Link>
              ) : null}
            </Box>
          </Stack>
        ) : null,
      )}
      <Rows rows={rows} />
      {props.contractMark}
      {/* From `lg` they are at the top of the page. */}
      {props.actions ? (
        <Stack sx={{ display: { lg: 'none' }, gap: 1 }}>{props.actions}</Stack>
      ) : null}
    </Stack>
  )
}

export function TenancyCards(
  props: TenancyCardActions & {
    tenancy: Tenancy & TenancyPeriods
    today: string
    /** The leases naming the tenancy, newest first. */
    leases: readonly DocumentRow[]
    /** The tenancy's rent increase terms, if stored. */
    increaseTerms: RentIncreaseTerms | null
    /** The tenancy's deposit return, if recorded. */
    depositReturn?: DepositReturnFields
    /** The user may record on the flat: an owner or a member with the right. */
    canRecord: boolean
  },
) {
  const { tenancy, today } = props
  const owner = props.canRecord
  // An ended tenancy shows its deposit status and the way to its return.
  const deposit = depositStatus(tenancy, props.depositReturn, today)
  const over = tenancy.validTo !== null && today > tenancy.validTo
  const returnStatus =
    over && (deposit.kind === 'pending' || deposit.kind === 'returned')
  return (
    // Two columns from `lg` (openspec: tenancies, "A tenancy's cards in two
    // columns on wide screens"): the cards keep the phone's order, the money
    // in a box beside the others. The last row takes the free space, so the
    // box's height doesn't stretch the cards on the left.
    <Box
      sx={{
        display: { xs: 'flex', lg: 'grid' },
        flexDirection: 'column',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
        gridTemplateRows: 'auto auto 1fr',
        alignItems: { lg: 'start' },
        gap: 1.75,
        columnGap: 2.5,
      }}
    >
      <Current
        tenancy={tenancy}
        today={today}
        contractMark={
          owner && tenancy.contractMade === null
            ? props.contractMark?.(tenancy)
            : undefined
        }
        actions={owner ? props.currentActions?.(tenancy) : undefined}
      />
      <OccupantsCard
        tenancy={tenancy}
        occupants={tenancy.occupants}
        today={today}
        onChange={
          owner && props.onChangeOccupants
            ? () => props.onChangeOccupants?.(tenancy)
            : undefined
        }
        onUndo={
          owner && props.onUndoOccupants
            ? () => props.onUndoOccupants?.(tenancy)
            : undefined
        }
      />
      <Stack sx={{ gap: 1.75, gridColumn: 2, gridRow: '1 / span 3' }}>
        <RentCard
          tenancy={tenancy}
          rents={tenancy.rent}
          rentExceptions={tenancy.rentExceptions}
          today={today}
          change={owner ? props.rentChange?.(tenancy) : undefined}
          exceptionAdd={owner ? props.exceptionAdd?.(tenancy) : undefined}
          exceptionLink={
            owner && props.exceptionLink
              ? (exception, row) =>
                  props.exceptionLink?.(tenancy, exception, row)
              : undefined
          }
          onUndo={
            owner && props.onUndoRent
              ? () => props.onUndoRent?.(tenancy)
              : undefined
          }
        />
        <RentIncreaseCard
          tenancy={tenancy}
          terms={props.increaseTerms}
          rents={tenancy.rent}
          today={today}
          action={
            owner
              ? props.increaseEdit?.(tenancy, props.increaseTerms !== null)
              : undefined
          }
        />
        <FeesCard
          tenancy={tenancy}
          fees={tenancy.fees}
          occupants={tenancy.occupants}
          rents={tenancy.rent}
          rentExceptions={tenancy.rentExceptions}
          today={today}
          add={owner ? props.feeAdd?.(tenancy) : undefined}
          change={
            owner && props.feeChange
              ? (fee) => props.feeChange?.(tenancy, fee)
              : undefined
          }
        />
        {props.rentInvoice?.(tenancy)}
        <DepositCard
          deposit={tenancy.deposit}
          action={owner ? props.depositChange?.(tenancy) : undefined}
          status={returnStatus ? depositStatusText(deposit) : undefined}
          returnAction={
            owner && returnStatus
              ? props.depositReturnLink?.(
                  tenancy,
                  props.depositReturn !== undefined,
                )
              : undefined
          }
        />
      </Stack>
      <LeaseCard
        leases={props.leases}
        link={props.leaseLink ?? ((_lease, row) => row)}
        add={owner ? props.leaseAdd?.(tenancy) : undefined}
      />
    </Box>
  )
}
