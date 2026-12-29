// Adding a tenant and correcting a tenancy (Design canvas: Uusi vuokralainen,
// · virheet): the tenant, the contract type, whether the contract is made and
// its date (both following the start until edited), the start, a fixed term's end, the rent (new tenants
// only, suggested from the previous tenancy's latest rent) and the due day
// (openspec: tenancies, "Adding a tenant", "The rent of a new tenancy",
// "Correcting a tenancy"), and the signed lease attached when adding a tenant
// (openspec: documents, "Attaching the lease on the new tenant form").
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useRef, useState, type ReactNode } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { FileField } from '#/components/form/FileField'
import { ChoiceField } from '#/components/form/ChoiceField'
import { TextField } from '#/components/form/TextField'
import { typedDate } from '#/features/ownership/schemas'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import { clientLog } from '#/lib/client-log'
import { parseFiDate, type IsoDate } from '#/lib/dates'
import { chargeName } from '#/lib/charge-labels'
import { parseDecimal } from '#/lib/decimal'
import { formatAmountInput, formatDate, formatMoney } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { ImageProblem, prepareUpload } from '#/lib/resize-image'
import { m } from '#/paraglide/messages.js'
import type { NoticeGiver } from '#/server/db/schema'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { createTenancy, updateTenancy } from './functions'
import {
  EndingHint,
  EndingWayPicker,
  hintFor,
  LAST_DAY_REASONS,
  NOTICE_REASONS,
  noticeDateLabel,
  suggestedLastDay,
  waysFor,
} from './ending'
import { contractShortLabel } from './labels'
import { storeLease } from './store-lease'
import { offeredFees } from './fees'
import type { TenancyPeriods } from './month'
import { suggestedRent } from './rent'
import { depositOverLimit } from '#/features/deposits/deposit'
import {
  typedDeposit,
  typedDueDay,
  typedOccupants,
  tenantNameTooLong,
  typedFirstName,
  typedLastName,
  typedTenantEmail,
  typedTenantPhone,
  type ContractState,
} from './schemas'
import type { Tenancy } from './tenancy.repository.server'
import {
  EMPTY_TENANT,
  TenantFields,
  typedTenant,
  type TypedTenant,
} from './TenantFields'
import { tenantNames } from '#/lib/tenant-names'
import { Page } from '#/components/Page'

interface Props {
  propertyId: string
  address: string
  /** Correcting: the tenancy. Adding: none. */
  editing?: Tenancy
  /** Correcting: the tenancy's version as read with it. */
  version?: number
  /**
   * Adding: the flat's tenancies, newest first, with their periods: the
   * previous one's rent is suggested and its fees offered.
   */
  tenancies?: readonly (Tenancy & TenancyPeriods)[]
  /** Correcting: the rent in effect on the tenancy's start day, cents. */
  startRent?: number
  /** Adding: today in Finland. */
  today?: IsoDate
  /**
   * Adding with a lease: why the lease wasn't stored, when the tenancy was
   * (the Tenancy page says so).
   */
  onSaved: (leaseNotSaved?: string) => Promise<void>
  onClose: () => void
  /** Correcting a tenancy that hasn't started: opens the removal dialog. */
  onRemove?: () => void
  /**
   * Correcting: the link to the tenancy's rent form, which this form
   * doesn't change (openspec: tenancies, "Correcting a tenancy").
   */
  rentChange?: ReactNode
  /** Correcting an ended tenancy with a deposit: its return and a link. */
  depositReturn?: ReactNode
}

type Field =
  | 'contractMade'
  | 'validFrom'
  | 'termEnd'
  | 'rent'
  | 'occupants'
  | 'deposit'
  | 'dueDay'
  | 'noticeDate'
  | 'lastDay'
  | 'lease'

/** The field a server's reason belongs under; others are alerts. */
const FIELD_OF_TENANCY: Partial<Record<FieldReason, Field>> = {
  tenancy_contract_made_in_future: 'contractMade',
  tenancy_overlaps: 'validFrom',
  tenancy_start_before_ownership: 'validFrom',
  tenancy_end_before_start: 'termEnd',
  tenancy_due_day_invalid: 'dueDay',
  amount_invalid: 'rent',
  occupants_invalid: 'occupants',
  deposit_amount_invalid: 'deposit',
  deposit_below_kept: 'deposit',
}

/**
 * The tenancy a new one follows, while it is still to end: the latest one
 * ending before the start entered, or before one is entered, the flat's
 * latest tenancy.
 */
export function previousTenancy(
  tenancies: readonly Tenancy[],
  start: IsoDate | undefined,
  today: IsoDate | undefined,
): Tenancy | undefined {
  const before =
    start === undefined
      ? tenancies[0]
      : tenancies.find((t) => t.validTo !== null && t.validTo < start)
  return before?.validTo != null &&
    today !== undefined &&
    before.validTo >= today
    ? before
    : undefined
}

const FIELD_OF: Partial<Record<FieldReason, Field>> = {
  ...FIELD_OF_TENANCY,
  ...Object.fromEntries<Field>([
    ...NOTICE_REASONS.map((reason): [string, Field] => [reason, 'noticeDate']),
    ...LAST_DAY_REASONS.map((reason): [string, Field] => [reason, 'lastDay']),
  ]),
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

function Section(props: { title: string; children: ReactNode }) {
  return (
    <Stack component="section" sx={{ gap: 1.25 }}>
      <Typography variant="h4" component="h2" sx={{ fontWeight: 900 }}>
        {props.title}
      </Typography>
      {props.children}
    </Stack>
  )
}

/** The form's name for a field of the tenant at `index`. */
function tenantField<Name extends keyof TypedTenant>(
  index: number,
  name: Name,
) {
  return `tenants[${String(index)}].${name}` as `tenants[${number}].${Name}`
}

/** How each field of a tenant is checked. */
const TENANT_SCHEMAS = {
  firstName: typedFirstName,
  lastName: typedLastName,
  phone: typedTenantPhone,
  email: typedTenantEmail,
}

const pair = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 1.25,
} as const

export function TenancyForm(props: Props) {
  const { editing } = props
  // The rent the form suggests for a start: the previous tenancy's latest.
  const suggestion = (start: IsoDate) => {
    const rent = suggestedRent(
      (props.tenancies ?? []).map((t) => ({
        validFrom: t.validFrom,
        rents: t.rent,
      })),
      start,
    )
    return rent === undefined ? '' : formatAmountInput(rent)
  }
  const [alert, setAlert] = useState<AlertReason>()
  const [reasons, setReasons] = useState<Partial<Record<Field, FieldReason>>>(
    {},
  )
  // Contract made, whether it is made and the rent follow the start until the
  // user edits them.
  const madeEditedRef = useRef(editing !== undefined)
  const stateEditedRef = useRef(editing !== undefined)
  const madeAtFocusRef = useRef('')
  const rentEditedRef = useRef(false)
  // The occupants follow the number of tenants until the user edits them
  // (openspec: "Occupants and fees of a new tenancy").
  const occupantsEditedRef = useRef(false)
  const occupantsAtFocusRef = useRef('')
  // An earlier tenancy's ending (adding only, a start before today).
  const [ended, setEnded] = useState(false)
  // The previous tenancy's fees to continue (adding only), by id.
  const [copied, setCopied] = useState<readonly string[]>([])
  const [by, setBy] = useState<NoticeGiver>('tenant')
  const lastDayEditedRef = useRef(false)
  // The signed lease to store with a new tenancy (adding only).
  const [lease, setLease] = useState<File>()

  const initialContractState: ContractState =
    editing?.contractMade === null ? 'not_made' : 'made'

  const form = useForm({
    defaultValues: {
      // Among the values, so that it is always the version they were read at.
      version: props.version ?? 0,
      tenants: editing?.tenants.map(typedTenant) ?? [EMPTY_TENANT],
      contractType: editing?.contractType ?? 'open_ended',
      contractState: initialContractState,
      contractMade: editing?.contractMade
        ? formatDate(editing.contractMade)
        : '',
      validFrom: editing ? formatDate(editing.validFrom) : '',
      termEnd: editing?.termEnd ? formatDate(editing.termEnd) : '',
      rent: editing ? '' : suggestion('9999-12-31'),
      occupants: '1',
      deposit:
        editing?.deposit != null ? formatAmountInput(editing.deposit) : '',
      dueDay: editing ? String(editing.dueDay) : '',
      noticeDate: '',
      lastDay: '',
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setReasons({})
      const { rent, occupants, noticeDate, lastDay, version, ...fields } = value
      const start = parseFiDate(fields.validFrom)
      // As the form shows it: the ending for a start before today.
      const withEnding =
        ended && start !== undefined && start < (props.today ?? start)
      // The lease is prepared first: a file that can't be used stops the save
      // before anything is stored.
      let prepared: File | undefined
      // A lease is stored only for a contract made: not made, there is none yet.
      if (!editing && lease && fields.contractState === 'made') {
        try {
          prepared = await prepareUpload(lease)
        } catch (error) {
          if (error instanceof ImageProblem) {
            setReasons({ lease: `document_${error.problem}` })
            return
          }
          clientLog.error('tenancy.save_failed', {}, error)
          setAlert(failureReason(error))
          return
        }
      }
      try {
        const result = editing
          ? await updateTenancy({
              data: {
                propertyId: props.propertyId,
                tenancyId: editing.id,
                version,
                ...fields,
              },
            })
          : await createTenancy({
              data: {
                propertyId: props.propertyId,
                ...fields,
                rent,
                occupants,
                copyFeeIds: offered
                  .map((o) => o.fee.id)
                  .filter((id) => copied.includes(id)),
                ...(withEnding
                  ? {
                      ending: {
                        noticeGivenBy: waysFor(fields.contractType).includes(by)
                          ? by
                          : waysFor(fields.contractType)[0],
                        noticeDate,
                        lastDay,
                      },
                    }
                  : {}),
              },
            })
        if (result.ok) {
          // Only a new tenancy's result names its id.
          const tenancyId =
            'tenancyId' in result && typeof result.tenancyId === 'string'
              ? result.tenancyId
              : undefined
          const leaseNotSaved =
            prepared === undefined || tenancyId === undefined
              ? undefined
              : await storeLease({
                  propertyId: props.propertyId,
                  file: prepared,
                  tenancyId,
                  tenantName: tenantNames(
                    fields.tenants.map((tenant) => ({
                      firstName: tenant.firstName.trim(),
                      lastName: tenant.lastName.trim(),
                    })),
                  ),
                  date: fields.contractMade || fields.validFrom,
                })
          await props.onSaved(leaseNotSaved)
          return
        }
        const field = FIELD_OF[result.reason as FieldReason]
        if (field) {
          setReasons({ [field]: result.reason as FieldReason })
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        clientLog.error('tenancy.save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const submitting = useSelector(form.store, (s) => s.isSubmitting)
  const contractType = useSelector(form.store, (s) => s.values.contractType)
  const tenantCount = useSelector(form.store, (s) => s.values.tenants.length)
  const occupantsFollow = (tenants: number) => {
    if (!occupantsEditedRef.current) {
      form.setFieldValue('occupants', String(tenants))
    }
  }
  const start = useSelector(form.store, (s) => parseFiDate(s.values.validFrom))
  const previous = previousTenancy(props.tenancies ?? [], start, props.today)
  // The previous tenancy's fees, offered unchecked; before a start is entered,
  // those of the flat's latest tenancy.
  const offered = editing
    ? []
    : offeredFees(props.tenancies ?? [], start ?? '9999-12-31')
  const rentCents = parseDecimal(
    useSelector(form.store, (s) => s.values.rent),
    2,
  )
  const persons = Number(useSelector(form.store, (s) => s.values.occupants))
  // The warning under the deposit: more than three months of the rent.
  const depositCents = parseDecimal(
    useSelector(form.store, (s) => s.values.deposit),
    2,
  )
  const limitedRent = editing ? props.startRent : rentCents
  const overLimit =
    depositCents === undefined ||
    depositCents <= 0 ||
    limitedRent === undefined ||
    limitedRent <= 0
      ? null
      : depositOverLimit(depositCents, limitedRent)
  const monthTotal =
    rentCents === undefined
      ? undefined
      : rentCents +
        offered
          .filter((o) => copied.includes(o.fee.id))
          .reduce(
            (sum, o) =>
              sum +
              o.amount *
                (o.fee.basis === 'per_occupant' &&
                Number.isInteger(persons) &&
                persons > 0
                  ? persons
                  : 1),
            0,
          )
  const contractState = useSelector(form.store, (s) => s.values.contractState)
  const contractMade = useSelector(form.store, (s) =>
    parseFiDate(s.values.contractMade),
  )
  const termEnd = useSelector(form.store, (s) => parseFiDate(s.values.termEnd))
  const noticeDate = useSelector(form.store, (s) =>
    parseFiDate(s.values.noticeDate),
  )
  const askRent = editing === undefined
  const canEnd =
    editing === undefined &&
    start !== undefined &&
    props.today !== undefined &&
    start < props.today
  // The tenancy as entered, for the suggested last day and the hint.
  const entered =
    start === undefined
      ? undefined
      : {
          contractType,
          contractMade:
            contractState === 'not_made' ? null : (contractMade ?? start),
          validFrom: start,
          termEnd: contractType === 'fixed_term' ? (termEnd ?? null) : null,
        }
  const suggest = (way: NoticeGiver, notice: IsoDate | undefined) => {
    if (!lastDayEditedRef.current && entered) {
      form.setFieldValue('lastDay', suggestedLastDay(way, entered, notice))
    }
  }
  const way = waysFor(contractType).includes(by) ? by : waysFor(contractType)[0]
  const clear = (field: Field) => () => {
    setReasons((current) => ({ ...current, [field]: undefined }))
  }

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="tenancy-form-title"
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
            id="tenancy-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {editing ? m.tenancy_form_edit_title() : m.tenancy_form_new_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {props.address}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 2.25, px: 2.5, pt: 1.25, pb: 2.5 }}
      >
        {previous?.validTo ? (
          <Box
            sx={{
              bgcolor: 'background.paper',
              border: `1.5px dashed ${roles.line.dashed}`,
              borderRadius: `${String(radii.card)}px`,
              px: 2,
              py: 1.5,
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            {m.tenancy_form_previous({
              name: tenantNames(previous.tenants),
              date: formatDate(previous.validTo),
            })}
          </Box>
        ) : null}
        <TenantFields
          count={tenantCount}
          correcting={editing !== undefined}
          disabled={submitting}
          onAdd={() => {
            form.pushFieldValue('tenants', EMPTY_TENANT)
            occupantsFollow(tenantCount + 1)
          }}
          onRemove={(index) => {
            void form.removeFieldValue('tenants', index)
            occupantsFollow(tenantCount - 1)
          }}
          renderField={(index, name, children) => (
            <form.Field
              name={tenantField(index, name)}
              validators={{
                // The full name's length depends on both names.
                onChangeListenTo:
                  name === 'lastName'
                    ? [tenantField(index, 'firstName')]
                    : undefined,
                onChange: ({ value }: { value: string }) => {
                  const result = TENANT_SCHEMAS[name].safeParse(value)
                  if (!result.success) {
                    return result.error.issues[0].message
                  }
                  return name === 'lastName' &&
                    tenantNameTooLong(
                      form.getFieldValue(tenantField(index, 'firstName')),
                      value,
                    )
                    ? ('tenant_name_too_long' satisfies FieldReason)
                    : undefined
                },
              }}
            >
              {children}
            </form.Field>
          )}
        />
        <Section title={m.tenancy_contract()}>
          <form.Field name="contractType">
            {(field) => (
              <ChoiceField
                field={field}
                label={m.tenancy_form_contract_type()}
                choices={(['open_ended', 'fixed_term'] as const).map(
                  (value) => ({
                    value,
                    label: contractShortLabel[value](),
                  }),
                )}
              />
            )}
          </form.Field>
          <form.Field
            name="validFrom"
            validators={{ onChange: typedDate }}
            listeners={{
              onChange: ({ value }) => {
                clear('validFrom')()
                if (!madeEditedRef.current) {
                  form.setFieldValue('contractMade', value)
                }
                const start = parseFiDate(value)
                // A coming tenancy's contract is usually still to be made.
                if (!stateEditedRef.current) {
                  form.setFieldValue(
                    'contractState',
                    start !== undefined &&
                      props.today !== undefined &&
                      start > props.today
                      ? 'not_made'
                      : 'made',
                  )
                }
                if (!editing && !rentEditedRef.current && start !== undefined) {
                  form.setFieldValue('rent', suggestion(start))
                }
              },
            }}
          >
            {(field) => (
              <TextField
                field={field}
                reason={reasons.validFrom}
                label={m.tenancy_form_start()}
                placeholder={m.date_placeholder()}
              />
            )}
          </form.Field>
          {contractType === 'fixed_term' ? (
            <form.Field
              name="termEnd"
              validators={{
                onChange: ({ value }) =>
                  parseFiDate(value) === undefined
                    ? ('tenancy_end_before_start' satisfies FieldReason)
                    : undefined,
              }}
              listeners={{ onChange: clear('termEnd') }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={reasons.termEnd}
                  label={m.tenancy_form_term_end()}
                  placeholder={m.date_placeholder()}
                />
              )}
            </form.Field>
          ) : null}
          <form.Field
            name="contractState"
            listeners={{
              // Only a click blurs the choice: the start's own changes don't.
              onBlur: () => {
                stateEditedRef.current = true
              },
            }}
          >
            {(field) => (
              <ChoiceField
                field={field}
                label={m.tenancy_form_contract_state()}
                choices={(['not_made', 'made'] as const).map((value) => ({
                  value,
                  label:
                    value === 'made'
                      ? m.tenancy_form_contract_made()
                      : m.tenancy_form_contract_not_made(),
                }))}
              />
            )}
          </form.Field>
          {contractState === 'made' ? (
            <>
              <form.Field
                name="contractMade"
                validators={{ onChange: typedDate }}
                listeners={{
                  onChange: () => {
                    clear('contractMade')()
                  },
                  onBlur: ({ value }) => {
                    madeEditedRef.current = true
                    // A date typed here says the contract is made.
                    if (value !== madeAtFocusRef.current) {
                      stateEditedRef.current = true
                    }
                  },
                }}
              >
                {(field) => (
                  <TextField
                    field={field}
                    reason={reasons.contractMade}
                    label={m.tenancy_contract_made()}
                    placeholder={m.date_placeholder()}
                    onFocus={() => {
                      madeEditedRef.current = true
                      madeAtFocusRef.current = field.state.value
                    }}
                  />
                )}
              </form.Field>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: -0.75 }}
              >
                {m.tenancy_form_made_hint()}
              </Typography>
            </>
          ) : null}
          <Box sx={pair}>
            {askRent ? (
              <form.Field
                name="rent"
                validators={{ onChange: typedAmount }}
                listeners={{
                  onChange: () => {
                    clear('rent')()
                  },
                }}
              >
                {(field) => (
                  <TextField
                    field={field}
                    reason={reasons.rent}
                    label={m.tenancy_form_rent()}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    onFocus={() => {
                      rentEditedRef.current = true
                    }}
                  />
                )}
              </form.Field>
            ) : null}
            {askRent ? (
              <form.Field
                name="occupants"
                validators={{ onChange: typedOccupants }}
                listeners={{
                  onChange: clear('occupants'),
                  onBlur: ({ value }) => {
                    if (value !== occupantsAtFocusRef.current) {
                      occupantsEditedRef.current = true
                    }
                  },
                }}
              >
                {(field) => (
                  <TextField
                    field={field}
                    reason={reasons.occupants}
                    label={m.tenancy_form_occupants()}
                    slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                    onFocus={() => {
                      occupantsAtFocusRef.current = field.state.value
                    }}
                  />
                )}
              </form.Field>
            ) : null}
            <form.Field
              name="dueDay"
              validators={{ onChange: typedDueDay }}
              listeners={{ onChange: clear('dueDay') }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={reasons.dueDay}
                  label={m.tenancy_due_day()}
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                />
              )}
            </form.Field>
          </Box>
          <form.Field
            name="deposit"
            validators={{ onChange: typedDeposit }}
            listeners={{ onChange: clear('deposit') }}
          >
            {(field) => (
              <TextField
                field={field}
                reason={reasons.deposit}
                label={m.tenancy_form_deposit()}
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              />
            )}
          </form.Field>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: -0.75 }}
            role={overLimit === null ? undefined : 'status'}
          >
            {overLimit === null
              ? m.tenancy_form_deposit_hint()
              : m.tenancy_form_deposit_over_limit({
                  amount: formatMoney(overLimit),
                })}
          </Typography>
          {editing ? (props.depositReturn ?? null) : null}
          {editing ? (
            (props.rentChange ?? null)
          ) : (
            <Typography variant="body2" color="text.secondary">
              {m.tenancy_form_rent_hint()}
            </Typography>
          )}
        </Section>
        {!editing && offered.length > 0 ? (
          <Section title={m.tenancy_fees_title()}>
            <Typography variant="body2" color="text.secondary">
              {m.tenancy_form_fees_note()}
            </Typography>
            {offered.map(({ fee, amount }) => (
              <FormControlLabel
                key={fee.id}
                control={
                  <Checkbox
                    checked={copied.includes(fee.id)}
                    onChange={(e) => {
                      const { checked } = e.target
                      setCopied((current) =>
                        checked
                          ? [...current, fee.id]
                          : current.filter((id) => id !== fee.id),
                      )
                    }}
                  />
                }
                label={`${chargeName(fee)} · ${
                  fee.basis === 'per_occupant'
                    ? m.tenancy_form_fee_per_occupant({
                        amount: formatMoney(amount),
                      })
                    : formatMoney(amount)
                }`}
                sx={{ minHeight: 44 }}
              />
            ))}
          </Section>
        ) : null}
        {!editing && monthTotal !== undefined ? (
          <Stack
            role="status"
            direction="row"
            sx={{ justifyContent: 'space-between', gap: 1.5 }}
          >
            <Typography variant="body2" sx={{ fontWeight: 800 }}>
              {m.tenancy_fees_total()}
            </Typography>
            <Typography sx={{ fontWeight: 900 }}>
              {formatMoney(monthTotal)}
            </Typography>
          </Stack>
        ) : null}
        {canEnd && entered ? (
          <Section title={m.tenancy_form_ending()}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={ended}
                  onChange={(e) => {
                    setEnded(e.target.checked)
                    if (e.target.checked) {
                      suggest(way, noticeDate)
                    }
                  }}
                />
              }
              label={m.tenancy_form_ended()}
              sx={{ minHeight: 44 }}
            />
            {ended ? (
              <>
                <EndingWayPicker
                  id="tenancy-ending-way"
                  contractType={contractType}
                  value={way}
                  onChange={(chosen) => {
                    setBy(chosen)
                    clear('lastDay')()
                    suggest(chosen, noticeDate)
                  }}
                />
                <Box sx={pair}>
                  <form.Field
                    name="noticeDate"
                    validators={{ onChange: typedDate }}
                    listeners={{
                      onChange: ({ value }) => {
                        clear('noticeDate')()
                        suggest(way, parseFiDate(value))
                      },
                    }}
                  >
                    {(field) => (
                      <TextField
                        field={field}
                        reason={reasons.noticeDate}
                        label={noticeDateLabel(way)}
                        placeholder={m.date_placeholder()}
                      />
                    )}
                  </form.Field>
                  <form.Field
                    name="lastDay"
                    validators={{ onChange: typedDate }}
                    listeners={{ onChange: clear('lastDay') }}
                  >
                    {(field) => (
                      <TextField
                        field={field}
                        reason={reasons.lastDay}
                        label={m.tenancy_last_day()}
                        placeholder={m.date_placeholder()}
                        onFocus={() => {
                          lastDayEditedRef.current = true
                        }}
                      />
                    )}
                  </form.Field>
                </Box>
                <EndingHint text={hintFor(way, entered, noticeDate)} />
              </>
            ) : null}
          </Section>
        ) : null}
        {editing || contractState !== 'made' ? null : (
          <Section title={m.tenancy_form_lease()}>
            <Typography variant="body2" color="text.secondary">
              {m.tenancy_form_lease_note()}
            </Typography>
            <Alert severity="warning">{m.documents_lease_warning()}</Alert>
            <FileField
              title={m.documents_file()}
              file={lease}
              reason={reasons.lease}
              submitting={submitting}
              onChoose={(chosen) => {
                setLease(chosen)
                // A signed lease says the contract is made.
                stateEditedRef.current = true
                clear('lease')()
              }}
              onRemove={() => {
                setLease(undefined)
              }}
              labels={{
                attach: m.documents_attach(),
                hint: m.documents_attach_hint(),
                saving: m.documents_saving(),
                remove: m.documents_remove_file(),
                replace: m.documents_attach(),
              }}
            />
          </Section>
        )}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {editing && props.onRemove ? (
          <Button
            variant="text"
            color="error"
            onClick={props.onRemove}
            sx={{ alignSelf: 'center', minHeight: 44 }}
          >
            {m.tenancy_remove()}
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
              sx={{ minHeight: 56 }}
            >
              {editing ? m.tenancy_form_save_edit() : m.tenancy_form_save_new()}
            </Button>
          )}
        </form.Subscribe>
      </Box>
    </Page>
  )
}
