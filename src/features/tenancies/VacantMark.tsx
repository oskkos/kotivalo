// The mark of a vacant month on the month pages (openspec: recurring-amounts,
// "The charges page"; usage-charges, "The usage charges by month page"), the
// word the year summary's vacant months check uses.
import Typography from '@mui/material/Typography'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'

export function VacantMark() {
  return (
    <Typography
      component="span"
      sx={{
        px: 1,
        borderRadius: 999,
        bgcolor: roles.tint.sand,
        fontSize: 12,
        fontWeight: 800,
        whiteSpace: 'nowrap',
      }}
    >
      {m.vacant_month_mark()}
    </Typography>
  )
}
