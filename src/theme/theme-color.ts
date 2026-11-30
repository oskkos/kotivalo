// The browser bar's colour in each scheme (spec: "The offline page and the
// browser bar follow the scheme"): the page background.
import { colors, darkColors } from './tokens'

import type { ColorScheme } from '#/lib/color-scheme'

export const THEME_COLOR = {
  light: colors.cream,
  dark: darkColors.background,
} as const

/**
 * The `theme-color` meta tags: one for each scheme while the appearance
 * follows the device, the chosen scheme's alone otherwise.
 */
export function themeColorMeta(
  scheme: ColorScheme,
): { name: 'theme-color'; content: string; media?: string }[] {
  if (scheme === 'system') {
    return [
      {
        name: 'theme-color',
        content: THEME_COLOR.light,
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: THEME_COLOR.dark,
        media: '(prefers-color-scheme: dark)',
      },
    ]
  }
  return [{ name: 'theme-color', content: THEME_COLOR[scheme] }]
}
