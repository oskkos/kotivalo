// The browser bar's colour in each scheme (spec: "The offline page and the
// browser bar follow the scheme"): the page background.
import { colors, darkColors } from './tokens'

export const THEME_COLOR = {
  light: colors.cream,
  dark: darkColors.background,
} as const
