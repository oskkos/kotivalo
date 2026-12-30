// The suggested new rent above the amount in the form _Muuta vuokraa_
// (openspec: rent-increases, "The suggestion in the rent form"): the amounts
// the terms give, how each was worked out, and another amount. The form fills
// itself in from the choice; the owner decides.
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Typography from '@mui/material/Typography'
import { formatMoney, formatPercentChange, formatShare } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import type { FormSuggestion } from './form-suggestion'
import { monthInLine } from './labels'
import type { IndexOption, IndexOptionKind } from './suggestion'

export type SuggestionChoice = IndexOptionKind | 'percentage' | 'other'

interface Props {
  suggestion: FormSuggestion
  /** The option chosen now; *Other amount* once the amount is typed. */
  choice: SuggestionChoice
  /** `amount` in cents, or undefined for another amount. */
  onChoose: (choice: SuggestionChoice, amount: number | undefined) => void
}

interface Row {
  choice: SuggestionChoice
  amount?: number
  title: string
  details: string[]
}

const optionTitle: Record<IndexOptionKind, () => string> = {
  latest_year: () => m.rent_suggestion_latest_year(),
  whole_change: () => m.rent_suggestion_whole_change(),
}

function indexRow({ kind, amount, changeTenths, formula }: IndexOption): Row {
  return {
    choice: kind,
    amount,
    title: `${optionTitle[kind]()}: ${formatMoney(amount)} (${formatPercentChange(changeTenths / 10)})`,
    details: [
      ...(kind === 'whole_change' ? [m.rent_suggestion_limit()] : []),
      m.rent_suggestion_formula({
        rent: formatMoney(formula.rent),
        latest: String(formula.latestFigure),
        latestMonth: monthInLine(formula.latestMonth),
        base: String(formula.baseFigure),
        baseMonth: monthInLine(formula.baseMonth),
      }),
    ],
  }
}

function rowsOf(suggestion: FormSuggestion): Row[] {
  if (suggestion.kind === 'index') {
    return suggestion.options.map(indexRow)
  }
  if (suggestion.kind === 'percentage') {
    return [
      {
        choice: 'percentage',
        amount: suggestion.amount,
        title: `${m.rent_suggestion_percentage()}: ${formatMoney(suggestion.amount)} (+${formatShare(suggestion.basisPoints)})`,
        details: [],
      },
    ]
  }
  return []
}

export function RentSuggestion({ suggestion, choice, onChoose }: Props) {
  const rows = rowsOf(suggestion)
  return (
    <Box
      component="section"
      aria-labelledby="rent-suggestion-title"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.input)}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        px: 1.75,
        py: 1.5,
      }}
    >
      <Typography
        id="rent-suggestion-title"
        component="h2"
        sx={{ fontSize: 15, fontWeight: 900 }}
      >
        {m.rent_suggestion_title()}
      </Typography>
      {suggestion.kind === 'no_room' ? (
        <Typography variant="body2">{m.rent_suggestion_no_room()}</Typography>
      ) : null}
      {suggestion.kind === 'unavailable' ? (
        <Typography variant="body2">
          {m.rent_suggestion_unavailable()}
        </Typography>
      ) : null}
      {rows.length > 0 ? (
        <>
          <RadioGroup
            aria-labelledby="rent-suggestion-title"
            name="rent-suggestion"
            value={choice}
            onChange={(_, value) => {
              const row = rows.find((r) => r.choice === value)
              onChoose(row?.choice ?? 'other', row?.amount)
            }}
          >
            {rows.map((row) => (
              <FormControlLabel
                key={row.choice}
                value={row.choice}
                control={<Radio />}
                sx={{ minHeight: 44, alignItems: 'flex-start', mr: 0 }}
                label={
                  <Box sx={{ pt: 1.25, pb: 0.5 }}>
                    <Typography component="span" sx={{ fontWeight: 900 }}>
                      {row.title}
                    </Typography>
                    {row.details.map((line) => (
                      <Typography
                        key={line}
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ display: 'block' }}
                      >
                        {line}
                      </Typography>
                    ))}
                  </Box>
                }
              />
            ))}
            <FormControlLabel
              value="other"
              control={<Radio />}
              sx={{ minHeight: 44, mr: 0 }}
              label={
                <Typography component="span" sx={{ fontWeight: 900 }}>
                  {m.rent_suggestion_other()}
                </Typography>
              }
            />
          </RadioGroup>
          <Typography variant="body2" color="text.secondary">
            {suggestion.kind === 'index'
              ? `${m.rent_increase_source()}. ${m.rent_suggestion_latest_month({
                  month: monthInLine(suggestion.latestMonth),
                })} `
              : null}
            {m.rent_suggestion_note()}
          </Typography>
        </>
      ) : null}
    </Box>
  )
}
