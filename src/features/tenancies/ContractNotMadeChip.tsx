// "Sopimus tekemättä" beside a tenancy's status, on the tenancy pages and on
// the flat's card (openspec: tenancies, "The tenancy page"; properties,
// "Listing flats"). Yellow, not the late tint: nothing is overdue yet.
import Box from '@mui/material/Box'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'

export function ContractNotMadeChip() {
  return (
    <Box
      component="span"
      sx={{
        bgcolor: roles.tint.yellow,
        color: 'text.primary',
        borderRadius: 999,
        px: 1.25,
        py: 0.5,
        fontSize: 12,
        fontWeight: 900,
      }}
    >
      {m.tenancy_contract_not_made()}
    </Box>
  )
}
