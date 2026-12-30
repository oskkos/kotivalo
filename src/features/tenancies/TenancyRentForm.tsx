// Changing a tenancy's rent (Design canvas: Muuta vuokraa · vuokrasuhteelle;
// openspec: tenancies, "Changing a tenancy's rent"): the current rent, the
// new one with the difference per month and its effect on the year, and the
// date, the first of a month or the tenancy's start day.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { TextField } from '#/components/form/TextField'
import { typedDate } from '#/features/ownership/schemas'
import { effectText } from '#/features/recurring-amounts/AmountForm'
import {
  periodOn,
  yearEffect,
  type Period,
} from '#/features/recurring-amounts/periods'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import {
  formSuggestion,
  type FormFigures,
  type FormSuggestion,
} from '#/features/rent-increases/form-suggestion'
import { nextReviewDate } from '#/features/rent-increases/next-review'
import {
  RentSuggestion,
  type SuggestionChoice,
} from '#/features/rent-increases/RentSuggestion'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import { clientLog } from '#/lib/client-log'
import { parseFiDate } from '#/lib/dates'
import { parseDecimal } from '#/lib/decimal'
import {
  formatAmountInput,
  formatDate,
  formatMoney,
  formatMoneyChange,
  formatPercentChange,
} from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { setTenancyRent } from './functions'
import { shownDay } from './status'
import type { Tenancy } from './tenancy.repository.server'
import { Page } from '#/components/Page'

interface Props {
  propertyId: string
  address: string
  tenancy: Tenancy
  /** The tenancy's rent periods, oldest first. */
  rents: readonly Period<number>[]
  /** The tenancy's rent increase terms and the figures they need. */
  terms: RentIncreaseTerms | null
  figures: FormFigures | null
  today: string
  onDone: () => Promise<void>
  onClose: () => void
}

const DATE_REASONS: readonly string[] = [
  'date_invalid',
  'amount_date_not_month_start',
  'amount_date_too_early',
  'rent_date_before_tenancy',
  'rent_date_after_tenancy',
]

/** The option chosen when the form opens: the latest year when offered. */
function firstOption(
  suggestion: FormSuggestion | null,
): { choice: SuggestionChoice; amount: number } | undefined {
  if (suggestion?.kind === 'index') {
    const [first] = suggestion.options
    return { choice: first.kind, amount: first.amount }
  }
  return suggestion?.kind === 'percentage'
    ? { choice: 'percentage', amount: suggestion.amount }
    : undefined
}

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

export function TenancyRentForm(props: Props) {
  const { tenancy, rents } = props
  // The rent the change is compared with: today's, the first of a tenancy
  // that starts later, or the last of one that has ended.
  const day = shownDay(tenancy, props.today)
  const current = periodOn(rents, day) ?? rents.at(-1)
  const [alert, setAlert] = useState<AlertReason>()
  const [amountReason, setAmountReason] = useState<FieldReason>()
  const [dateReason, setDateReason] = useState<FieldReason>()

  // What the terms suggest, chosen from the start: the form opens filled in
  // (openspec: rent-increases, "The suggestion in the rent form").
  const suggestion = formSuggestion(
    props.terms,
    props.figures,
    rents.at(-1)?.value,
  )
  const suggested = firstOption(suggestion)
  const [choice, setChoice] = useState<SuggestionChoice>(
    suggested?.choice ?? 'other',
  )
  const review =
    props.terms === null
      ? undefined
      : nextReviewDate(
          props.terms,
          tenancy,
          rents.map((rent) => rent.validFrom),
          props.today,
        )
  const reviewText = review === undefined ? '' : formatDate(review)

  const form = useForm({
    defaultValues: {
      amount:
        suggested === undefined ? '' : formatAmountInput(suggested.amount),
      from: suggested === undefined ? '' : reviewText,
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setAmountReason(undefined)
      setDateReason(undefined)
      try {
        const result = await setTenancyRent({
          data: {
            propertyId: props.propertyId,
            tenancyId: tenancy.id,
            amount: value.amount,
            from: value.from,
            ...(suggestion?.kind === 'index' && {
              indexMonth: suggestion.latestMonth.slice(0, 7),
            }),
          },
        })
        if (result.ok) {
          await props.onDone()
        } else if (result.reason === 'amount_invalid') {
          setAmountReason(result.reason)
        } else if (DATE_REASONS.includes(result.reason)) {
          setDateReason(result.reason as FieldReason)
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        clientLog.error('tenancy.rent_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const newCents = parseDecimal(
    useSelector(form.store, (s) => s.values.amount),
    2,
  )
  const from = parseFiDate(useSelector(form.store, (s) => s.values.from))
  const effect =
    current !== undefined && newCents !== undefined && from !== undefined
      ? yearEffect(current.value, newCents, `${from.slice(0, 7)}-01`)
      : undefined

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="rent-form-title"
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
            id="rent-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {current ? m.amounts_form_change_rent() : m.amounts_form_set_rent()}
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
        {current ? (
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
              {m.amounts_form_current()}
            </Typography>
            <Typography sx={{ fontSize: 22, fontWeight: 900 }}>
              {m.amounts_per_month({ amount: formatMoney(current.value) })}
            </Typography>
          </Box>
        ) : null}
        {suggestion === null ? null : (
          <RentSuggestion
            suggestion={suggestion}
            choice={choice}
            onChoose={(chosen, amount) => {
              setChoice(chosen)
              form.setFieldValue(
                'amount',
                amount === undefined ? '' : formatAmountInput(amount),
              )
              if (amount !== undefined && form.state.values.from === '') {
                form.setFieldValue('from', reviewText)
              }
            }}
          />
        )}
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
              label={current ? m.amounts_form_new() : m.amounts_form_amount()}
              slotProps={{
                htmlInput: {
                  inputMode: 'decimal',
                  // Typing, not a choice filling the field in.
                  onInput: () => {
                    setChoice('other')
                  },
                },
              }}
            />
          )}
        </form.Field>
        {effect ? (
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
              {m.amounts_per_month({
                amount: formatMoneyChange(effect.difference),
              })}
              {effect.percent === undefined
                ? ''
                : ` (${formatPercentChange(effect.percent)})`}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {effectText('rental_income', effect)}
            </Typography>
          </Box>
        ) : null}
        <form.Field
          name="from"
          validators={{ onChange: typedDate }}
          listeners={{
            onChange: () => {
              setDateReason(undefined)
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={dateReason}
              label={m.amounts_form_from()}
              placeholder={m.date_placeholder()}
            />
          )}
        </form.Field>
        <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
          {m.amounts_form_hint_rent()} {m.tenancy_rent_form_hint()}
        </Typography>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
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
              sx={{ minHeight: 56 }}
            >
              {submitting
                ? m.amounts_form_saving()
                : current
                  ? m.amounts_form_save_change()
                  : m.amounts_form_save_first()}
            </Button>
          )}
        </form.Subscribe>
      </Box>
    </Page>
  )
}
