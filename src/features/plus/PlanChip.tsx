// A flat's plan on its card on the flats list (openspec: plus, "Read-only and
// covered flats in the app"): Vain luku on a read-only flat, Plus on a flat
// someone else's Plus covers. Nothing otherwise.
import Box from '@mui/material/Box'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import type { FlatStanding } from './standing'

export function PlanChip(props: { standing: FlatStanding | undefined }) {
  if (props.standing === 'readOnly') {
    return (
      <Box
        component="span"
        sx={{
          border: `1.5px solid ${roles.line.late}`,
          color: 'text.primary',
          borderRadius: 999,
          px: 1.25,
          py: 0.25,
          fontSize: 12,
          fontWeight: 900,
        }}
      >
        {m.plus_read_only_chip()}
      </Box>
    )
  }
  if (props.standing === 'covered') {
    return (
      <Box
        component="span"
        sx={{
          bgcolor: 'accent.main',
          color: 'accent.contrastText',
          borderRadius: 999,
          px: 1.25,
          py: 0.25,
          fontSize: 12,
          fontWeight: 900,
        }}
      >
        {m.plus_covered_chip()}
      </Box>
    )
  }
  return null
}
