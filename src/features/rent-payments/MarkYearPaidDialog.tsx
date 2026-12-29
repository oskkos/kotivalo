// Marking a year's rent as paid (openspec: rent-payments, "Marking a year's
// rent as paid"): the months the server would mark, each with a checkbox and
// the amount to record, and the total of the ticked ones. The rows come from
// the page's view, so after `rent_payments_changed` they follow the new data
// and what was left out stays left out.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import type { TenancyWithPeriods } from '#/features/properties/property-data.server'
import { clientLog } from '#/lib/client-log'
import { formatMoney, formatMonthName } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import { tenantLabels } from '#/lib/tenant-names'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { TOUCH_TARGET } from '#/theme/theme'
import { markYearPaid } from './functions'
import type { RentMonth } from './status'

type Row = RentMonth<TenancyWithPeriods>

const keyOf = (row: Row) => `${row.tenancy.id}|${row.month}`

export interface MarkYearPaidDialogProps {
  propertyId: string
  year: number
  /** The months to mark, oldest first, at most `MAX_MONTHS_TO_MARK`. */
  rows: readonly Row[]
  onClose: () => void
  /** The months were recorded. */
  onDone: () => Promise<void>
  /** The flat's data changed under the list: read it again. */
  onChanged: () => Promise<void>
}

export function MarkYearPaidDialog(props: MarkYearPaidDialogProps) {
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(() => new Set())
  const [alert, setAlert] = useState<AlertReason>()
  const [submitting, setSubmitting] = useState(false)
  const ticked = props.rows.filter((row) => !leftOut.has(keyOf(row)))
  const total = ticked.reduce((sum, row) => sum + (row.missing ?? 0), 0)
  const tenancies = [
    ...new Map(props.rows.map((r) => [r.tenancy.id, r.tenancy])),
  ]
  const grouped = tenancies.length > 1
  const labels = tenantLabels(tenancies.map(([, tenancy]) => tenancy))

  const save = async () => {
    setAlert(undefined)
    setSubmitting(true)
    try {
      const result = await markYearPaid({
        data: {
          propertyId: props.propertyId,
          year: props.year,
          months: ticked.map((row) => ({
            tenancyId: row.tenancy.id,
            month: row.month,
            amount: row.missing ?? 0,
          })),
        },
      })
      if (result.ok) {
        await props.onDone()
      } else {
        setAlert(result.reason)
        if (result.reason === 'rent_payments_changed') {
          await props.onChanged()
        }
      }
    } catch (error) {
      clientLog.error('rent_payment.year_record_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setSubmitting(false)
    }
  }

  /** The list is named by its tenant's heading when there are several. */
  const monthRows = (rows: readonly Row[], headingId?: string) => (
    <Box
      component="ul"
      aria-label={
        headingId === undefined ? m.rent_payments_mark_months() : undefined
      }
      aria-labelledby={headingId}
      sx={{ m: 0, p: 0, listStyle: 'none' }}
    >
      {rows.map((row) => (
        <Box key={keyOf(row)} component="li">
          <FormControlLabel
            sx={{ width: '100%', m: 0, minHeight: TOUCH_TARGET }}
            slotProps={{ typography: { sx: { flex: 1 } } }}
            control={
              <Checkbox
                checked={!leftOut.has(keyOf(row))}
                onChange={(e) => {
                  const { checked } = e.target
                  setLeftOut((current) => {
                    const next = new Set(current)
                    if (checked) {
                      next.delete(keyOf(row))
                    } else {
                      next.add(keyOf(row))
                    }
                    return next
                  })
                }}
              />
            }
            label={
              <Stack
                direction="row"
                sx={{ justifyContent: 'space-between', gap: 1 }}
              >
                <Stack>
                  <Typography sx={{ fontWeight: 800 }}>
                    {formatMonthName(row.month)}
                  </Typography>
                  {row.status.kind === 'partly_paid' ? (
                    <Typography variant="body2" color="text.secondary">
                      {m.rent_payments_mark_missing_part()}
                    </Typography>
                  ) : null}
                </Stack>
                <Typography sx={{ fontWeight: 900 }}>
                  {formatMoney(row.missing ?? 0)}
                </Typography>
              </Stack>
            }
          />
        </Box>
      ))}
    </Box>
  )

  return (
    <Dialog
      open
      onClose={props.onClose}
      aria-labelledby="mark-year-title"
      fullWidth
    >
      <DialogTitle
        id="mark-year-title"
        sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3, pb: 0.5 }}
      >
        {m.rent_payments_mark_year({ year: String(props.year) })}
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5, pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {m.rent_payments_mark_intro()} {m.rent_payments_mark_date()}{' '}
            {m.rent_payments_mark_other_year()}
          </Typography>
          {props.rows.some((row) => row.parts.length > 1) ? (
            <Typography variant="body2" color="text.secondary">
              {m.rent_payment_fees_hint()}
            </Typography>
          ) : null}
          {grouped
            ? tenancies.map(([id]) => (
                <Stack key={id} component="section" sx={{ gap: 0.25 }}>
                  <Typography
                    id={`mark-year-${id}`}
                    component="h3"
                    sx={{ fontSize: 15, fontWeight: 900 }}
                  >
                    {labels[id]}
                  </Typography>
                  {monthRows(
                    props.rows.filter((r) => r.tenancy.id === id),
                    `mark-year-${id}`,
                  )}
                </Stack>
              ))
            : monthRows(props.rows)}
          <Typography
            sx={{
              fontWeight: 900,
              borderTop: `1px solid ${roles.line.divider}`,
              pt: 1.25,
            }}
          >
            {m.rent_payments_mark_total({ amount: formatMoney(total) })}
          </Typography>
          {alert === undefined ? null : <ReasonAlert reason={alert} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={props.onClose}>
          {m.rent_payment_cancel()}
        </Button>
        <Button
          disabled={submitting || ticked.length === 0}
          onClick={() => {
            void save()
          }}
        >
          {m.rent_payments_mark_save()}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
