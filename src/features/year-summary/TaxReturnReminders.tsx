// What to remember on the tax return (openspec: year-summary, "What to
// remember on the tax return"): three things Kotivalo can't know, in the look of
// the estimate card. The same for everyone; it changes no figure.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import type { YearSummaryView } from './view'

/** Shown for the own share of a year that has ended, with flats in the summary. */
export function showsTaxReturnReminders(
  view: Pick<YearSummaryView, 'holder' | 'year' | 'today'>,
  flatCount: number,
): boolean {
  return (
    flatCount > 0 &&
    view.holder.kind === 'own' &&
    view.year < Number(view.today.slice(0, 4))
  )
}

export function TaxReturnReminders() {
  const items = [
    [m.year_summary_reminders_own_title(), m.year_summary_reminders_own_text()],
    [
      m.year_summary_reminders_loan_title(),
      m.year_summary_reminders_loan_text(),
    ],
    [
      m.year_summary_reminders_other_title(),
      m.year_summary_reminders_other_text(),
    ],
  ] as const
  return (
    <Stack
      component="section"
      aria-labelledby="reminders-title"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        px: 2,
        py: 1.75,
        gap: 1,
      }}
    >
      <Typography
        id="reminders-title"
        component="h2"
        sx={{ fontSize: 16, fontWeight: 900 }}
      >
        {m.year_summary_reminders_title()}
      </Typography>
      <Typography
        component="p"
        sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35 }}
      >
        {m.year_summary_reminders_intro()}
      </Typography>
      <Box
        component="ul"
        sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}
      >
        {items.map(([title, text]) => (
          <Box component="li" key={title}>
            <Typography component="span" sx={{ fontSize: 13, fontWeight: 900 }}>
              {title}
            </Typography>
            <Typography
              component="p"
              sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35 }}
            >
              {text}
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  )
}
