import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { PLUS_MARK_SHAPES } from '../../../src/components/PlusMark.tsx'
import { colors, darkColors } from '../../../src/theme/tokens.ts'
import { plusPagePath } from './plus-link.ts'

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8')
const component = read('../src/components/Plus.astro')
const css = read('../src/styles/theme.css')
const page = (path: string) => read(`../src/content/docs/${path}`)

// The 64-unit drawing, as the guide copies it from the app's component.
const heavy = PLUS_MARK_SHAPES.heavy

describe('The Plus mark of the guide', () => {
  test('Plus.astro draws the same shapes as the app', () => {
    expect(component).toContain(
      `cx="${String(heavy.sun.cx)}" cy="${String(heavy.sun.cy)}" r="${String(heavy.sun.r)}"`,
    )
    expect(component).toContain(
      `d="${heavy.roof.d}" stroke-width="${String(heavy.roof.strokeWidth)}"`,
    )
    expect(component).toContain(
      `d="${heavy.plus.d}" stroke-width="${String(heavy.plus.strokeWidth)}"`,
    )
  })

  test("the colours are the app's: yellow sun, plum plus, text-coloured roof", () => {
    expect(component).toContain(`fill: ${colors.yellow.toLowerCase()}`)
    expect(component).toContain(`stroke: ${colors.plum.toLowerCase()}`)
    expect(component).toContain('stroke: var(--sl-color-white)')
  })

  test("the sidebar badge draws the same shapes in each theme's text colour", () => {
    const marks = [...css.matchAll(/--plus-badge-mark: url\("([^"]+)"\)/g)].map(
      (m) => decodeURIComponent(m[1]),
    )
    expect(marks).toHaveLength(2)
    const [light, dark] = marks as [string, string]
    for (const mark of marks) {
      expect(mark).toContain(
        `<circle cx='${String(heavy.sun.cx)}' cy='${String(heavy.sun.cy)}' r='${String(heavy.sun.r)}' fill='${colors.yellow.toLowerCase()}'/>`,
      )
      expect(mark).toContain(`d='${heavy.roof.d}'`)
      expect(mark).toContain(`d='${heavy.plus.d}'`)
      expect(mark).toContain(`stroke='${colors.plum.toLowerCase()}'`)
    }
    expect(light).toContain(
      `stroke='${colors.plum.toLowerCase()}' stroke-width='8'`,
    )
    expect(dark).toContain(
      `stroke='${darkColors.text.toLowerCase()}' stroke-width='8'`,
    )
  })
})

describe('Plus features are marked in the guide', () => {
  test("The mark links in the page's language", () => {
    expect(plusPagePath('fi')).toBe('/kotivalo-plus/')
    expect(plusPagePath('sv')).toBe('/sv/kotivalo-plus/')
    expect(plusPagePath('en')).toBe('/en/kotivalo-plus/')
    // The name and the word come from the messages of the page's language.
    expect(component).toContain("uiText(names, 'plus_mark_label')")
    expect(component).toContain("uiText(names, 'plus_covered_chip')")
    expect(component).toContain('aria-label={name}')
  })

  test('The sidebar marks a Plus-only page', () => {
    for (const folder of ['', 'sv/', 'en/']) {
      expect(page(`${folder}muistutukset.mdx`)).toMatch(
        /sidebar:\n\s+badge:\n\s+text: Plus\n\s+class: plus-badge/,
      )
      expect(page(`${folder}kotivalo-plus.mdx`)).not.toContain('badge')
    }
  })
})
