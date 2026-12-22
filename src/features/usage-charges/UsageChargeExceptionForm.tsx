// Setting or removing a one-off usage charge for a month (openspec:
// usage-charges, "A one-off usage charge for a month", "Removing a one-off
// usage charge"): the usage charge, the month, the month's whole amount and
// an optional note, with the usual amount (the occupants counted for a
// per-occupant charge) and the difference. Setting a month that already has
// one replaces it, so the form fills it in and offers to remove it.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState, type ReactNode } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { Page } from '#/components/Page'
import { ChoiceField } from '#/components/form/ChoiceField'
import { MonthField } from '#/components/form/MonthField'
import { TextField } from '#/components/form/TextField'
import {
  Difference,
  ExceptionHeader,
  SaveFooter,
  UsualAmount,
} from '#/features/recurring-amounts/MonthExceptionParts'
import { monthText } from '#/features/recurring-amounts/labels'
import {
  MAX_EXCEPTION_NOTE,
  monthExceptionNote,
  typedAmount,
} from '#/features/recurring-amounts/schemas'
import { UndoDialog } from '#/features/recurring-amounts/UndoDialog'
import { chargeName } from '#/lib/charge-labels'
import { clientLog } from '#/lib/client-log'
import { parseDecimal } from '#/lib/decimal'
import { formatAmountInput, formatMoney } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import {
  removeUsageChargeException,
  setUsageChargeException,
} from './functions'
import { usageChargesOfMonth } from './months'
import type { UsageChargesView } from './usage-charges.server'

interface Props {
  propertyId: string
  view: Pick<
    UsageChargesView,
    'charges' | 'tenancies' | 'today' | 'ownershipStart'
  >
  address: string
  /** The usage charge's id and month `YYYY-MM` to open on. */
  initial: { charge?: string | undefined; month?: string | undefined }
  /** After saving or removing: reload and go back to the page. */
  onDone: () => Promise<void>
  onClose: () => void
  /** Opened from the income and costs page: the link to the charge's page. */
  pageLink?: ReactNode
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

export function UsageChargeExceptionForm(props: Props) {
  const { view, propertyId } = props
  const charges = view.charges.filter((c) => c.periods.length > 0)
  const [alert, setAlert] = useState<AlertReason>()
  const [amountReason, setAmountReason] = useState<FieldReason>()
  const [monthReason, setMonthReason] = useState<FieldReason>()
  const [noteReason, setNoteReason] = useState<FieldReason>()
  const [removing, setRemoving] = useState(false)

  const existingOf = (chargeId: string, month: string) =>
    charges
      .find((c) => c.id === chargeId)
      ?.exceptions.find((e) => e.month === month)
  const first =
    charges.find((c) => c.id === props.initial.charge) ?? charges.at(0)
  const firstMonth = props.initial.month ?? view.today.slice(0, 7)
  const firstExisting = existingOf(first?.id ?? '', firstMonth)

  const form = useForm({
    defaultValues: {
      usageChargeId: first?.id ?? '',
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
        const result = await setUsageChargeException({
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
        clientLog.error('usage_charge.exception_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const chargeId = useSelector(form.store, (s) => s.values.usageChargeId)
  const month = useSelector(form.store, (s) => s.values.month)
  const amountText = useSelector(form.store, (s) => s.values.amount)
  const charge = charges.find((c) => c.id === chargeId)
  // The usual amount ignores the month's own one-off amount.
  const usualRow =
    charge === undefined
      ? undefined
      : usageChargesOfMonth(
          [{ ...charge, exceptions: [] }],
          view.tenancies,
          month,
        )?.charges[0]
  const usual = usualRow?.cents
  const existing = existingOf(chargeId, month)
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
      aria-labelledby="usage-exception-form-title"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <ExceptionHeader
        titleId="usage-exception-form-title"
        address={props.address}
        onClose={props.onClose}
        link={props.pageLink}
      />
      <Stack
        component="main"
        sx={{ flex: 1, gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}
      >
        <form.Field
          name="usageChargeId"
          listeners={{
            onChange: ({ value }) => {
              fillIn(value, form.getFieldValue('month'))
            },
          }}
        >
          {(field) => (
            <ChoiceField
              field={field}
              label={m.month_exception_usage_charge_label()}
              wrap
              choices={charges.map((c) => ({
                value: c.id,
                label: chargeName(c),
              }))}
            />
          )}
        </form.Field>
        <form.Field
          name="month"
          listeners={{
            onChange: ({ value }) => {
              fillIn(form.getFieldValue('usageChargeId'), value)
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
        <UsualAmount usual={usual}>
          {usualRow?.persons == null ? null : (
            <Typography variant="body2" color="text.secondary">
              {m.rent_month_breakdown_per_occupant({
                persons: String(usualRow.persons),
                amount: formatMoney(usualRow.perUnit),
              })}
            </Typography>
          )}
        </UsualAmount>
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
        <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
          {m.month_exception_usage_whole_month()}
        </Typography>
        {usual !== undefined && cents !== undefined ? (
          <Difference cents={cents} usual={usual} />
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
      <form.Subscribe selector={(s) => s.isSubmitting}>
        {(submitting) => (
          <SaveFooter submitting={submitting} disabled={usual === undefined} />
        )}
      </form.Subscribe>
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
            removeUsageChargeException({
              data: { propertyId, id: existing.id },
            })
          }
          failureEvent="usage_charge.exception_remove_failed"
          onDone={props.onDone}
        />
      ) : null}
    </Page>
  )
}
