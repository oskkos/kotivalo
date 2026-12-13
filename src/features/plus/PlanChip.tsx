// A flat's plan on its card on the flats list (openspec: plus, "Read-only and
// covered flats in the app"): Vain luku on a flat the user can't record on
// (read-only by their plan, a member's without recording rights, or one its
// owners can't record on), Plus on a covered flat the user records on without
// Plus of their own. Nothing otherwise, and Vain luku wins.
import Box from '@mui/material/Box'
import { PlusMark } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import type { FlatStanding } from './standing'

/** The chip a flat's card shows, if any. */
export function planChip(props: {
  standing: FlatStanding | undefined
  /** Some Plus covers the flat. */
  covered: boolean
  /** The user has Plus of their own. */
  hasPlus: boolean
}): 'readOnly' | 'plus' | null {
  const { standing } = props
  if (
    standing === 'readOnly' ||
    standing === 'member' ||
    standing === 'recorderReadOnly'
  ) {
    return 'readOnly'
  }
  if (
    standing === 'covered' ||
    (standing === 'recorder' && props.covered && !props.hasPlus)
  ) {
    return 'plus'
  }
  return null
}

export function PlanChip(props: {
  standing: FlatStanding | undefined
  covered?: boolean
  hasPlus?: boolean
}) {
  const chip = planChip({
    standing: props.standing,
    covered: props.covered ?? false,
    hasPlus: props.hasPlus ?? false,
  })
  if (chip === 'readOnly') {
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
  if (chip === 'plus') {
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          bgcolor: 'background.paper',
          border: `1.5px solid ${roles.line.control}`,
          color: 'text.primary',
          borderRadius: 999,
          pl: 0.75,
          pr: 1.25,
          py: 0.25,
          fontSize: 12,
          fontWeight: 900,
        }}
      >
        <PlusMark size={16} />
        {m.plus_covered_chip()}
      </Box>
    )
  }
  return null
}
