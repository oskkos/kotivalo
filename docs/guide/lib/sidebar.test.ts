import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  FRONT_PAGE_LABEL,
  SIDEBAR,
  SITE_TITLE,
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

  test('The site title in Swedish and English', () => {
    expect(SITE_TITLE).toEqual({
      fi: 'Kotivalo – Käyttöohje',
      sv: 'Kotivalo – Bruksanvisning',
      en: 'Kotivalo – User guide',
    })
  })
})
