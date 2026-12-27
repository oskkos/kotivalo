// Logging an income or an expense (Design canvas: "Uusi kirjaus", "· kuitti
// liitetty", "· tallennetaan", "· virheet"): the type, amount, category with
// its tax hint, date, note and an optional receipt, sent together as form
// data (openspec: transactions, "Logging an entry", "Attaching a receipt").
// Opened from a flat's Entries page the flat is fixed; from the bottom bar
// the user picks one of the flats they own.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import FormHelperText from '@mui/material/FormHelperText'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useId, useRef, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { ChoiceField } from '#/components/form/ChoiceField'
import { TextField } from '#/components/form/TextField'
import type { Property } from '#/features/properties/property'
import { clientLog } from '#/lib/client-log'
import { parseFiDate, type IsoDate } from '#/lib/dates'
import { formatAmountInput, formatDate } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import { ImageProblem, isUploadType, prepareUpload } from '#/lib/resize-image'
import { reasonText, type AlertReason, type FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import {
  IMPROVEMENT_DEDUCTIONS,
  type TransactionCategory,
} from '#/server/db/schema'
import { layout } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { CATEGORIES, categoriesOf } from './categories'
import { DeleteDialog } from './DeleteDialog'
import { ReceiptPicture } from './ReceiptPicture'
import { createTransaction, updateTransaction } from './functions'
import { deductionOf } from './deduction'
import { categoryLabel, deductionLabel } from './labels'
import type { TransactionDetails } from './transaction.repository.server'
import { typedNote, typedTransactionAmount } from './schemas'
import { Page } from '#/components/Page'
import { CheckMark } from '#/components/CheckMark'
import {
  applySuggestion,
  type PrefilledField,
} from '#/features/receipt-reading/prefill'
import { setReceiptReading } from '#/features/receipt-reading/functions'
import {
  readingChoice,
  readingField,
} from '#/features/receipt-reading/reading-glow'
import {
  ReceiptCard,
  type ReadingMode,
} from '#/features/receipt-reading/ReceiptCard'
import type { Suggestion } from '#/features/receipt-reading/suggestion'
import { useReceiptReading } from '#/features/receipt-reading/useReceiptReading'

interface Props {
  /** The flats the entry can be for; one means it's fixed. */
  flats: readonly Property[]
  /** The flat chosen at first. */
  initialFlatId: string
  /** Whether the user may pick the flat (opened from the bottom bar). */
  pickFlat: boolean
  today: IsoDate
  /** After saving: reload and go to the flat's entries for that year. */
  onSaved: (saved: {
    propertyId: string
    date: IsoDate
    category: TransactionCategory
  }) => Promise<void>
  onClose: () => void
  /** The entry being edited; without it the form logs a new one. */
  editing?: TransactionDetails
  /** After deleting the edited entry. */
  onDeleted?: () => Promise<void>
  /**
   * Reading receipts is on (openspec: receipt-reading): the ids of the flats
   * it is done for. Without it, or for an edited entry, the card says nothing
   * about reading.
   */
  receiptReading?: {
    readable: readonly string[]
    /** The user's choice to have their receipts read. */
    on: boolean
  }
}

export const CATEGORY_HINTS: Record<TransactionCategory, () => string> = {
  tenant_water_charge: () => m.transactions_hint_tenant_water_charge(),
  other_income: () => m.transactions_hint_other_income(),
  annual_repair: () => m.transactions_hint_annual_repair(),
  improvement: () => m.transactions_hint_improvement(),
  water_charge: () => m.transactions_hint_water_charge(),
  insurance: () => m.transactions_hint_insurance(),
  other_expense: () => m.transactions_hint_other_expense(),
}

/** Whether the category is taxable, deductible or deducted later. */
function taxTreatment(category: TransactionCategory): string {
  const { type, row } = CATEGORIES[category]
  if (type === 'income') {
    return m.transactions_hint_taxable()
  }
  return row ? m.transactions_hint_deductible() : m.transactions_not_deducted()
}

const FIELD_OF: Partial<Record<FieldReason, FieldName>> = {
  transaction_amount_invalid: 'amount',
  transaction_category_invalid: 'category',
  transaction_improvement_deduction_invalid: 'improvementDeduction',
  date_invalid: 'date',
  transaction_date_in_future: 'date',
  transaction_date_before_ownership: 'date',
  transaction_note_too_long: 'note',
  receipt_unsupported_type: 'receipt',
  receipt_too_large: 'receipt',
  receipt_unreadable: 'receipt',
}

type FieldName =
  'amount' | 'category' | 'improvementDeduction' | 'date' | 'note' | 'receipt'

function Icon(props: { path: string; size?: number; width?: number }) {
  const size = props.size ?? 22
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={props.width ?? 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={props.path} />
    </svg>
  )
}

const CLOSE = 'M6 6 L18 18 M18 6 L6 18'
const CHECK = 'M5 12 L10 17 L19 7'
const CLOCK = 'M12 7 V12 L15 14 M21 12 A9 9 0 1 1 3 12 A9 9 0 1 1 21 12'
const CHEVRON = 'M9 5 L16 12 L9 19'

function FieldReasonText(props: {
  id: string
  reason: FieldReason | undefined
}) {
  return props.reason === undefined ? null : (
    <FormHelperText id={props.id} error>
      {reasonText(props.reason).text}
    </FormHelperText>
  )
}

/** The flat choice in a dialog: the owned flats, by street address. */
function FlatPicker(props: {
  flats: readonly Property[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const current = props.flats.find((flat) => flat.id === props.value)
  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
        }}
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1.5,
          minHeight: 52,
          px: 2,
          borderBottom: `1px solid ${roles.line.divider}`,
          width: '100%',
          fontFamily: 'inherit',
        }}
      >
        <Typography
          variant="body2"
          sx={{ fontWeight: 700, color: 'text.secondary' }}
        >
          {m.transactions_flat()}
        </Typography>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
          <Typography sx={{ fontWeight: 800 }}>
            {current?.streetAddress}
          </Typography>
          <Icon path={CHEVRON} size={18} />
        </Stack>
      </ButtonBase>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        aria-labelledby={titleId}
        fullWidth
      >
        <DialogTitle id={titleId} sx={{ fontSize: 20, fontWeight: 900 }}>
          {m.transactions_choose_flat()}
        </DialogTitle>
        <Stack
          role="radiogroup"
          aria-labelledby={titleId}
          sx={{ px: 2, pb: 1 }}
        >
          {props.flats.map((flat) => {
            const checked = flat.id === props.value
            return (
              <ButtonBase
                key={flat.id}
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  props.onChange(flat.id)
                  setOpen(false)
                }}
                sx={{
                  justifyContent: 'flex-start',
                  gap: 1.5,
                  minHeight: 56,
                  px: 1,
                  borderRadius: `${String(radii.input)}px`,
                  fontFamily: 'inherit',
                }}
              >
                <Box
                  sx={{
                    width: 22,
                    height: 22,
                    borderRadius: '11px',
                    border: `2px solid ${roles.text.primary}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {checked ? (
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '5px',
                        bgcolor: roles.text.primary,
                      }}
                    />
                  ) : null}
                </Box>
                <Stack sx={{ alignItems: 'flex-start' }}>
                  <Typography sx={{ fontWeight: 900 }}>
                    {flat.streetAddress}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {flat.city}
                  </Typography>
                </Stack>
              </ButtonBase>
            )
          })}
        </Stack>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ px: 3, pb: 3 }}
        >
          {m.transactions_choose_flat_note()}
        </Typography>
      </Dialog>
    </>
  )
}

export function TransactionForm(props: Props) {
  const [flatId, setFlatId] = useState(props.initialFlatId)
  const editing = props.editing
  const [receipt, setReceipt] = useState<File>()
  // The edited entry's own receipt, until it is removed or replaced.
  const [kept, setKept] = useState(editing?.receipt ?? null)
  const [deleting, setDeleting] = useState(false)
  const [reasons, setReasons] = useState<
    Partial<Record<FieldName, FieldReason>>
  >({})
  const [alert, setAlert] = useState<AlertReason>()
  const categoryId = useId()
  const flat = props.flats.find((candidate) => candidate.id === flatId)

  // Reading the receipt (openspec: receipt-reading). `changed` holds the
  // fields the user has changed since the form opened, so a reading never
  // overwrites them; `prefilling` tells a reading's own writes from the
  // user's; `filled` is what is marked *Kuitista*, until the user changes it.
  const changedRef = useRef(new Set<PrefilledField>())
  // The same for rendering: a field the user changed doesn't glow.
  const [changed, setChanged] = useState<ReadonlySet<PrefilledField>>(
    () => new Set(),
  )
  const [readingOn, setReadingOn] = useState(props.receiptReading?.on ?? true)
  // The latest choice being stored; answers whether the server may read.
  const choiceStoredRef = useRef(Promise.resolve(true))
  const prefillingRef = useRef(false)
  const [filled, setFilled] = useState<ReadonlySet<PrefilledField>>(
    () => new Set(),
  )
  const prefilledRef = useRef<{
    kind: Suggestion['kind']
    values: Partial<Record<PrefilledField, string>>
  }>(undefined)
  const reading = useReceiptReading({
    propertyId: flatId,
    onSuggestion: (suggestion) => {
      fillIn(suggestion)
    },
  })

  /** The user changed a field: it is theirs now, and its mark goes. */
  const touched = (field: PrefilledField) => {
    if (prefillingRef.current) {
      return
    }
    changedRef.current.add(field)
    setChanged((current) =>
      current.has(field) ? current : new Set([...current, field]),
    )
    setFilled((current) => {
      if (!current.has(field)) {
        return current
      }
      const next = new Set(current)
      next.delete(field)
      return next
    })
  }

  const clearReason = (name: FieldName) => {
    setReasons((current) => ({ ...current, [name]: undefined }))
  }

  const form = useForm({
    defaultValues: {
      type: editing?.type ?? 'expense',
      category: editing?.category ?? 'annual_repair',
      // A new improvement starts on the ten-year deduction (#120); an edited
      // one on its own choice. Sent only for an improvement.
      improvementDeduction: (editing && deductionOf(editing)) ?? 'ten_year',
      amount: editing ? formatAmountInput(editing.amount) : '',
      date: formatDate(editing?.date ?? props.today),
      note: editing?.note ?? '',
    },
    onSubmit: async ({ value }) => {
      // The reading of the file doesn't wait for, and doesn't follow, the save.
      reading.drop()
      setAlert(undefined)
      setReasons({})
      const date = parseFiDate(value.date)
      // The server checks the ownership start too; the form knows today.
      const dateProblem =
        date === undefined
          ? 'date_invalid'
          : date > props.today
            ? 'transaction_date_in_future'
            : undefined
      if (dateProblem) {
        setReasons({ date: dateProblem })
        return
      }
      const data = new FormData()
      data.set('propertyId', flatId)
      data.set('type', value.type)
      data.set('category', value.category)
      if (value.category === 'improvement') {
        data.set('improvementDeduction', value.improvementDeduction)
      }
      data.set('amount', value.amount)
      data.set('date', value.date)
      data.set('note', value.note)
      try {
        if (receipt) {
          data.set('receipt', await prepareUpload(receipt))
        }
        if (editing) {
          data.set('transactionId', editing.id)
          data.set(
            'receiptAction',
            receipt ? 'replace' : editing.receipt && !kept ? 'remove' : 'keep',
          )
        }
        const result = editing
          ? await updateTransaction({ data })
          : await createTransaction({ data })
        if (result.ok) {
          logReviewed(value)
          await props.onSaved({
            propertyId: flatId,
            date: date ?? props.today,
            category: value.category,
          })
          return
        }
        const field = FIELD_OF[result.reason as FieldReason]
        if (field) {
          setReasons({ [field]: result.reason })
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        if (error instanceof ImageProblem) {
          setReasons({ receipt: `receipt_${error.problem}` })
          return
        }
        clientLog.error('transaction.save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  /** Puts a reading's suggestion into the fields the user hasn't changed. */
  function fillIn(suggestion: Suggestion) {
    const { values, filled: newlyFilled } = applySuggestion(
      form.state.values,
      changedRef.current,
      suggestion,
    )
    prefillingRef.current = true
    try {
      if (newlyFilled.has('amount')) {
        form.setFieldValue('amount', values.amount)
      }
      if (newlyFilled.has('category')) {
        form.setFieldValue('category', values.category)
      }
      if (newlyFilled.has('date')) {
        form.setFieldValue('date', values.date)
      }
      if (newlyFilled.has('note')) {
        form.setFieldValue('note', values.note)
      }
    } finally {
      prefillingRef.current = false
    }
    const snapshot: Partial<Record<PrefilledField, string>> = {
      ...prefilledRef.current?.values,
    }
    for (const field of newlyFilled) {
      snapshot[field] = values[field]
    }
    prefilledRef.current = { kind: suggestion.kind, values: snapshot }
    setFilled((current) => new Set([...current, ...newlyFilled]))
  }

  /**
   * What the user did with a reading, counts only: how many fields it filled
   * in and how many of them were changed before saving, so production shows
   * how often the model is corrected (design decision 8).
   */
  function logReviewed(saved: Record<PrefilledField, string>) {
    const snapshot = prefilledRef.current
    if (!snapshot) {
      return
    }
    const fields = Object.entries(snapshot.values) as [PrefilledField, string][]
    clientLog.info('receipt_reading.reviewed', {
      kind: snapshot.kind,
      filled: fields.length,
      changed: fields.filter(([field, value]) => saved[field] !== value).length,
    })
  }

  /**
   * Drops the reading with its marks and its snapshot, when its file is no
   * longer the entry's. The values it filled in stay, unmarked.
   */
  function forgetReading() {
    reading.drop()
    setFilled(new Set())
    prefilledRef.current = undefined
  }

  /**
   * Stores the choice after the ones made before it, so the last one stays,
   * and answers whether the server may read. When the latest choice can't be
   * stored, the form says so and the switch is off: a receipt is never sent
   * after reading was turned off, and the server would refuse one if turning
   * it on wasn't stored.
   */
  function storeChoice(on: boolean): Promise<boolean> {
    const stored: Promise<boolean> = choiceStoredRef.current.then(async () => {
      try {
        await setReceiptReading({ data: { on } })
        return on
      } catch (error) {
        clientLog.error('receipt_reading.setting_failed', {}, error)
        if (choiceStoredRef.current === stored) {
          setReadingOn(false)
          setAlert(failureReason(error))
        }
        return false
      }
    })
    choiceStoredRef.current = stored
    return stored
  }

  /** Turns reading off or on, for the account. */
  function turnReading(on: boolean) {
    setReadingOn(on)
    setAlert(undefined)
    const stored = storeChoice(on)
    if (!on) {
      // The reading in flight; what was already filled in stays marked.
      if (readingStatus.name === 'reading') {
        reading.drop()
      }
    } else if (receipt && !reading.hasRead(receipt)) {
      void reading.read(receipt, stored)
    }
  }

  const type = useSelector(form.store, (s) => s.values.type)
  const category = useSelector(form.store, (s) => s.values.category)
  const submitting = useSelector(form.store, (s) => s.isSubmitting)
  const income = type === 'income'
  // A file that can't be uploaded has no picture; saving tells why.
  const withReceipt = receipt ? isUploadType(receipt) : kept !== null
  const readingMode: ReadingMode =
    props.receiptReading === undefined || editing || income
      ? 'off'
      : props.receiptReading.readable.includes(flatId)
        ? 'reads'
        : 'plus'
  const readingStatus = reading.status
  /** The reading in flight may fill the field in. */
  const glowing = (field: PrefilledField) =>
    readingStatus.name === 'reading' && !changed.has(field)
  const marked = (field: PrefilledField) =>
    filled.has(field) ? m.receipt_reading_mark() : undefined
  // An invoice doesn't show the day it was paid, which is the entry's date.
  const dateHint =
    readingStatus.name === 'done' && readingStatus.kind === 'invoice'
      ? m.receipt_reading_invoice_date()
      : marked('date')

  return (
    <Page
      // Beside its receipt the form is two columns from `lg` (openspec:
      // transactions, "The receipt beside the entry form on wide screens").
      width={withReceipt ? 'wide' : 'form'}
      sx={
        withReceipt
          ? {
              maxWidth: {
                xs: layout.column.form,
                lg: layout.column.wide,
              },
              display: { lg: 'grid' },
              gridTemplateColumns: {
                lg: 'minmax(0, 1fr) minmax(0, 1fr)',
              },
              gridTemplateRows: { lg: 'auto auto 1fr' },
              columnGap: { lg: 2.5 },
            }
          : undefined
      }
      component="form"
      noValidate
      aria-labelledby="transaction-form-title"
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
          gridColumn: '1 / -1',
        }}
      >
        <IconButton aria-label={m.transactions_close()} onClick={props.onClose}>
          <Icon path={CLOSE} width={2.6} />
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            id="transaction-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18 }}
          >
            {editing ? m.transactions_edit_title() : m.transactions_new()}
          </Typography>
          {props.pickFlat ? null : (
            <Typography variant="body2" color="text.secondary" noWrap>
              {flat?.streetAddress}
            </Typography>
          )}
        </Stack>
      </Box>
      {withReceipt ? (
        <Box sx={{ gridRow: '2 / span 2', pl: 2.5, pt: 1, minWidth: 0 }}>
          <ReceiptPicture file={receipt} kept={kept} />
        </Box>
      ) : null}
      <Stack
        component="main"
        sx={{
          flex: 1,
          gap: 1.75,
          px: 2.5,
          pt: 1,
          pb: 2.5,
          minWidth: 0,
          gridColumn: 2,
          pl: { lg: withReceipt ? 0 : 2.5 },
        }}
      >
        <form.Field name="type">
          {(field) => (
            <Box
              role="group"
              aria-label={m.transactions_type()}
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 0.5,
                bgcolor: roles.tint.sand,
                borderRadius: 999,
                p: 0.5,
              }}
            >
              {(['income', 'expense'] as const).map((option) => {
                const pressed = field.state.value === option
                return (
                  <Button
                    key={option}
                    type="button"
                    aria-pressed={pressed}
                    startIcon={pressed ? <CheckMark /> : undefined}
                    disabled={submitting}
                    onClick={() => {
                      // Pressing the chosen type again changes nothing.
                      if (pressed) {
                        return
                      }
                      if (option === 'income') {
                        // An income isn't read.
                        forgetReading()
                      }
                      field.handleChange(option)
                      form.setFieldValue(
                        'category',
                        categoriesOf(option)[0] ?? 'other_expense',
                      )
                      clearReason('category')
                    }}
                    sx={{
                      minHeight: 44,
                      borderRadius: 999,
                      fontSize: 15,
                      fontWeight: 900,
                      color: pressed
                        ? roles.accent.contrastText
                        : 'text.primary',
                      bgcolor: pressed ? roles.accent.main : 'transparent',
                      '&:hover': {
                        bgcolor: pressed ? roles.accent.main : roles.line.card,
                      },
                    }}
                  >
                    {option === 'income'
                      ? m.transactions_type_income()
                      : m.transactions_type_expense()}
                  </Button>
                )
              })}
            </Box>
          )}
        </form.Field>
        <ReceiptCard
          mode={readingMode}
          on={readingOn}
          onTurn={turnReading}
          status={readingStatus}
          propertyId={flatId}
          title={m.transactions_receipt()}
          file={receipt}
          kept={kept}
          reason={reasons.receipt}
          submitting={submitting}
          onChoose={(chosen) => {
            setReceipt(chosen)
            clearReason('receipt')
            forgetReading()
            if (readingMode === 'reads' && readingOn) {
              void reading.read(chosen, choiceStoredRef.current)
            }
          }}
          onRemove={() => {
            setReceipt(undefined)
            forgetReading()
          }}
          onRemoveKept={() => {
            setKept(null)
          }}
          labels={{
            attach: m.transactions_attach(),
            hint: m.transactions_attach_hint(),
            saving: m.transactions_saving(),
            remove: m.transactions_remove_receipt(),
            replace: m.transactions_replace_receipt(),
          }}
        />
        <form.Field
          name="amount"
          validators={{ onChange: typedTransactionAmount }}
          listeners={{
            onChange: () => {
              clearReason('amount')
              touched('amount')
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={reasons.amount}
              hint={marked('amount')}
              sx={glowing('amount') ? readingField : undefined}
              label={m.transactions_amount()}
              placeholder={m.transactions_amount_placeholder()}
              slotProps={{
                htmlInput: {
                  inputMode: 'decimal',
                  style: { fontSize: 28, fontWeight: 900 },
                },
                input: {
                  endAdornment: (
                    <Typography sx={{ fontSize: 24, fontWeight: 900 }}>
                      €
                    </Typography>
                  ),
                },
              }}
            />
          )}
        </form.Field>
        <Stack
          role="group"
          aria-labelledby={categoryId}
          aria-describedby={
            reasons.category ? `${categoryId}-reason` : undefined
          }
          sx={{ gap: 1 }}
        >
          <Typography
            id={categoryId}
            variant="h4"
            component="h2"
            sx={{ fontSize: 14, fontWeight: 900 }}
          >
            {m.transactions_category()}
          </Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {categoriesOf(type).map((option) => {
              const pressed = option === category
              return (
                <Button
                  key={option}
                  type="button"
                  variant="outlined"
                  aria-pressed={pressed}
                  disabled={submitting}
                  onClick={() => {
                    form.setFieldValue('category', option)
                    clearReason('category')
                    touched('category')
                  }}
                  sx={{
                    minHeight: 44,
                    borderRadius: 999,
                    px: 2,
                    fontSize: 14,
                    fontWeight: 800,
                    ...(pressed
                      ? {
                          bgcolor: 'primary.main',
                          borderColor: 'primary.main',
                          color: 'primary.contrastText',
                          '&:hover': { bgcolor: 'primary.main' },
                          ...(glowing('category') ? readingChoice : {}),
                        }
                      : {}),
                  }}
                >
                  {categoryLabel[option]()}
                </Button>
              )
            })}
          </Stack>
          <FieldReasonText
            id={`${categoryId}-reason`}
            reason={reasons.category}
          />
          {filled.has('category') ? (
            <Typography variant="body2" color="text.secondary">
              {m.receipt_reading_mark()}
            </Typography>
          ) : null}
          {readingStatus.name === 'done' && readingStatus.categoryMissing ? (
            <Typography variant="body2" color="text.secondary">
              {m.receipt_reading_no_category()}
            </Typography>
          ) : null}
        </Stack>
        <Stack
          role="status"
          sx={{
            gap: 0.75,
            bgcolor: roles.tint.yellow,
            borderRadius: `${String(radii.tile)}px`,
            px: 1.75,
            py: 1.5,
          }}
        >
          <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
            <Icon
              path={CATEGORIES[category].row ? CHECK : CLOCK}
              size={16}
              width={CATEGORIES[category].row ? 3 : 2}
            />
            <Typography sx={{ fontSize: 13, fontWeight: 900 }}>
              {taxTreatment(category)}
            </Typography>
          </Stack>
          <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.4 }}>
            {CATEGORY_HINTS[category]()}
          </Typography>
        </Stack>
        {category === 'improvement' ? (
          <Stack sx={{ gap: 0.75 }}>
            <form.Field
              name="improvementDeduction"
              listeners={{
                onChange: () => {
                  clearReason('improvementDeduction')
                },
              }}
            >
              {(field) => (
                <ChoiceField
                  field={field}
                  label={m.transactions_deduction()}
                  reason={reasons.improvementDeduction}
                  stacked
                  choices={IMPROVEMENT_DEDUCTIONS.map((value) => ({
                    value,
                    label: deductionLabel[value](),
                  }))}
                />
              )}
            </form.Field>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ lineHeight: 1.4 }}
            >
              {m.transactions_deduction_hint()}
            </Typography>
          </Stack>
        ) : null}
        <Stack
          sx={{
            bgcolor: 'background.paper',
            border: `1px solid ${roles.line.card}`,
            borderRadius: `${String(radii.card)}px`,
            overflow: 'hidden',
          }}
        >
          {props.pickFlat ? (
            <FlatPicker
              flats={props.flats}
              value={flatId}
              onChange={setFlatId}
            />
          ) : null}
          <Stack sx={{ gap: 1.5, p: 2 }}>
            <form.Field
              name="date"
              listeners={{
                onChange: () => {
                  clearReason('date')
                  touched('date')
                },
              }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={reasons.date}
                  hint={dateHint}
                  sx={glowing('date') ? readingField : undefined}
                  label={m.transactions_date()}
                  placeholder={m.date_placeholder()}
                />
              )}
            </form.Field>
            <form.Field
              name="note"
              validators={{ onChange: typedNote }}
              listeners={{
                onChange: () => {
                  clearReason('note')
                  touched('note')
                },
              }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={reasons.note}
                  hint={marked('note')}
                  sx={glowing('note') ? readingField : undefined}
                  label={m.transactions_note()}
                  placeholder={m.transactions_note_placeholder()}
                />
              )}
            </form.Field>
          </Stack>
        </Stack>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {editing ? (
          <Button
            variant="text"
            color="error"
            disabled={submitting}
            onClick={() => {
              setDeleting(true)
            }}
            sx={{ alignSelf: 'flex-start' }}
          >
            {m.transactions_delete()}
          </Button>
        ) : null}
      </Stack>
      <Box
        component="footer"
        sx={{
          position: 'sticky',
          bottom: 0,
          gridColumn: 2,
          // In the receipt's grid the bar keeps its own height; alone in the
          // form's column it must stretch, or the button shrinks.
          alignSelf: { lg: withReceipt ? 'end' : 'auto' },
          // Above the text fields' labels, which MUI lifts to 1.
          zIndex: 2,
          bgcolor: 'background.default',
          px: 2.5,
          pl: { lg: withReceipt ? 0 : 2.5 },
          pt: 1.5,
          pb: 3.5,
          borderTop: `1px solid ${roles.line.card}`,
        }}
      >
        <Button
          type="submit"
          fullWidth
          loading={submitting}
          sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {editing
            ? m.transactions_save_changes()
            : income
              ? m.transactions_save_income()
              : m.transactions_save_expense()}
        </Button>
      </Box>
      {editing ? (
        <DeleteDialog
          open={deleting}
          entry={editing}
          onClose={() => {
            setDeleting(false)
          }}
          onDeleted={props.onDeleted ?? (() => Promise.resolve())}
        />
      ) : null}
    </Page>
  )
}
