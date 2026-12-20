// Adding a tenant fee and changing one (Design canvas: Lisää maksu vuokran
// lisäksi; openspec: tenancies, "Adding a tenant fee", "Changing a tenant
// fee", "Undoing a tenant fee change"). Adding asks for the kind, the
// description for *other*, the basis, the amount and the start; it shows the
// month's total the tenant pays from then on and warns about the flat's
// tenant water charge entries. Both say how many paid months the fee would
// make partly paid. Changing offers a new amount or the fee's end,
// its amounts and the undo of the latest.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useEffect, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { ChoiceField } from '#/components/form/ChoiceField'
import { TextField } from '#/components/form/TextField'
import { typedDate } from '#/features/ownership/schemas'
import {
  monthOf,
  type MonthException,
  type Period,
} from '#/features/recurring-amounts/periods'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import { UndoButton } from '#/features/recurring-amounts/UndoDialog'
import { entriesSince } from '#/features/transactions/functions'
import { defaultBasis } from '#/lib/charge-fields'
import {
  chargeBasisLabel,
  chargeKindLabel,
  chargeName,
} from '#/lib/charge-labels'
import { clientLog } from '#/lib/client-log'
import { parseFiDate } from '#/lib/dates'
import { parseDecimal } from '#/lib/decimal'
import { formatDate, formatMoney } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { CHARGE_BASES, CHARGE_KINDS } from '#/server/db/schema'
import type { ChargeKind } from '#/server/db/schema'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { addTenantFee, setTenantFee } from './functions'
import { withFeeAmount, type FeeOfTenancy } from './fees'
import { tenancyMonth, type TenancyPeriods } from './month'
import type { Tenancy } from './tenancy.repository.server'
import { Page } from '#/components/Page'

interface Props {
  propertyId: string
  address: string
  tenancy: Tenancy
  rents: readonly Period<number>[]
  rentExceptions: readonly MonthException[]
  occupants: readonly Period<number>[]
  /** The tenancy's fees: the others' amounts count in the total. */
  fees: readonly FeeOfTenancy[]
  /** Changing this fee; adding one when absent. */
  fee?: FeeOfTenancy
  onDone: () => Promise<void>
  onClose: () => void
  /** Changing: undoing the latest change of the fee. */
  onUndo?: () => void
  /**
   * The number of months marked as paid that the periods `after` make partly
   * paid; given by the route, which has the payments.
   */
  reopenedMonths?: (before: TenancyPeriods, after: TenancyPeriods) => number
}

const FIELD_REASONS: Partial<
  Record<string, 'amount' | 'from' | 'description'>
> = {
  amount_invalid: 'amount',
  description_required: 'description',
  date_invalid: 'from',
  amount_date_not_month_start: 'from',
  amount_date_too_early: 'from',
  rent_date_before_tenancy: 'from',
  rent_date_after_tenancy: 'from',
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

export function TenantFeeForm(props: Props) {
  const { tenancy, fee } = props
  const changing = fee !== undefined
  const [alert, setAlert] = useState<AlertReason>()
  const [reasons, setReasons] = useState<
    Partial<Record<'amount' | 'from' | 'description', FieldReason>>
  >({})
  const [basisChosen, setBasisChosen] = useState(false)

  const form = useForm({
    defaultValues: {
      kind: 'water' as ChargeKind,
      description: '',
      basis: defaultBasis('water'),
      change: 'amount' as 'amount' | 'end',
      amount: '',
      from: '',
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setReasons({})
      try {
        const result = fee
          ? await setTenantFee({
              data: {
                propertyId: props.propertyId,
                tenancyId: tenancy.id,
                feeId: fee.id,
                amount: value.change === 'end' ? '0' : value.amount,
                from: value.from,
              },
            })
          : await addTenantFee({
              data: {
                propertyId: props.propertyId,
                tenancyId: tenancy.id,
                kind: value.kind,
                basis: value.basis,
                description: value.description,
                amount: value.amount,
                from: value.from,
              },
            })
        if (result.ok) {
          await props.onDone()
          return
        }
        const field = FIELD_REASONS[result.reason]
        if (field) {
          setReasons({ [field]: result.reason as FieldReason })
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        clientLog.error('tenancy.fee_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const kind = useSelector(form.store, (s) => s.values.kind)
  const basis = useSelector(form.store, (s) => s.values.basis)
  const ending = useSelector(form.store, (s) => s.values.change === 'end')
  const amountText = useSelector(form.store, (s) => s.values.amount)
  const from = parseFiDate(useSelector(form.store, (s) => s.values.from))
  const cents = parseDecimal(amountText, 2)

  // The month's total the tenant pays from the chosen date, with this fee as
  // it would be saved: its amount in effect for the whole month, or 0 € when
  // ending it.
  const month = from === undefined ? undefined : monthOf(from)
  const total =
    month === undefined || cents === undefined
      ? undefined
      : tenancyMonth(
          tenancy,
          {
            rent: props.rents,
            rentExceptions: props.rentExceptions,
            occupants: props.occupants,
            fees: [
              ...props.fees.filter((other) => other.id !== fee?.id),
              {
                id: fee?.id ?? '',
                kind: fee?.kind ?? kind,
                description: null,
                basis: fee?.basis ?? basis,
                amounts: [
                  {
                    validFrom: `${month}-01`,
                    validTo: null,
                    value: ending ? 0 : cents,
                  },
                ],
              },
            ],
          },
          month,
        ).total

  // The paid months the fee as it would be saved makes partly paid.
  const reopened = (() => {
    if (props.reopenedMonths === undefined || from === undefined) {
      return 0
    }
    const amount = ending ? 0 : cents
    if (amount === undefined) {
      return 0
    }
    const before: TenancyPeriods = {
      rent: props.rents,
      rentExceptions: props.rentExceptions,
      occupants: props.occupants,
      fees: props.fees,
    }
    const fees = withFeeAmount(
      props.fees,
      fee
        ? { feeId: fee.id, amount, from }
        : { fee: { kind, basis, description: null }, amount, from },
    )
    return props.reopenedMonths(before, { ...before, fees })
  })()

  // Tenant water charge entries from the start date on (adding a water fee).
  const [found, setFound] = useState<{
    from: string
    count: number
    total: number
  }>()
  const warnFrom = !changing && kind === 'water' ? from : undefined
  useEffect(() => {
    if (warnFrom === undefined) {
      return
    }
    let current = true
    void entriesSince({
      data: {
        propertyId: props.propertyId,
        category: 'tenant_water_charge',
        from: warnFrom,
      },
    })
      .then((result) => {
        if (current && result.ok) {
          setFound({ from: warnFrom, count: result.count, total: result.total })
        }
      })
      .catch((error: unknown) => {
        clientLog.error('tenancy.fee_entries_failed', {}, error)
      })
    return () => {
      current = false
    }
  }, [props.propertyId, warnFrom])

  // Only what was found for the date now entered.
  const entries = found?.from === warnFrom ? found : undefined
  const history = [...(fee?.amounts ?? [])].reverse()
  const clear = (field: 'amount' | 'from' | 'description') => () => {
    setReasons((current) => ({ ...current, [field]: undefined }))
  }

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="fee-form-title"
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
            id="fee-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {fee ? chargeName(fee) : m.tenant_fee_form_title_add()}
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
        {fee ? null : (
          <>
            <form.Field
              name="kind"
              listeners={{
                onChange: ({ value }) => {
                  if (!basisChosen) {
                    form.setFieldValue('basis', defaultBasis(value))
                  }
                },
              }}
            >
              {(field) => (
                <ChoiceField
                  field={field}
                  label={m.tenant_fee_form_kind()}
                  choices={CHARGE_KINDS.map((value) => ({
                    value,
                    label: chargeKindLabel[value](),
                  }))}
                />
              )}
            </form.Field>
            {kind === 'other' ? (
              <form.Field
                name="description"
                listeners={{ onChange: clear('description') }}
              >
                {(field) => (
                  <TextField
                    field={field}
                    reason={reasons.description}
                    label={m.tenant_fee_form_description()}
                  />
                )}
              </form.Field>
            ) : null}
            <form.Field
              name="basis"
              listeners={{
                onChange: () => {
                  setBasisChosen(true)
                },
              }}
            >
              {(field) => (
                <ChoiceField
                  field={field}
                  label={m.tenant_fee_form_basis()}
                  choices={CHARGE_BASES.map((value) => ({
                    value,
                    label: chargeBasisLabel[value](),
                  }))}
                />
              )}
            </form.Field>
          </>
        )}
        {fee ? (
          <form.Field
            name="change"
            listeners={{
              onChange: () => {
                setReasons({})
              },
            }}
          >
            {(field) => (
              <ChoiceField
                field={field}
                label={m.amounts_charge_choice()}
                choices={[
                  { value: 'amount', label: m.amounts_charge_change_amount() },
                  { value: 'end', label: m.amounts_charge_end() },
                ]}
              />
            )}
          </form.Field>
        ) : null}
        {ending ? null : (
          <form.Field
            name="amount"
            validators={{ onChange: typedAmount }}
            listeners={{ onChange: clear('amount') }}
          >
            {(field) => (
              <TextField
                field={field}
                reason={reasons.amount}
                label={
                  (fee?.basis ?? basis) === 'per_occupant'
                    ? m.charge_amount_per_occupant()
                    : m.charge_amount_fixed()
                }
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              />
            )}
          </form.Field>
        )}
        <form.Field
          name="from"
          validators={{ onChange: typedDate }}
          listeners={{ onChange: clear('from') }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={reasons.from}
              label={m.amounts_form_from()}
              placeholder={m.date_placeholder()}
            />
          )}
        </form.Field>
        <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
          {m.tenant_fee_form_hint()}
        </Typography>
        {total !== undefined && from !== undefined ? (
          <Box
            role="status"
            sx={{
              bgcolor: roles.tint.yellow,
              borderRadius: `${String(radii.input)}px`,
              px: 1.75,
              py: 1.5,
              fontWeight: 800,
            }}
          >
            {m.tenant_fee_form_total({
              date: formatDate(from),
              amount: formatMoney(total),
            })}
          </Box>
        ) : null}
        {reopened > 0 ? (
          <Box
            role="status"
            sx={{
              bgcolor: roles.tint.yellow,
              borderRadius: `${String(radii.input)}px`,
              px: 1.75,
              py: 1.5,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {m.tenant_fee_reopens_paid({ count: reopened })}
          </Box>
        ) : null}
        {entries && entries.count > 0 && from !== undefined ? (
          <Box
            role="status"
            sx={{
              bgcolor: roles.tint.yellow,
              borderRadius: `${String(radii.input)}px`,
              px: 1.75,
              py: 1.5,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {m.tenant_fee_water_warning({
              date: formatDate(from),
              count: String(entries.count),
              total: formatMoney(entries.total),
            })}{' '}
            <Link
              href={`/properties/${props.propertyId}/transactions`}
              sx={{ fontWeight: 900 }}
            >
              {m.tenant_fee_water_link()}
            </Link>
          </Box>
        ) : null}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {fee && history.length > 0 ? (
          <Box
            component="ul"
            aria-label={m.tenant_fee_amounts()}
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              borderTop: `1px solid ${roles.line.card}`,
            }}
          >
            {history.map((period) => (
              <Box
                component="li"
                key={period.validFrom}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  minHeight: 44,
                  alignItems: 'center',
                  '& + &': { borderTop: `1px solid ${roles.line.divider}` },
                }}
              >
                <Typography component="span" sx={{ fontWeight: 800 }}>
                  {m.amounts_from({ date: formatDate(period.validFrom) })}
                </Typography>
                <Typography component="span" sx={{ fontWeight: 900 }}>
                  {formatMoney(period.value)}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : null}
        {fee && props.onUndo ? <UndoButton onClick={props.onUndo} /> : null}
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
              disabled={submitting}
              sx={{ minHeight: 52 }}
            >
              {fee ? m.amounts_form_save_change() : m.tenant_fee_form_save()}
            </Button>
          )}
        </form.Subscribe>
      </Box>
    </Page>
  )
}
