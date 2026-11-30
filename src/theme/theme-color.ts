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
 * changed without a reload. The tags React rendered stay where they are and
 * are only rewritten: with a chosen scheme every tag carries its colour, with
 * `system` each its own scheme's. A page first rendered with a chosen scheme
 * has a single tag, so `system` adds the dark one after it; that tag is ours,
 * not React's, and is the only one ever removed again.
 */
export function applyThemeColor(scheme: ColorScheme, doc: Document): void {
  const metas = [
    ...doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
  ]
  const wanted = themeColorMeta(scheme)
  const last = metas.at(-1)
  if (last && metas.length < wanted.length) {
    const added = doc.createElement('meta')
    added.name = 'theme-color'
    added.dataset.added = ''
    last.parentNode?.insertBefore(added, last.nextSibling)
    metas.push(added)
  }
  metas.forEach((meta, i) => {
    if (i >= wanted.length && meta.dataset.added !== undefined) {
      meta.remove()
      return
    }
    const tag = wanted[Math.min(i, wanted.length - 1)]
    meta.content = tag.content
    if (tag.media === undefined) {
      meta.removeAttribute('media')
    } else {
      meta.setAttribute('media', tag.media)
    }
  })
}
