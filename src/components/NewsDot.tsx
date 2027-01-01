// The dot for what is new (openspec: whats-new): yellow with a ring in the
// text colour, because yellow alone is too faint on a light surface.
import Box from '@mui/material/Box'
import type { ReactNode } from 'react'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'

/**
 * Out of sight, still read by a screen reader. The sizes are strings: in `sx`
 * the number 1 is 100 %, which would reach below the bottom bar.
 */
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  m: '-1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const

/** The dot; `NewsText` says the same to a screen reader. */
export function NewsDot({ inline = false }: { inline?: boolean }) {
  return (
    <Box
      component="span"
      data-testid="news-dot"
      aria-hidden="true"
      sx={{
        ...(inline ? {} : { position: 'absolute', top: -2, right: -4 }),
        flexShrink: 0,
        width: 10,
        height: 10,
        borderRadius: '50%',
        bgcolor: roles.accent.main,
        boxShadow: `0 0 0 2px ${roles.text.primary}`,
      }}
    />
  )
}

/** ", new" after a name, for the screen reader only. */
export function NewsText() {
  return (
    <Box component="span" sx={visuallyHidden}>
      {`, ${m.account_nav_news()}`}
    </Box>
  )
}

/** An icon with the dot at its upper right corner when `news` is true. */
export function WithNewsDot({
  news,
  children,
}: {
  news: boolean
  children: ReactNode
}) {
  if (!news) {
    return children
  }
  return (
    <Box component="span" sx={{ position: 'relative', display: 'flex' }}>
      {children}
      <NewsDot />
    </Box>
  )
}
