// Setting or removing a tenancy's one-off rent for a month (openspec:
// tenancies, "A one-off rent for a month", "Removing a one-off rent"): the
// month, its rent and an optional note, with the rent periods' amount in that
// month and the difference. Setting a month that already has one replaces it,
// so the form fills it in and offers to remove it. It returns to the page it
// was opened from.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState } from 'react'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { MonthField } from '#/components/form/MonthField'
import { TextField } from '#/components/form/TextField'
import { monthText } from '#/features/recurring-amounts/labels'
import type {
  MonthException,
  Period,
} from '#/features/recurring-amounts/periods'
import { UndoDialog } from '#/features/recurring-amounts/UndoDialog'
import {
  MAX_EXCEPTION_NOTE,
  monthExceptionNote,
  typedAmount,
} from '#/features/recurring-amounts/schemas'
import { clientLog } from '#/lib/client-log'
import { parseDecimal } from '#/lib/decimal'
import { formatAmountInput, formatMoney, formatMoneyChange } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import {
  removeTenancyRentException,
  setTenancyRentException,
} from './functions'
import { usualRent } from './month'
import { shownDay } from './status'
import type { Tenancy } from './tenancy.repository.server'
import { tenantNames } from '#/lib/tenant-names'

interface Props {
  propertyId: string
  address: string
  tenancy: Tenancy
  /** The tenancy's rent periods and one-off months, oldest first. */
  rents: readonly Period<number>[]
  rentExceptions: readonly MonthException[]
  today: string
  /** The month `YYYY-MM` to open on. */
  initialMonth: string | undefined
  /** After saving or removing: reload and go back to where it was opened from. */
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

export function RentExceptionForm(props: Props) {
  const { tenancy, rents, propertyId } = props
  const [alert, setAlert] = useState<AlertReason>()
  const [amountReason, setAmountReason] = useState<FieldReason>()
  const [monthReason, setMonthReason] = useState<FieldReason>()
  const [noteReason, setNoteReason] = useState<FieldReason>()
  const [removing, setRemoving] = useState(false)

  const existingOf = (month: string) =>
    props.rentExceptions.find((e) => e.month === month)
  // This month, the tenancy's first month when it starts later, or its last
  // when it has ended.
  const firstMonth =
    props.initialMonth ?? shownDay(tenancy, props.today).slice(0, 7)
  const firstExisting = existingOf(firstMonth)

  const form = useForm({
    defaultValues: {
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
        const result = await setTenancyRentException({
          data: { propertyId, tenancyId: tenancy.id, ...value },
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
        clientLog.error('tenancy.rent_exception_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const month = useSelector(form.store, (s) => s.values.month)
  const amountText = useSelector(form.store, (s) => s.values.amount)
  const usual = usualRent(tenancy, rents, month)
  const existing = existingOf(month)
  const cents = parseDecimal(amountText, 2)

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="rent-exception-title"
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
            id="rent-exception-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {m.month_exception_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {`${props.address} · ${tenantNames(tenancy.tenants)}`}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}
      >
        <form.Field
          name="month"
          listeners={{
            onChange: ({ value }) => {
              const found = existingOf(value)
              form.setFieldValue(
                'amount',
                found === undefined ? '' : formatAmountInput(found.amount),
              )
              form.setFieldValue('note', found?.note ?? '')
              setAmountReason(undefined)
              setMonthReason(undefined)
            },
          }}
        >
          {(field) => (
            <MonthField
              field={field}
              label={m.month_exception_month_label()}
              firstYear={Number(tenancy.validFrom.slice(0, 4))}
              currentYear={Number(props.today.slice(0, 4))}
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
              label={m.month_exception_rent_amount_label()}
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
            removeTenancyRentException({
              data: {
                propertyId,
                tenancyId: tenancy.id,
                exceptionId: existing.id,
              },
            })
          }
          failureEvent="tenancy.rent_exception_remove_failed"
          onDone={props.onDone}
        />
      ) : null}
    </Page>
  )
}
