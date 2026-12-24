// The entry form's receipt card (openspec: receipt-reading, design decision
// 8): the shared file field, the line that says what reading the receipt
// does or that Kotivalo Plus does it, and one status line for the reading.
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ComponentProps } from 'react'
import { FileField } from '#/components/form/FileField'
import { PlusMark } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'
import type { ReadingStatus } from './useReceiptReading'

const RouterLink = createLink(Link)

/**
 * What the card says about reading: `reads` where it is done for the flat,
 * `plus` where Kotivalo Plus would do it, `off` for an income, an edited
 * entry or when AI is off.
 */
export type ReadingMode = 'off' | 'plus' | 'reads'

type Props = Omit<ComponentProps<typeof FileField>, 'description'> & {
  mode: ReadingMode
  status: ReadingStatus
  /** The flat the receipt is for, for the housing charge invoice's link. */
  propertyId: string
}

function About() {
  return (
    <Typography variant="body2" color="text.secondary">
      {m.receipt_reading_about()}{' '}
      <Link
        href="/privacy"
        target="_blank"
        rel="noopener"
        sx={{ fontWeight: 800 }}
      >
        {m.legal_privacy_link()}
      </Link>
    </Typography>
  )
}

function PlusLine() {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <PlusMark size={20} />
      <Typography variant="body2" color="text.secondary">
        {m.receipt_reading_plus()}
      </Typography>
    </Stack>
  )
}

/** The status line's text, or nothing. */
function statusText(status: ReadingStatus): string | undefined {
  switch (status.name) {
    case 'idle':
      return undefined
    case 'reading':
      return m.receipt_reading_reading()
    case 'done':
      return m.receipt_reading_done()
    case 'failed':
      return m.receipt_reading_unavailable()
    case 'limit':
      return status.returns.day === 'today'
        ? m.receipt_reading_limit_today({ time: status.returns.time })
        : m.receipt_reading_limit_tomorrow({ time: status.returns.time })
    case 'too_large':
      return m.receipt_reading_too_large()
    case 'nothing':
      return m.receipt_reading_nothing()
    case 'other':
      return m.receipt_reading_other()
    case 'housing_charge':
      return m.receipt_reading_housing_charge()
  }
}

function Status(props: { status: ReadingStatus; propertyId: string }) {
  const text = statusText(props.status)
  return (
    // Always there while reading is offered, so a screen reader hears the
    // text that appears in it.
    <Stack role="status" sx={{ gap: 0.5 }}>
      {text === undefined ? null : (
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {text}
        </Typography>
      )}
      {props.status.name === 'housing_charge' ? (
        <RouterLink
          to="/properties/$propertyId/documents/new"
          params={{ propertyId: props.propertyId }}
          search={{ kind: 'charge_notice' }}
          sx={{ fontWeight: 800, alignSelf: 'flex-start' }}
        >
          {m.receipt_reading_housing_charge_link()}
        </RouterLink>
      ) : null}
    </Stack>
  )
}

export function ReceiptCard({ mode, status, propertyId, ...file }: Props) {
  return (
    <Stack sx={{ gap: 0.75 }}>
      <FileField
        {...file}
        description={
          mode === 'reads' ? <About /> : mode === 'plus' ? <PlusLine /> : null
        }
      />
      {mode === 'reads' ? (
        <Status status={status} propertyId={propertyId} />
      ) : null}
    </Stack>
  )
}
