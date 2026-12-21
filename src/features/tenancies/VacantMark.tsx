// The mark of a vacant month on the month pages (openspec: recurring-amounts,
// "The charges page"; usage-charges, "The usage charges by month page"), the
// word the flat's own status uses.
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
      {m.tenancy_card_vacant()}
    </Typography>
  )
}
