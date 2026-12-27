// How a reading looks while it lasts (openspec: receipt-reading, "Reading a
// receipt into the entry form"): a light sweeping over the chosen file and a
// glow round the fields it may fill in. Neither covers text, and neither
// moves when the device asks for reduced motion.
import { keyframes } from '@mui/material/styles'
import { roles } from '#/theme/roles'

const STILL = '@media (prefers-reduced-motion: reduce)'

const sweep = keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(100%)' },
})

const pulse = keyframes({
  '0%, 100%': { boxShadow: `0 0 0 0 ${roles.accent.main}` },
  '50%': { boxShadow: `0 0 0 3px ${roles.accent.main}` },
})

/** The file's tile while it is read; the light passes behind its text. */
export const readingTile = {
  position: 'relative',
  overflow: 'hidden',
  zIndex: 0,
  borderColor: roles.accent.main,
  '&::before': {
    content: '""',
    position: 'absolute',
    inset: 0,
    zIndex: -1,
    background: `linear-gradient(90deg, transparent, ${roles.tint.yellow} 50%, transparent)`,
    animation: `${sweep} 1.4s ease-in-out infinite`,
    [STILL]: { animation: 'none', transform: 'none' },
  },
} as const

const glow = {
  animation: `${pulse} 1.4s ease-in-out infinite`,
  [STILL]: { animation: 'none', boxShadow: `0 0 0 2px ${roles.accent.main}` },
} as const

const border = keyframes({
  '0%, 100%': { borderColor: roles.line.field },
  '50%': { borderColor: roles.accent.main },
})

/** A text field a reading may fill in: its outline, which leaves the label free. */
export const readingField = {
  // Stronger than the disabled field's own outline, for the still glow.
  '&&& .MuiOutlinedInput-notchedOutline': {
    borderWidth: 3,
    animation: `${border} 1.4s ease-in-out infinite`,
    [STILL]: { animation: 'none', borderColor: roles.accent.main },
  },
} as const

/** The chosen category a reading may change. */
export const readingChoice = glow
