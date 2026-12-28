// The owners' links of the usage charges, on both pages that show them
// (openspec: usage-charges, "The usage charges and their months on one page on
// wide screens"). The forms return to the year shown.
import Button from '@mui/material/Button'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { chargeName } from '#/lib/charge-labels'
import { m } from '#/paraglide/messages.js'
import type { UsageChargePeriods } from './months'

const ButtonLink = createLink(Button)

const plus = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5 V19 M5 12 H19" />
  </svg>
)

export interface UsageChargeLinks {
  /** Changes a usage charge. */
  change: (charge: UsageChargePeriods) => ReactNode
  /** Adds a one-off month. */
  addOneOff: ReactNode
  /** Wraps a listed one-off month in the link to its form. */
  editOneOff: (
    row: { chargeId: string; month: string },
    content: ReactNode,
  ) => ReactNode
}

/** The link that adds a usage charge: a bar's, or the page's top from 1200 px. */
export function AddUsageChargeLink(props: {
  propertyId: string
  year: number | undefined
  top?: boolean
}) {
  return (
    <ButtonLink
      to="/properties/$propertyId/usage-charges/new"
      params={{ propertyId: props.propertyId }}
      search={{ year: props.year }}
      fullWidth={!props.top}
      startIcon={plus}
      sx={
        props.top
          ? { minHeight: 44, borderRadius: 999, px: 2.5 }
          : { minHeight: 56, borderRadius: 999, fontSize: 17 }
      }
    >
      {m.usage_charges_add()}
    </ButtonLink>
  )
}

export const usageChargeLinks = (
  propertyId: string,
  year: number | undefined,
): UsageChargeLinks => ({
  addOneOff: (
    <ButtonLink
      to="/properties/$propertyId/usage-charges/one-off"
      params={{ propertyId }}
      search={{ year }}
      variant="text"
      startIcon={plus}
      sx={{ alignSelf: 'flex-start', minHeight: 44, px: 0.5 }}
    >
      {m.month_exception_add()}
    </ButtonLink>
  ),
  editOneOff: ({ chargeId, month }, content) => (
    <ButtonLink
      to="/properties/$propertyId/usage-charges/one-off"
      params={{ propertyId }}
      search={{ charge: chargeId, month, year }}
      variant="text"
      color="inherit"
      fullWidth
      sx={{
        justifyContent: 'flex-start',
        fontWeight: 'inherit',
        minHeight: 52,
        py: 1,
      }}
    >
      {content}
    </ButtonLink>
  ),
  change: (charge) => (
    <ButtonLink
      to="/properties/$propertyId/usage-charges/$usageChargeId"
      params={{ propertyId, usageChargeId: charge.id }}
      search={{ year }}
      variant="outlined"
      aria-label={m.usage_charge_change_label({ name: chargeName(charge) })}
      sx={{ minHeight: 44, px: 2, flexShrink: 0 }}
    >
      {m.amounts_change()}
    </ButtonLink>
  ),
})
