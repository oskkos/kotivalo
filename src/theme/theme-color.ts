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

/**
 * Updates the page's `theme-color` tags in place after the appearance was
 * changed without a reload. The tags stay where React rendered them: with a
 * chosen scheme both carry its colour, with `system` each its own scheme's.
 */
export function applyThemeColor(scheme: ColorScheme, doc: Document): void {
  const metas = doc.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  const wanted = themeColorMeta(scheme)
  metas.forEach((meta, i) => {
    const tag = wanted[Math.min(i, wanted.length - 1)]
    meta.content = tag.content
    if (tag.media === undefined) {
      meta.removeAttribute('media')
    } else {
      meta.media = tag.media
    }
  })
}
