// Setting or removing a one-off charge for a month (openspec:
// recurring-amounts, "A one-off charge for a month", "Removing a one-off
// charge"): the charge, the month, its amount and an optional note, with the
// periods' amount in that month and the difference. Setting a month that
// already has one replaces it, so the form fills it in and offers to remove it.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { Page } from '#/components/Page'
import { ChoiceField } from '#/components/form/ChoiceField'
import { MonthField } from '#/components/form/MonthField'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { parseDecimal } from '#/lib/decimal'
import { formatAmountInput, formatMoney, formatMoneyChange } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { removeChargeException, setChargeException } from './functions'
import { chargeLabel, kindLabel, monthText } from './labels'
import { valueInMonth } from './periods'
import type { RecurringAmountsView } from './recurring-amounts.server'
import {
  MAINTENANCE_KEY,
  MAX_EXCEPTION_NOTE,
  monthExceptionNote,
  typedAmount,
} from './schemas'
import { UndoDialog } from './UndoDialog'

interface Props {
  propertyId: string
  view: RecurringAmountsView
  address: string
  /** The charge (`maintenance` or a financing charge's id) and month `YYYY-MM` to open on. */
  initial: { charge?: string | undefined; month?: string | undefined }
  /** After saving or removing: reload and go back to the page. */
  onDone: () => Promise<void>
  onClose: () => void
}

const AMOUNT_REASONS = [
  'amount_invalid',
  'month_exception_same_amount',
] as const
const MONTH_REASONS = ['month_exception_no_amount'] as const
const NOTE_REASONS = ['month_exception_note_too_long'] as const

const isIn = <T extends string>(
  list: readonly T[],
  value: string,
): value is T => (list as readonly string[]).includes(value)

function CloseIcon() {
  return (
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
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  )
}

/** The charges a one-off month can be set for: those with a period. */
export function exceptionCharges(view: RecurringAmountsView) {
  return [
    ...(view.amounts.maintenance_charge.length > 0
      ? [
          {
            key: MAINTENANCE_KEY,
            label: kindLabel.maintenance_charge(),
            periods: view.amounts.maintenance_charge,
          },
        ]
      : []),
    ...view.financingCharges
      .filter((charge) => charge.periods.length > 0)
      .map((charge) => ({
        key: charge.id,
        label: chargeLabel(charge),
        periods: charge.periods,
      })),
  ]
}

export function ChargeExceptionForm(props: Props) {
  const { view, propertyId } = props
  const charges = exceptionCharges(view)
  const [alert, setAlert] = useState<AlertReason>()
  const [amountReason, setAmountReason] = useState<FieldReason>()
  const [monthReason, setMonthReason] = useState<FieldReason>()
  const [noteReason, setNoteReason] = useState<FieldReason>()
  const [removing, setRemoving] = useState(false)

  const existingOf = (charge: string, month: string) =>
    view.exceptions[charge]?.find((e) => e.month === month)
  const firstCharge =
    charges.find((c) => c.key === props.initial.charge) ?? charges.at(0)
  const firstMonth = props.initial.month ?? view.today.slice(0, 7)
  const firstExisting = existingOf(firstCharge?.key ?? '', firstMonth)

  const form = useForm({
    defaultValues: {
      charge: firstCharge?.key ?? MAINTENANCE_KEY,
      month: firstMonth,
      amount:
        firstExisting === undefined
          ? ''
          : formatAmountInput(firstExisting.amount),
      note: firstExisting?.note ?? '',
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setAmountReason(undefined)
      setMonthReason(undefined)
      setNoteReason(undefined)
      try {
        const result = await setChargeException({
          data: { propertyId, ...value },
        })
        if (result.ok) {
          await props.onDone()
        } else if (isIn(AMOUNT_REASONS, result.reason)) {
          setAmountReason(result.reason)
        } else if (isIn(MONTH_REASONS, result.reason)) {
          setMonthReason(result.reason)
        } else if (isIn(NOTE_REASONS, result.reason)) {
          setNoteReason(result.reason)
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        clientLog.error('recurring_amount.exception_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const charge = useSelector(form.store, (s) => s.values.charge)
  const month = useSelector(form.store, (s) => s.values.month)
  const amountText = useSelector(form.store, (s) => s.values.amount)
  const periods = charges.find((c) => c.key === charge)?.periods ?? []
  const usual = valueInMonth(periods, month)
  const existing = existingOf(charge, month)
  const cents = parseDecimal(amountText, 2)

  /** A chosen charge or month that already has a one-off amount fills it in. */
  const fillIn = (nextCharge: string, nextMonth: string) => {
    const found = existingOf(nextCharge, nextMonth)
    form.setFieldValue(
      'amount',
      found === undefined ? '' : formatAmountInput(found.amount),
    )
    form.setFieldValue('note', found?.note ?? '')
    setAmountReason(undefined)
    setMonthReason(undefined)
  }

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="exception-form-title"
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
        <IconButton aria-label={m.amounts_form_close()} onClick={props.onClose}>
          <CloseIcon />
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            id="exception-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {m.month_exception_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {props.address}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}
      >
        <form.Field
          name="charge"
          listeners={{
            onChange: ({ value }) => {
              fillIn(value, form.getFieldValue('month'))
            },
          }}
        >
          {(field) => (
            <ChoiceField
              field={field}
              label={m.month_exception_charge_label()}
              wrap
              choices={charges.map((c) => ({ value: c.key, label: c.label }))}
            />
          )}
        </form.Field>
        <form.Field
          name="month"
          listeners={{
            onChange: ({ value }) => {
              fillIn(form.getFieldValue('charge'), value)
            },
          }}
        >
          {(field) => (
            <MonthField
              field={field}
              label={m.month_exception_month_label()}
              firstYear={Number(view.ownershipStart.slice(0, 4))}
              currentYear={Number(view.today.slice(0, 4))}
              reason={monthReason}
            />
          )}
        </form.Field>
        <Box
          sx={{
            bgcolor: 'background.paper',
            border: `1px solid ${roles.line.card}`,
            borderRadius: `${String(radii.input)}px`,
            px: 1.75,
            py: 1.5,
          }}
        >
          <Typography
            variant="body2"
            sx={{ fontWeight: 800 }}
            color="text.secondary"
          >
            {m.month_exception_usual()}
          </Typography>
          <Typography sx={{ fontSize: 22, fontWeight: 900 }}>
            {usual === undefined
              ? m.month_exception_no_usual()
              : m.month_exception_usually({ amount: formatMoney(usual) })}
          </Typography>
        </Box>
        <form.Field
          name="amount"
          validators={{ onChange: typedAmount }}
          listeners={{
            onChange: () => {
              setAmountReason(undefined)
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={amountReason}
              label={m.month_exception_amount_label()}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
          )}
        </form.Field>
        {usual !== undefined && cents !== undefined ? (
          <Box
            role="status"
            sx={{
              bgcolor: roles.tint.yellow,
              borderRadius: `${String(radii.input)}px`,
              px: 1.75,
              py: 1.5,
            }}
          >
            <Typography sx={{ fontWeight: 900 }}>
              {m.month_exception_difference({
                difference: formatMoneyChange(cents - usual),
              })}
            </Typography>
          </Box>
        ) : null}
        <form.Field
          name="note"
          validators={{ onChange: monthExceptionNote }}
          listeners={{
            onChange: () => {
              setNoteReason(undefined)
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={noteReason}
              label={m.month_exception_note_label()}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: MAX_EXCEPTION_NOTE + 50 } }}
            />
          )}
        </form.Field>
        <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
          {m.month_exception_note_hint()}
        </Typography>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {existing ? (
          <Button
            variant="outlined"
            color="error"
            onClick={() => {
              setRemoving(true)
            }}
            sx={{ alignSelf: 'flex-start', minHeight: 44, borderRadius: 999 }}
          >
            {m.month_exception_remove()}
          </Button>
        ) : null}
      </Stack>
      <Box
        component="footer"
        sx={{
          px: 2.5,
          pt: 1.5,
          pb: 3.5,
          borderTop: `1px solid ${roles.line.card}`,
        }}
      >
        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(submitting) => (
            <Button
              type="submit"
              fullWidth
              loading={submitting}
              loadingPosition="start"
              disabled={usual === undefined}
              sx={{ minHeight: 56 }}
            >
              {submitting ? m.amounts_form_saving() : m.month_exception_save()}
            </Button>
          )}
        </form.Subscribe>
      </Box>
      {existing ? (
        <UndoDialog
          open={removing}
          onClose={() => {
            setRemoving(false)
          }}
          title={m.month_exception_remove_title()}
          text={m.month_exception_remove_text({
            month: monthText(existing.month),
            amount: formatMoney(usual ?? 0),
          })}
          confirm={m.month_exception_remove()}
          undo={() =>
            removeChargeException({
              data: { propertyId, exceptionId: existing.id },
            })
          }
          failureEvent="recurring_amount.exception_remove_failed"
          onDone={props.onDone}
        />
      ) : null}
    </Page>
  )
}
