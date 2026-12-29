// The tenancy card on a flat's details page (Design canvas: Asunnon tiedot
// · vuokra vuokrasuhteella): the current tenant with the contract type,
// start and due day, and the rent with its next change when given; it opens
// the Tenancy page (openspec: properties, "The flat details page").
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import {
  monthOf,
  type MonthException,
  type Period,
} from '#/features/recurring-amounts/periods'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { fullName, tenantFirstNames } from '#/lib/tenant-names'
import { roles } from '#/theme/roles'
import type { FeeOfTenancy } from './fees'
import { contractShortLabel } from './labels'
import { tenancyMonth } from './month'
import { initials } from './TenancyCards'
import type { Tenancy } from './tenancy.repository.server'

const CardLink = createLink(Link)

export function TenancyCard(props: {
  propertyId: string
  /** The current tenancy, or null when the flat is vacant. */
  tenancy: Tenancy | null
  /** Adds the due day, as the flat details page shows it. */
  showDueDay?: boolean
  /** The tenancy's rent periods, oldest first, to show the rent. */
  rents?: readonly Period<number>[]
  /** The tenancy's one-off rent months, so the rent shown is this month's. */
  rentExceptions?: readonly MonthException[]
  /** Today, for the rent in effect. */
  today?: string
  /** The tenancy's occupants periods, to show today's occupants. */
  occupants?: readonly Period<number>[]
  /** The tenancy's fees, to show their sum this month. */
  fees?: readonly FeeOfTenancy[]
}) {
  const { tenancy, rents, today } = props
  // The rent today, or the first rent of a tenancy that starts later.
  const day =
    tenancy && today !== undefined
      ? today < tenancy.validFrom
        ? tenancy.validFrom
        : today
      : undefined
  const thisMonth =
    tenancy && day !== undefined
      ? tenancyMonth(
          tenancy,
          {
            rent: rents ?? [],
            rentExceptions: props.rentExceptions ?? [],
            occupants: props.occupants ?? [],
            fees: props.fees ?? [],
          },
          monthOf(day),
        )
      : undefined
  const rent = rents ? thisMonth?.rent : undefined
  const next =
    rents && day !== undefined
      ? rents.find((p) => p.validFrom > day)
      : undefined
  const persons = props.occupants ? thisMonth?.persons : undefined
  const feesThisMonth =
    thisMonth?.fees.reduce((sum, fee) => sum + fee.amount, 0) ?? 0
  return (
    <CardLink
      to="/properties/$propertyId/tenancy"
      params={{ propertyId: props.propertyId }}
      underline="none"
      color="inherit"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        bgcolor: 'background.paper',
        border: `2px solid ${roles.accent.main}`,
        borderRadius: `${String(radii.card)}px`,
        px: 2,
        py: 1.75,
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          bgcolor: roles.tint.lavender,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 15,
          fontWeight: 900,
          flexShrink: 0,
        }}
      >
        {tenancy ? initials(fullName(tenancy.tenants[0])) : ''}
      </Box>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{ fontWeight: 800, color: 'text.secondary' }}
        >
          {m.tenancy_title()}
        </Typography>
        <Typography sx={{ fontSize: 16, fontWeight: 900 }}>
          {tenancy
            ? tenantFirstNames(tenancy.tenants)
            : m.tenancy_card_vacant()}
        </Typography>
        {tenancy ? (
          <Typography variant="body2" color="text.secondary">
            {props.showDueDay
              ? m.tenancy_card_details_due({
                  contract: contractShortLabel[tenancy.contractType](),
                  day: String(tenancy.dueDay),
                })
              : m.tenancy_card_details({
                  contract: contractShortLabel[tenancy.contractType](),
                  date: formatDate(tenancy.validFrom),
                })}
            {persons === undefined
              ? ''
              : ` · ${m.occupants_count({ persons })}`}
          </Typography>
        ) : null}
      </Stack>
      {rent !== undefined ? (
        <Stack sx={{ alignItems: 'flex-end', flexShrink: 0 }}>
          <Typography sx={{ fontSize: 16, fontWeight: 900 }}>
            {m.amounts_per_month({ amount: formatMoney(rent) })}
          </Typography>
          {next ? (
            <Typography
              variant="body2"
              sx={{ fontSize: 11, fontWeight: 800, color: 'text.secondary' }}
            >
              {m.amounts_upcoming({
                date: formatDate(next.validFrom),
                amount: formatMoney(next.value),
              })}
            </Typography>
          ) : null}
          {feesThisMonth > 0 ? (
            <Typography
              variant="body2"
              sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
            >
              {m.tenancy_card_fees({ amount: formatMoney(feesThisMonth) })}
            </Typography>
          ) : null}
        </Stack>
      ) : null}
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 5 L16 12 L9 19" />
      </svg>
    </CardLink>
  )
}
