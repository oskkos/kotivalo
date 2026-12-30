// Adding, editing and removing a tenancy's rent increase terms (openspec:
// rent-increases, "Setting rent increase terms"): the review month, the first
// year and the method with its values. For the index, the point figure and the
// reference rent follow the reference month until the owner edits them, and
// Statistics Finland's figure is shown beside a differing one.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useRef, useState } from 'react'
import { ChoiceField } from '#/components/form/ChoiceField'
import { MonthField } from '#/components/form/MonthField'
import { TextField } from '#/components/form/TextField'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { periodOn, type Period } from '#/features/recurring-amounts/periods'
import { UndoDialog } from '#/features/recurring-amounts/UndoDialog'
import { clientLog } from '#/lib/client-log'
import type { IsoDate } from '#/lib/dates'
import { parseDecimal } from '#/lib/decimal'
import {
  formatAmountInput,
  formatMonthName,
  formatPercentNumber,
} from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { tenantNames } from '#/lib/tenant-names'
import type { Tenant } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { removeRentIncreaseTerms, setRentIncreaseTerms } from './functions'
import {
  emptyTypedTerms,
  FIRST_INDEX_MONTH,
  rentIncreaseTermsInput,
  type TypedTerms,
} from './schemas'
import type { MonthFigure } from './suggestion'
import type { RentIncreaseTerms } from './terms'

interface Props {
  propertyId: string
  address: string
  tenancy: { id: string; validFrom: IsoDate; tenants: readonly Tenant[] }
  /** The tenancy's rent periods, oldest first. */
  rents: readonly Period<number>[]
  /** The stored terms; null when adding. */
  terms: RentIncreaseTerms | null
  /** Every index figure kept; null when they could not be read. */
  figures: readonly MonthFigure[] | null
  today: IsoDate
  /** After saving or removing: reload and go back to the tenancy's page. */
  onDone: () => Promise<void>
  onClose: () => void
}

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1))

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

/** The form's fields for the stored terms, or an addition's defaults. */
function defaults(terms: RentIncreaseTerms | null, start: IsoDate): TypedTerms {
  if (terms === null) {
    return {
      ...emptyTypedTerms,
      reviewMonth: String(Number(start.slice(5, 7))),
      firstYear: String(Number(start.slice(0, 4)) + 1),
    }
  }
  return {
    reviewMonth: String(terms.reviewMonth),
    firstYear: String(terms.firstYear),
    method: terms.method,
    percentage:
      terms.percentage === null ? '' : formatPercentNumber(terms.percentage),
    referenceMonth: terms.referenceMonth?.slice(0, 7) ?? '',
    referenceFigure:
      terms.referenceFigure === null ? '' : String(terms.referenceFigure),
    referenceRent:
      terms.referenceRent === null
        ? ''
        : formatAmountInput(terms.referenceRent),
  }
}

export function RentIncreaseTermsForm(props: Props) {
  const { propertyId, tenancy, rents, terms, figures } = props
  const tenancyId = tenancy.id
  const [alert, setAlert] = useState<AlertReason>()
  const [removing, setRemoving] = useState(false)

  /** Statistics Finland's figure of a month (`YYYY-MM`), as typed. */
  const officialOf = (month: string) => {
    const found = figures?.find((f) => f.month === `${month}-01`)
    return found === undefined ? '' : String(found.figure)
  }
  /** The rent on the month's first day, or the tenancy's first rent. */
  const rentOf = (month: string) => {
    const cents = (periodOn(rents, `${month}-01`) ?? rents.at(0))?.value
    return cents === undefined ? '' : formatAmountInput(cents)
  }

  const initial = defaults(terms, tenancy.validFrom)
  // A stored value that is not the prefill was typed by someone: it stays
  // when the reference month changes.
  const figureEditedRef = useRef(
    initial.referenceFigure !== officialOf(initial.referenceMonth),
  )
  const rentEditedRef = useRef(
    initial.referenceRent !== '' &&
      initial.referenceRent !== rentOf(initial.referenceMonth),
  )

  const form = useForm({
    defaultValues: initial,
    validators: {
      // The same schema as the server function's, one reason per field.
      onChange: ({ value }) => {
        const parsed = rentIncreaseTermsInput(props.today).safeParse({
          propertyId,
          tenancyId,
          terms: value,
        })
        if (parsed.success) {
          return undefined
        }
        return {
          fields: Object.fromEntries(
            parsed.error.issues.map((issue) => [
              String(issue.path.at(-1)),
              issue.message,
            ]),
          ),
        }
      },
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      try {
        const result = await setRentIncreaseTerms({
          data: { propertyId, tenancyId, terms: value },
        })
        if (result.ok) {
          await props.onDone()
        } else {
          setAlert(result.reason)
        }
      } catch (error) {
        clientLog.error('rent_increase.terms_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  const method = useSelector(form.store, (s) => s.values.method)
  const month = useSelector(form.store, (s) => s.values.referenceMonth)
  const figure = useSelector(form.store, (s) => s.values.referenceFigure)
  const official = officialOf(month)
  const differs =
    official !== '' &&
    figure.trim() !== '' &&
    parseDecimal(figure, 0) !== Number(official)

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="rent-increase-form-title"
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
            id="rent-increase-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18, textAlign: 'center' }}
          >
            {m.rent_increase_form_title()}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            noWrap
            sx={{ maxWidth: '100%' }}
          >
            {`${props.address} · ${tenantNames(tenancy.tenants)}`}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}
      >
        <Typography variant="body2" color="text.secondary">
          {m.rent_increase_form_intro()}
        </Typography>
        <form.Field name="reviewMonth">
          {(field) => (
            <TextField
              field={field}
              select
              label={m.rent_increase_review_month()}
              slotProps={{ select: { native: true } }}
            >
              {MONTHS.map((number) => (
                <option key={number} value={number}>
                  {formatMonthName(`2000-${number.padStart(2, '0')}`)}
                </option>
              ))}
            </TextField>
          )}
        </form.Field>
        <form.Field name="firstYear">
          {(field) => (
            <TextField
              field={field}
              label={m.rent_increase_first_year()}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            />
          )}
        </form.Field>
        <form.Field name="method">
          {(field) => (
            <ChoiceField
              field={field}
              label={m.rent_increase_method()}
              choices={[
                { value: 'index', label: m.rent_increase_method_index() },
                {
                  value: 'percentage',
                  label: m.rent_increase_method_percentage(),
                },
                { value: 'other', label: m.rent_increase_method_other() },
              ]}
            />
          )}
        </form.Field>
        {method === 'index' ? (
          <>
            <Box>
              <Typography sx={{ fontWeight: 800 }}>
                {m.rent_increase_series()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {m.rent_increase_source()}
              </Typography>
            </Box>
            {figures === null ? (
              <Typography
                role="status"
                sx={{
                  bgcolor: roles.tint.yellow,
                  borderRadius: 2,
                  px: 1.75,
                  py: 1.5,
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                {m.rent_increase_figures_unavailable()}
              </Typography>
            ) : null}
            <form.Field
              name="referenceMonth"
              listeners={{
                onChange: ({ value }) => {
                  if (!figureEditedRef.current) {
                    form.setFieldValue('referenceFigure', officialOf(value))
                  }
                  if (!rentEditedRef.current) {
                    form.setFieldValue('referenceRent', rentOf(value))
                  }
                },
              }}
            >
              {(field) => (
                <MonthField
                  field={field}
                  label={m.rent_increase_reference_month()}
                  firstYear={Number(FIRST_INDEX_MONTH.slice(0, 4))}
                  currentYear={Number(props.today.slice(0, 4))}
                  lastYear={Number(props.today.slice(0, 4))}
                />
              )}
            </form.Field>
            <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
              {m.rent_increase_reference_month_hint()}
            </Typography>
            <form.Field name="referenceFigure">
              {(field) => (
                <TextField
                  field={field}
                  label={m.rent_increase_point_figure()}
                  hint={
                    differs
                      ? m.rent_increase_official_figure({ figure: official })
                      : undefined
                  }
                  slotProps={{
                    htmlInput: {
                      inputMode: 'numeric',
                      onInput: () => {
                        figureEditedRef.current = true
                      },
                    },
                  }}
                />
              )}
            </form.Field>
            <form.Field name="referenceRent">
              {(field) => (
                <TextField
                  field={field}
                  label={m.rent_increase_reference_rent_label()}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'decimal',
                      onInput: () => {
                        rentEditedRef.current = true
                      },
                    },
                  }}
                />
              )}
            </form.Field>
          </>
        ) : null}
        {method === 'percentage' ? (
          <form.Field name="percentage">
            {(field) => (
              <TextField
                field={field}
                label={m.rent_increase_percentage_label()}
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              />
            )}
          </form.Field>
        ) : null}
        {method === 'other' ? (
          <Typography variant="body2" color="text.secondary">
            {m.rent_increase_other_note()}
          </Typography>
        ) : null}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {terms === null ? null : (
          <Button
            variant="outlined"
            color="error"
            onClick={() => {
              setRemoving(true)
            }}
            sx={{ alignSelf: 'flex-start', minHeight: 44, borderRadius: 999 }}
          >
            {m.rent_increase_remove()}
          </Button>
        )}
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
              {submitting ? m.amounts_form_saving() : m.rent_increase_save()}
            </Button>
          )}
        </form.Subscribe>
      </Box>
      <UndoDialog
        open={removing}
        onClose={() => {
          setRemoving(false)
        }}
        title={m.rent_increase_remove_title()}
        text={m.rent_increase_remove_text()}
        confirm={m.rent_increase_remove_confirm()}
        undo={() =>
          removeRentIncreaseTerms({ data: { propertyId, tenancyId } })
        }
        failureEvent="rent_increase.terms_remove_failed"
        onDone={props.onDone}
      />
    </Page>
  )
}
