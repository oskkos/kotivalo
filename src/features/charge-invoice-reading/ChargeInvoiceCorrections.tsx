/* eslint-disable @eslint-react/no-array-index-key -- a reading's periods and lines have no ids and never reorder: the form's values are by position. */
// The correction page (Design canvas: "Lisää dokumentti" form; openspec:
// charge-invoice-reading, "Correcting a charge invoice's reading"): each
// period's start month, each line's amount and what charge it is. Saving
// stores the corrections with the reading; the flat's charges stay as they are
// until the changes are accepted on the document.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MuiTextField from '@mui/material/TextField'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { MonthField } from '#/components/form/MonthField'
import { TextField } from '#/components/form/TextField'
import { Page } from '#/components/Page'
import { clientLog } from '#/lib/client-log'
import { formatDate, formatMoney } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import {
  correctionDefaults,
  correctionInput,
  optionsFor,
  typedSum,
  UNCHOSEN,
} from './correction'
import { lineLabel } from './describe'
import { saveChargeInvoiceCorrections } from './functions'
import type { ChargeLabels } from './labels'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import type { StoredReading } from './stored-reading'
import type { ResolvedLine } from './suggest'

interface Props {
  propertyId: string
  documentId: string
  documentName: string
  streetAddress: string
  /** The Finnish date of today, for the months offered. */
  today: string
  reading: StoredReading
  /** The version of the reading, sent back with the corrections. */
  version: string
  resolutions: readonly ResolvedLine[]
  labels: ChargeLabels
  onClose: () => void
  /** After saving: reload and show the document. */
  onSaved: () => Promise<void>
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
  px: 2,
  py: 1.75,
} as const

const CLOSE = 'M6 6 L18 18 M18 6 L6 18'

/** The period's dates as a heading: `1.7.2026–30.6.2027`. */
function datesOf(start: string | null, end: string | null): string | undefined {
  if (start === null) {
    return undefined
  }
  return end === null
    ? formatDate(start)
    : `${formatDate(start)}–${formatDate(end)}`
}

export function ChargeInvoiceCorrections(props: Props) {
  const { reading, labels } = props
  const initial = correctionDefaults(reading, props.resolutions, labels)
  const [alert, setAlert] = useState<AlertReason>()
  const [startReason, setStartReason] = useState<FieldReason>()
  const currentYear = Number(props.today.slice(0, 4))

  const form = useForm({
    defaultValues: initial,
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setStartReason(undefined)
      try {
        const result = await saveChargeInvoiceCorrections({
          data: correctionInput(
            {
              propertyId: props.propertyId,
              documentId: props.documentId,
              version: props.version,
            },
            reading,
            value,
            initial,
          ),
        })
        if (result.ok) {
          await props.onSaved()
          return
        }
        if (result.reason === 'charge_invoice_start_required') {
          setStartReason(result.reason)
        } else {
          setAlert(result.reason)
        }
      } catch (error) {
        clientLog.error('charge_invoice.correction_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })
  const submitting = useSelector(form.store, (s) => s.isSubmitting)
  const values = useSelector(form.store, (s) => s.values)

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="charge-invoice-fix-title"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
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
        <IconButton
          aria-label={m.charge_invoice_fix_close()}
          onClick={props.onClose}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d={CLOSE} />
          </svg>
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            id="charge-invoice-fix-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18 }}
          >
            {m.charge_invoice_fix_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {[props.documentName, props.streetAddress].join(' · ')}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.75, px: 2.5, pt: 1, pb: 2.5 }}
      >
        <Typography variant="body2" color="text.secondary">
          {m.charge_invoice_fix_intro()}
        </Typography>
        {reading.periods.map((period, at) => {
          const dates = datesOf(period.start, period.end)
          const sum = typedSum(values.periods[at].lines)
          return (
            <Box
              key={at}
              component="section"
              aria-label={
                dates === undefined
                  ? m.charge_invoice_fix_period_no_start()
                  : m.charge_invoice_fix_period({ dates })
              }
              sx={{
                ...card,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <Stack sx={{ gap: 0.25 }}>
                <Typography variant="h3" component="h2" sx={{ fontSize: 16 }}>
                  {dates === undefined
                    ? m.charge_invoice_fix_period_no_start()
                    : m.charge_invoice_fix_period({ dates })}
                </Typography>
                {sum === undefined ? null : (
                  <Typography variant="body2" color="text.secondary">
                    {period.total === null
                      ? m.charge_invoice_fix_sums_no_total({
                          sum: formatMoney(sum),
                        })
                      : m.charge_invoice_fix_sums({
                          total: formatMoney(period.total),
                          sum: formatMoney(sum),
                        })}
                  </Typography>
                )}
              </Stack>
              <form.Field
                name={`periods[${String(at)}].start` as 'periods[0].start'}
              >
                {(field) => (
                  <MonthField
                    field={field}
                    label={m.charge_invoice_fix_start()}
                    firstYear={currentYear - 2}
                    currentYear={currentYear}
                    reason={period.start === null ? startReason : undefined}
                  />
                )}
              </form.Field>
              {period.lines.map((line, index) => {
                const options = optionsFor(line.type, labels)
                const name = lineLabel(line)
                const path = `periods[${String(at)}].lines[${String(index)}]`
                return (
                  <Stack
                    key={index}
                    sx={{
                      gap: 1,
                      pt: 1.5,
                      borderTop: `1px solid ${roles.line.divider}`,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 800 }}>
                      {name}
                    </Typography>
                    <form.Field
                      name={`${path}.amount` as 'periods[0].lines[0].amount'}
                      validators={{
                        onBlur: ({ value }) =>
                          // Empty is right only for an amount never read.
                          (value.trim() === '' && line.amount === null) ||
                          typedAmount.safeParse(value).success
                            ? undefined
                            : ('amount_invalid' satisfies FieldReason),
                      }}
                    >
                      {(field) => (
                        <TextField
                          field={field}
                          label={m.charge_invoice_fix_amount({
                            name: name,
                          })}
                          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                        />
                      )}
                    </form.Field>
                    {options === undefined ? (
                      <Typography variant="body2" color="text.secondary">
                        {m.charge_invoice_fix_no_choice({ name: name })}
                      </Typography>
                    ) : (
                      <form.Field
                        name={`${path}.target` as 'periods[0].lines[0].target'}
                      >
                        {(field) => (
                          <MuiTextField
                            select
                            label={m.charge_invoice_fix_target({
                              name: name,
                            })}
                            value={field.state.value}
                            disabled={submitting}
                            onChange={(e) => {
                              field.handleChange(e.target.value)
                            }}
                            slotProps={{ select: { native: true } }}
                          >
                            {field.state.value === UNCHOSEN ? (
                              <option value={UNCHOSEN} disabled>
                                {m.charge_invoice_fix_option_choose()}
                              </option>
                            ) : null}
                            {options.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </MuiTextField>
                        )}
                      </form.Field>
                    )}
                  </Stack>
                )
              })}
            </Box>
          )
        })}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
      </Stack>
      <Stack
        component="footer"
        direction="row"
        sx={{
          position: 'sticky',
          bottom: 0,
          // Above the text fields' labels, which MUI lifts to 1.
          zIndex: 2,
          gap: 1.25,
          px: 2.5,
          pt: 1.5,
          pb: 3.5,
          bgcolor: 'background.default',
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button
          variant="outlined"
          onClick={props.onClose}
          disabled={submitting}
          sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {m.charge_invoice_fix_cancel()}
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={submitting}
          sx={{ flex: 1, minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {submitting
            ? m.charge_invoice_fix_saving()
            : m.charge_invoice_fix_save()}
        </Button>
      </Stack>
    </Page>
  )
}
