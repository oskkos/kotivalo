// The Kotivalo Plus mark (openspec: plus, "The Plus mark in the app"): the
// logo's sun under its roof, with a plus in the sun. Coloured by palette
// roles, so one component serves both colour schemes.
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { roles } from '#/theme/roles'

/** Under this size the heavier drawing is used: a 6-unit roof is a 1.5 px line at 16 px. */
export const PLUS_MARK_SMALL_BELOW = 24

/**
 * The mark's drawing in a 64 × 64 box. The user guide's `Plus.astro` copies
 * these; a test keeps the two the same.
 */
export const PLUS_MARK_SHAPES = {
  regular: {
    sun: { cx: 32, cy: 38, r: 20 },
    roof: { d: 'M11 31 L32 12 L53 31', strokeWidth: 6 },
    plus: { d: 'M32 30 V46 M24 38 H40', strokeWidth: 5 },
  },
  heavy: {
    sun: { cx: 32, cy: 38, r: 22 },
    roof: { d: 'M11 31 L32 12 L53 31', strokeWidth: 8 },
    plus: { d: 'M32 29 V47 M23 38 H41', strokeWidth: 7 },
  },
} as const

export function PlusMark({
  size = 24,
  surface = 'default',
  label,
}: {
  size?: number
  /** `hero` on the plum header card, where the roof is light. */
  surface?: 'default' | 'hero'
  /** The accessible name where the mark stands alone; without it the mark is hidden. */
  label?: string
}) {
  const shapes =
    size < PLUS_MARK_SMALL_BELOW
      ? PLUS_MARK_SHAPES.heavy
      : PLUS_MARK_SHAPES.regular
  const roof = surface === 'hero' ? roles.hero.contrastText : roles.text.primary
  const named = label !== undefined
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={named ? 'img' : undefined}
      aria-label={named ? label : undefined}
      aria-hidden={named ? undefined : true}
      style={{ flexShrink: 0 }}
    >
      <circle {...shapes.sun} style={{ fill: roles.accent.main }} />
      <path
        d={shapes.roof.d}
        fill="none"
        // A CSS variable works in style, not in the stroke attribute.
        style={{ stroke: roof }}
        strokeWidth={shapes.roof.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={shapes.plus.d}
        fill="none"
        style={{ stroke: roles.accent.contrastText }}
        strokeWidth={shapes.plus.strokeWidth}
        strokeLinecap="round"
      />
    </svg>
  )
}

/** A sentence about Plus with the mark before it, aligned to the first line. */
export function PlusLine({
  children,
  surface = 'default',
  variant = 'body2',
  color = 'text.secondary',
}: {
  children: ReactNode
  surface?: 'default' | 'hero'
  variant?: 'body1' | 'body2'
  color?: string
}) {
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
      <span style={{ display: 'flex', paddingTop: 1 }}>
        <PlusMark size={20} surface={surface} />
      </span>
      <Typography variant={variant} sx={{ color }}>
        {children}
      </Typography>
    </Stack>
  )
}
