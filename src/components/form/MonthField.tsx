// A calendar month chosen with a month and a year select, bound to a
// TanStack Form field whose value is `YYYY-MM` (empty until chosen). Native
// selects, not `type="month"`, which Firefox on desktop doesn't have. Errors
// are reason codes, shown under the group like ChoiceField's.
import Box from '@mui/material/Box'
import FormHelperText from '@mui/material/FormHelperText'
import MuiTextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useSelector, type AnyFieldApi } from '@tanstack/react-form'
import { formatMonthName } from '#/lib/format'
import { reasonText, type Reason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { firstReason } from './reason'

interface Props {
  field: AnyFieldApi
  label: string
  /** The first year offered. */
  firstYear: number
  /** The current year: the last year offered is the one after it. */
  currentYear: number
  /** The last year offered, when a coming month can't be chosen. */
  lastYear?: number
  /** An error from outside the form's validators, e.g. a server's. */
  reason?: Reason | undefined
}

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  String(i + 1).padStart(2, '0'),
)

export function MonthField({
  field,
  label,
  firstYear,
  currentYear,
  lastYear = currentYear + 1,
  reason,
}: Props) {
  const errors = useSelector(field.store, (s): unknown[] => s.meta.errors)
  const submitted = useSelector(
    field.form.store,
    (s) => s.submissionAttempts > 0,
  )
  const submitting = useSelector(field.form.store, (s) => s.isSubmitting)
  const value = useSelector(field.store, (s): unknown => s.value)
  const name = String(field.name)
  const labelId = `${name}-label`
  const helperId = `${name}-helper-text`

  const text = typeof value === 'string' ? value : ''
  const year = text.slice(0, 4)
  const month = text.slice(5, 7)
  // A year already chosen stays in the list, so a stored month is never lost.
  const first = Math.min(firstYear, year === '' ? firstYear : Number(year))
  const last = Math.max(lastYear, year === '' ? 0 : Number(year))
  const years = Array.from({ length: last - first + 1 }, (_, i) =>
    String(first + i),
  )
  const shown = reason ?? (submitted ? firstReason(errors) : undefined)

  const choose = (next: { year?: string; month?: string }) => {
    const nextYear = next.year ?? (year === '' ? String(currentYear) : year)
    const nextMonth = next.month ?? (month === '' ? '01' : month)
    field.handleChange(`${nextYear}-${nextMonth}`)
    field.handleBlur()
  }

  return (
    <Box
      role="group"
      aria-labelledby={labelId}
      aria-describedby={shown === undefined ? undefined : helperId}
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}
    >
      <Typography
        id={labelId}
        variant="body2"
        component="span"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
          gap: 0.75,
        }}
      >
        <MuiTextField
          select
          id={`${name}-month`}
          value={month}
          disabled={submitting}
          error={shown !== undefined}
          onChange={(e) => {
            choose({ month: e.target.value })
          }}
          slotProps={{
            select: { native: true },
            htmlInput: { 'aria-label': m.month_field_month() },
          }}
        >
          {month === '' && <option value="" disabled />}
          {MONTHS.map((number) => (
            <option key={number} value={number}>
              {formatMonthName(`2000-${number}`)}
            </option>
          ))}
        </MuiTextField>
        <MuiTextField
          select
          id={`${name}-year`}
          value={year}
          disabled={submitting}
          error={shown !== undefined}
          onChange={(e) => {
            choose({ year: e.target.value })
          }}
          slotProps={{
            select: { native: true },
            htmlInput: { 'aria-label': m.month_field_year() },
          }}
        >
          {year === '' && <option value="" disabled />}
          {years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </MuiTextField>
      </Box>
      {shown !== undefined && (
        <FormHelperText id={helperId} error sx={{ mx: '14px' }}>
          {reasonText(shown).text}
        </FormHelperText>
      )}
    </Box>
  )
}
