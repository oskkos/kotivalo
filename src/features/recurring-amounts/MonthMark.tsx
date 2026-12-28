// What changed in a month of the charges: a changed amount, a started or
// ended charge, a one-off month or its note.
import Typography from '@mui/material/Typography'
import { roles } from '#/theme/roles'

export function MonthMark(props: { text: string }) {
  return (
    <Typography
      sx={{
        mt: 0.375,
        px: 1,
        borderRadius: 999,
        bgcolor: roles.tint.lavender,
        fontSize: 12,
        fontWeight: 800,
      }}
    >
      {props.text}
    </Typography>
  )
}
