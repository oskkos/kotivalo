import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  FRONT_PAGE_LABEL,
  SIDEBAR,
  SITE_TITLE,
  starlightLanguageOptions,
  starlightSidebar,
} from './sidebar.ts'

const docs = new URL('../src/content/docs/', import.meta.url)
const pagesIn = (folder: string) =>
  readdirSync(new URL(folder, docs))
    .filter((name) => name.endsWith('.mdx'))
    .map((name) => name.replace(/\.mdx$/, ''))
    .sort()

describe('The guide sidebar', () => {
  test('lists every page once, and no page that does not exist', () => {
    const listed = SIDEBAR.flatMap((group) => group.items)
    expect([...listed].sort()).toEqual(pagesIn('.'))
    expect(new Set(listed).size).toBe(listed.length)
  })

  // That every Finnish page has its translations is the drift check's
  // pairing check (pnpm guide:check).
  test('lists every page of the language folders that exist', () => {
    const listed = new Set(SIDEBAR.flatMap((group) => group.items))
    for (const language of ['sv', 'en']) {
      if (!existsSync(new URL(`${language}/`, docs))) {
        continue
      }
      for (const page of pagesIn(`${language}/`)) {
        expect(listed).toContain(page)
      }
    }
  })
})

describe('The guide in Swedish and English', () => {
  test('The sidebar in Swedish', () => {
    const sidebar = starlightSidebar()
    expect(sidebar.map((group) => group.translations.sv)).toEqual([
      'Allmänt',
      'Bostäder',
      'Kostnader och papper',
      'Hyresgäster',
      'Skatter',
    ])
    expect(sidebar[0].items[0]).toMatchObject({
      label: 'Etusivu',
      translations: { sv: 'Startsida', en: 'Home' },
    })
    expect(FRONT_PAGE_LABEL.sv).not.toBe('Etusivu')
  })

  // What astro.config.mjs passes to Starlight: a title for each locale's lang.
  test('The site title in Swedish and English', () => {
    const options = starlightLanguageOptions()
    expect(options.title).toEqual({
      fi: 'Kotivalo – Käyttöohje',
      sv: 'Kotivalo – Bruksanvisning',
      en: 'Kotivalo – User guide',
    })
    expect(Object.keys(options.title).sort()).toEqual(
      Object.values(options.locales)
        .map((locale) => locale.lang)
        .sort(),
    )
    expect(options.title).toEqual(SITE_TITLE)
  })

  test('The site config takes its language options from lib', () => {
    const config = readFileSync(
      new URL('../astro.config.mjs', import.meta.url),
      'utf8',
    )
    expect(config).toContain('...starlightLanguageOptions()')
    expect(config).not.toMatch(/^\s*(title|locales|sidebar):/m)
  })
})
