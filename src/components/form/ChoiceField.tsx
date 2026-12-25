// One choice from a few options, as a row of toggle buttons (Design canvas:
// the room count on "Uusi asunto"), bound to a TanStack Form field. Errors
// are reason codes, shown under the group like TextField's.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormHelperText from '@mui/material/FormHelperText'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import { useSelector, type AnyFieldApi } from '@tanstack/react-form'
import { reasonText, type Reason } from '#/lib/reasons'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { firstReason } from './reason'

export interface Choice<T> {
  value: T
  label: string
}

interface Props<T> {
  field: AnyFieldApi
  label: string
  choices: readonly Choice<T>[]
  /** An error from outside the form's validators, e.g. a server's. */
  reason?: Reason | undefined
  /** One choice per row, for long labels or many choices. */
  stacked?: boolean
  /** Chips that wrap onto more rows, for many short choices. */
  wrap?: boolean
  /** A line under the group: e.g. where the value came from. */
  hint?: string | undefined
  /** A style on the chosen one, e.g. while a reading may change it. */
  chosenSx?: SxProps<Theme> | undefined
}

export function ChoiceField<T extends string | number>({
  field,
  label,
  choices,
  reason,
  stacked = false,
  wrap = false,
  hint,
  chosenSx,
}: Props<T>) {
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

  // A choice can't be half-made, so errors show only after submitting.
  const shown = reason ?? (submitted ? firstReason(errors) : undefined)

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
        sx={
          wrap
            ? { display: 'flex', flexWrap: 'wrap', gap: 0.75 }
            : {
                display: 'grid',
                gridTemplateColumns: `repeat(${String(stacked ? 1 : choices.length)}, minmax(0, 1fr))`,
                gap: 0.75,
              }
        }
      >
        {choices.map((choice) => {
          const pressed = choice.value === value
          return (
            <Button
              key={choice.value}
              type="button"
              variant="outlined"
              aria-pressed={pressed}
              disabled={submitting}
              onClick={() => {
                field.handleChange(choice.value)
                field.handleBlur()
              }}
              // The theme's outlined button, with the pressed one in plum.
              sx={{
                minWidth: 0,
                paddingInline: wrap ? 2 : 1,
                borderRadius: wrap ? 999 : `${String(radii.input)}px`,
                fontSize: 14,
                fontWeight: 800,
                ...(shown === undefined ? {} : { borderColor: 'error.main' }),
                ...(pressed
                  ? {
                      bgcolor: 'primary.main',
                      borderColor: 'primary.main',
                      color: 'primary.contrastText',
                      '&:hover': { bgcolor: 'primary.main' },
                      ...(chosenSx as object | undefined),
                    }
                  : { '&:hover': { bgcolor: roles.tint.sand } }),
              }}
            >
              {choice.label}
            </Button>
          )
        })}
      </Box>
      {shown !== undefined && (
        <FormHelperText id={helperId} error sx={{ mx: '14px' }}>
          {reasonText(shown).text}
        </FormHelperText>
      )}
      {hint === undefined ? null : (
        <Typography variant="body2" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Box>
  )
}
