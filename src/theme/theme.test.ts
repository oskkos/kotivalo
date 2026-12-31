import { getContrastRatio } from '@mui/material/styles'
import { describe, expect, test } from 'vitest'
import { BREAKDOWN } from '#/features/statistics/breakdown'
import { colors, darkColors } from './tokens'
import { TOUCH_TARGET, themeFor } from './theme'

// Text and the surfaces it sits on in the design canvas. WCAG 2.2 AA asks
// for 4.5:1 for normal-size text.
const textPairs: [string, string, string][] = [
  ['text on cream', colors.plum, colors.cream],
  ['text on white', colors.plum, colors.white],
  ['text on yellow (accent buttons)', colors.plum, colors.yellow],
  ['text on yellow tint (chips)', colors.plum, colors.yellowTint],
  ['text on lavender tint', colors.plum, colors.lavenderTint],
  ['text on green tint (chips)', colors.plum, colors.greenTint],
  ['text on late tint (chips)', colors.plum, colors.lateTint],
  ['text on lavender', colors.plum, colors.lavender],
  ['text on sand (segmented control)', colors.plum, colors.sand],
  ['secondary text on cream', colors.plumMuted, colors.cream],
  ['secondary text on white', colors.plumMuted, colors.white],
  ['secondary text on yellow tint', colors.plumMuted, colors.yellowTint],
  ['secondary text on lavender tint', colors.plumMuted, colors.lavenderTint],
  ['inactive navigation on white', colors.plumSubtle, colors.white],
  ['placeholder on white', colors.placeholder, colors.white],
  ['placeholder on cream', colors.placeholder, colors.cream],
  ['cream on plum', colors.cream, colors.plum],
  ['muted text on plum', colors.onPlumMuted, colors.plum],
  ['cream on a chip on plum', colors.cream, colors.onPlumTint],
  ['yellow on plum', colors.yellow, colors.plum],
  ['error text on cream', colors.error, colors.cream],
  ['error text on white', colors.error, colors.white],
  ['text on the error alert', colors.plum, colors.errorSurface],
  ['white on error', colors.white, colors.error],
]

describe('Light text pairs', () => {
  test.each(textPairs)('%s is at least 4.5:1', (_name, text, surface) => {
    expect(getContrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5)
  })

  test('the palette uses the brand colors', () => {
    const { palette } = themeFor('fi')
    expect(palette.primary.main).toBe(colors.plum)
    expect(palette.accent.main).toBe(colors.yellow)
    expect(palette.background.default).toBe(colors.cream)
    expect(palette.secondary.main).toBe(colors.lavender)
    expect(palette.error.main).toBe(colors.error)
  })
})

// The dot for what is new: yellow is too faint alone, so its ring carries the
// contrast against what the navigations and the account page's row are on.
describe("The dot for what is new's ring", () => {
  test.each([
    ['white', colors.plum, colors.white],
    ['the current item of the side navigation', colors.plum, colors.lavender],
    ['dark paper', darkColors.text, darkColors.paper],
    ['the dark current item', darkColors.text, darkColors.lavenderTint],
  ])('is at least 3:1 on %s', (_name, ring, surface) => {
    expect(getContrastRatio(ring, surface)).toBeGreaterThanOrEqual(3)
  })
})

describe('Theme touch targets', () => {
  test('buttons and icon buttons are at least 44 px high', () => {
    const { components } = themeFor('fi')
    expect(components?.MuiButton?.styleOverrides?.root).toMatchObject({
      minHeight: TOUCH_TARGET,
    })
    const iconButton = components?.MuiIconButton?.styleOverrides?.root
    expect(
      typeof iconButton === 'function'
        ? iconButton({ theme: themeFor('fi') } as never)
        : iconButton,
    ).toMatchObject({
      minHeight: TOUCH_TARGET,
      minWidth: TOUCH_TARGET,
    })
    expect(TOUCH_TARGET).toBeGreaterThanOrEqual(44)
  })
})

describe('Theme localisation', () => {
  test.each([
    ['fi', 'Sulje'],
    ['sv', 'Stäng'],
    ['en', 'Close'],
  ] as const)('MUI component text is in %s', (locale, close) => {
    // enUS sets nothing: MUI's built-in text is English.
    const closeText =
      themeFor(locale).components?.MuiAlert?.defaultProps?.closeText ?? 'Close'
    expect(closeText).toBe(close)
  })

  test('the localised themes keep the Kotivalo styles', () => {
    expect(themeFor('sv').palette.primary.main).toBe(colors.plum)
    expect(themeFor('en').typography.fontFamily).toBe(
      themeFor('fi').typography.fontFamily,
    )
  })
})

// The dark scheme: text colours on the surfaces they sit on.
const darkSurfaces = {
  background: darkColors.background,
  paper: darkColors.paper,
  hero: darkColors.hero,
}
const darkTextPairs: [string, string, string][] = [
  ...Object.entries(darkSurfaces).flatMap(([surface, hex]) =>
    [
      ['text', darkColors.text],
      ['secondary text', darkColors.textMuted],
      ['inactive navigation', darkColors.textSubtle],
      ['placeholder', darkColors.placeholder],
    ].map(([role, text]): [string, string, string] => [
      `${role} on ${surface}`,
      text,
      hex,
    ]),
  ),
  ...(
    [
      ['yellow tint', darkColors.yellowTint],
      ['lavender tint', darkColors.lavenderTint],
      ['green tint', darkColors.greenTint],
      ['late tint', darkColors.lateTint],
      ['sand', darkColors.sand],
    ] as const
  ).flatMap(([name, tint]): [string, string, string][] => [
    [`text on ${name}`, darkColors.text, tint],
    [`secondary text on ${name}`, darkColors.textMuted, tint],
  ]),
  ['text on the hero card', darkColors.onHero, darkColors.hero],
  ['muted text on the hero card', darkColors.onHeroMuted, darkColors.hero],
  ['text on a chip on the hero card', darkColors.onHero, darkColors.onHeroTint],
  ['plum on a primary button', darkColors.onPrimary, darkColors.primary],
  ['plum on yellow (accent buttons)', colors.plum, colors.yellow],
  ['yellow on the dark page', colors.yellow, darkColors.background],
  ['error text on paper', darkColors.error, darkColors.paper],
  ['error text on the page', darkColors.error, darkColors.background],
  ['text on the error alert', darkColors.text, darkColors.errorSurface],
  ['error icon on the error alert', darkColors.error, darkColors.errorSurface],
  ['page on error (error button)', darkColors.background, darkColors.error],
]

describe('Dark text pairs', () => {
  test.each(darkTextPairs)('%s is at least 4.5:1', (_name, text, surface) => {
    expect(getContrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('Dark boundaries', () => {
  test.each([
    ['the card', darkColors.paper],
    ['the page', darkColors.background],
  ])('the input border on %s', (_name, surface) => {
    expect(
      getContrastRatio(darkColors.fieldBorder, surface),
    ).toBeGreaterThanOrEqual(3)
  })

  test('the primary button stands out from the page', () => {
    expect(
      getContrastRatio(darkColors.primary, darkColors.background),
    ).toBeGreaterThanOrEqual(3)
  })
})

// MUI keeps both schemes' palettes on the theme but doesn't type them.
interface SchemePalette {
  chart: Record<string, string>
  background: { default: string; paper: string }
  primary: { main: string }
}
function schemes() {
  return (
    themeFor('fi') as unknown as {
      colorSchemes: Record<'light' | 'dark', { palette: SchemePalette }>
    }
  ).colorSchemes
}

describe('Colours come from the colour scheme', () => {
  const colorSchemes = schemes()

  // Flattens a palette to its dotted paths, e.g. `line.card`.
  function paths(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) {
      return [prefix]
    }
    return Object.entries(value).flatMap(([key, child]) =>
      paths(child, prefix === '' ? key : `${prefix}.${key}`),
    )
  }

  // MUI derives some shades of its own (text.icon, …) that differ by scheme;
  // the roles are the ones Kotivalo defines.
  const isRole = (path: string) =>
    /^(hero|tint|line|chart)\./.test(path) ||
    ['text.subtle', 'error.border', 'background.default'].includes(path)

  test('Every palette role has both values', () => {
    const light = paths(colorSchemes.light.palette).filter(isRole).sort()
    const dark = paths(colorSchemes.dark.palette).filter(isRole).sort()
    expect(light.length).toBeGreaterThan(10)
    expect(dark).toEqual(light)
  })

  test('the roles of the design are there', () => {
    const roles = paths(colorSchemes.dark.palette)
    for (const role of [
      'hero.main',
      'hero.contrastText',
      'hero.muted',
      'hero.tint',
      'tint.yellow',
      'tint.late',
      'line.card',
      'line.field',
      'line.control',
      'text.subtle',
      'error.border',
    ]) {
      expect(roles).toContain(role)
    }
  })
})

describe('The dark palette', () => {
  test('uses the dark tokens', () => {
    const { palette } = schemes().dark
    expect(palette.background.default).toBe(darkColors.background)
    expect(palette.background.paper).toBe(darkColors.paper)
    expect(palette.primary.main).toBe(darkColors.primary)
  })
})

// The spec's scenarios, each over all of its pairs (the describes above list
// the pairs one by one).
describe('Contrast in both colour schemes', () => {
  const below = (pairs: [string, string, string][], ratio: number) =>
    pairs
      .filter(([, text, surface]) => getContrastRatio(text, surface) < ratio)
      .map(([name]) => name)

  test('Dark text on every dark surface reaches 4.5:1', () => {
    expect(below(darkTextPairs, 4.5)).toEqual([])
  })

  test('Dark form field boundaries reach 3:1', () => {
    expect(
      below(
        [
          [
            'input border on the card',
            darkColors.fieldBorder,
            darkColors.paper,
          ],
          [
            'input border on the page',
            darkColors.fieldBorder,
            darkColors.background,
          ],
        ],
        3,
      ),
    ).toEqual([])
  })

  test('Light form field boundaries reach 3:1', () => {
    expect(
      below(
        [
          ['field border on the card', colors.fieldBorder, colors.white],
          ['field border on the page', colors.fieldBorder, colors.cream],
        ],
        3,
      ),
    ).toEqual([])
  })

  test("The switch's off track reaches 3:1 in both schemes", () => {
    expect(
      below(
        [
          ['light on the card', colors.switchTrack, colors.white],
          ['light on the page', colors.switchTrack, colors.cream],
          ['dark on the card', darkColors.switchTrack, darkColors.paper],
          ['dark on the page', darkColors.switchTrack, darkColors.background],
        ],
        3,
      ),
    ).toEqual([])
  })

  test('The light scheme keeps its checks', () => {
    expect(below(textPairs, 4.5)).toEqual([])
  })
})

describe('Theme layout', () => {
  test('states the breakpoints and the column widths', () => {
    const theme = themeFor('en')
    expect(theme.breakpoints.values).toMatchObject({
      sm: 600,
      md: 900,
      lg: 1200,
    })
    expect(theme.layout.column).toEqual({
      form: 560,
      page: 720,
      list: 1040,
      wide: 1600,
    })
    expect(theme.layout.sideNav).toBe(104)
  })

  test('limits a dialog to the form width, not a full-screen one', () => {
    const theme = themeFor('en')
    const paper = theme.components?.MuiDialog?.styleOverrides?.paper
    if (typeof paper !== 'function') {
      throw new Error('The dialog paper override is not a function')
    }
    const style = (fullScreen: boolean) =>
      paper({ open: true, ownerState: { open: true, fullScreen }, theme })
    expect(style(false)).toEqual({ maxWidth: 560 })
    expect(style(true)).toEqual({})
  })

  test('caps a bottom sheet at the form width with rounded top corners', () => {
    const theme = themeFor('en')
    const paper = theme.components?.MuiDrawer?.styleOverrides?.paper
    if (typeof paper !== 'function') {
      throw new Error('The drawer paper override is not a function')
    }
    const style = (anchor: 'bottom' | 'left') =>
      paper({ ownerState: { anchor }, theme })
    expect(style('bottom')).toEqual({
      maxWidth: 560,
      marginInline: 'auto',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
    })
    expect(style('left')).toEqual({})
  })
})

describe('The Plus mark in the app', () => {
  const below = (pairs: [string, string, string][], ratio: number) =>
    pairs
      .filter(([, text, surface]) => getContrastRatio(text, surface) < ratio)
      .map(([name]) => name)

  test('The mark keeps its contrast in both schemes', () => {
    // The roof and the plus of the Plus mark; the sun is decoration.
    expect(
      below(
        [
          ['roof on the light page', colors.plum, colors.cream],
          ['roof on the light card', colors.plum, colors.white],
          ['roof on the light header card', colors.cream, colors.plum],
          ['plus on the light sun', colors.plum, colors.yellow],
          ['roof on the dark page', darkColors.text, darkColors.background],
          ['roof on the dark card', darkColors.text, darkColors.paper],
          ['roof on the dark header card', darkColors.onHero, darkColors.hero],
          ['plus on the dark sun', colors.plum, colors.yellow],
        ],
        3,
      ),
    ).toEqual([])
  })
})

// The statistics charts (openspec: statistics, "The charts' colours in both
// schemes"): bars and lines are drawn with the primary and the error colour,
// the second line and the zero line with the secondary text colour, on the
// card's surface, and each category of the income and costs with its own
// `chart` colour. Graphics need 3:1 (WCAG 1.4.11).
describe('The figures of a chart as a table', () => {
  const chartColours = (scheme: 'light' | 'dark') =>
    scheme === 'light'
      ? {
          surface: colors.white,
          marks: [
            ['bar and rent line (primary)', colors.plum],
            ['bar below zero (error)', colors.error],
            ['charges line and zero line (secondary text)', colors.plumMuted],
          ],
        }
      : {
          surface: darkColors.paper,
          marks: [
            ['bar and rent line (primary)', darkColors.primary],
            ['bar below zero (error)', darkColors.error],
            [
              'charges line and zero line (secondary text)',
              darkColors.textMuted,
            ],
          ],
        }

  test("The charts' colours in both schemes", () => {
    for (const scheme of ['light', 'dark'] as const) {
      const { surface, marks } = chartColours(scheme)
      const categories = Object.entries(schemes()[scheme].palette.chart)
      // Rent payments are drawn with the primary colour.
      expect(categories).toHaveLength(BREAKDOWN.length - 1)
      const low = [...marks, ...categories].filter(
        ([, colour]) => getContrastRatio(colour, surface) < 3,
      )
      expect(low).toEqual([])
    }
  })
})
