import { readFileSync } from 'node:fs'
import { getContrastRatio } from '@mui/material/styles'
import { describe, expect, test } from 'vitest'
import { colors, darkColors } from '../../../src/theme/tokens.ts'

const css = readFileSync(
  new URL('../src/styles/theme.css', import.meta.url),
  'utf8',
)

/** The body of the rule for `selector`, or '' when there is none. */
function block(selector: string): string {
  const start = css.indexOf(`${selector} {`)
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start))
}

/** The `--name: #rrggbb; /* token` declarations, as name, hex and token. */
function declarations(body: string) {
  return [
    ...body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});\s*\/\*\s*([\w.]+)/gi),
  ].map((m) => ({ name: m[1], hex: m[2].toLowerCase(), token: m[3] }))
}

const themes = {
  light: {
    body: block(":root[data-theme='light']"),
    tokens: colors,
    prefix: '',
  },
  dark: {
    body: block(":root[data-theme='dark']"),
    tokens: darkColors,
    prefix: 'darkColors.',
  },
} as const

function value(theme: keyof typeof themes, name: string): string {
  const found = declarations(themes[theme].body).find((d) => d.name === name)
  if (found === undefined) {
    throw new Error(`${name} is missing from the ${theme} theme`)
  }
  return found.hex
}

describe('The guide theme', () => {
  test.each(Object.keys(themes) as (keyof typeof themes)[])(
    'every colour of the %s theme is the token its comment names',
    (theme) => {
      const { body, tokens, prefix } = themes[theme]
      const found = declarations(body)
      expect(found.length).toBeGreaterThan(10)
      for (const { hex, token } of found) {
        expect(token.startsWith(prefix)).toBe(true)
        const key = token.slice(prefix.length)
        expect(Object.keys(tokens)).toContain(key)
        expect(hex).toBe(tokens[key as keyof typeof tokens].toLowerCase())
      }
    },
  )

  test('no colour is left without a token', () => {
    const hexes = [...css.matchAll(/#[0-9a-f]{6}/gi)].length
    const named =
      declarations(themes.light.body).length +
      declarations(themes.dark.body).length
    expect(hexes).toBe(named)
  })

  test.each(Object.keys(themes) as (keyof typeof themes)[])(
    'text and accent are at least 4.5:1 on the %s background',
    (theme) => {
      const background = value(theme, '--sl-color-black')
      const tooFaint = [
        '--sl-color-white',
        '--sl-color-gray-1',
        '--sl-color-gray-2',
        '--sl-color-accent-high',
        '--sl-color-text-accent',
      ].filter((name) => getContrastRatio(value(theme, name), background) < 4.5)
      expect(tooFaint).toEqual([])
    },
  )
})

describe("The documentation sites' dark mode", () => {
  test("Links in the guide's dark theme are readable", () => {
    const background = value('dark', '--sl-color-black')
    expect(background).toBe('#1a1024')
    for (const name of ['--sl-color-text-accent', '--sl-color-accent-high']) {
      expect(
        getContrastRatio(value('dark', name), background),
      ).toBeGreaterThanOrEqual(4.5)
    }
    // The current page in the sidebar: accent-low text on text-accent.
    expect(
      getContrastRatio(
        value('dark', '--sl-color-accent-low'),
        value('dark', '--sl-color-text-accent'),
      ),
    ).toBeGreaterThanOrEqual(4.5)
  })

  test('The accent colours apply to the light theme only', () => {
    // Nothing colour-related on :root itself, which both themes inherit.
    expect(block(':root')).not.toMatch(/--sl-color/)
    expect(value('light', '--sl-color-accent')).toBe('#5a4a6b')
    expect(value('light', '--sl-color-accent-high')).toBe('#2b1b3d')
    expect(value('dark', '--sl-color-accent')).not.toBe('#5a4a6b')
    expect(value('dark', '--sl-color-accent-high')).not.toBe('#2b1b3d')
  })
})
