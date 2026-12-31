// The real list against the messages and the guide's files.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { locales } from '#/paraglide/runtime.js'
import { ENTRIES, type Entry, type EntryId } from './entries'
import { TEXTS } from './texts'

const ROOT = join(import.meta.dirname, '../../..')

function messages(locale: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(join(ROOT, 'messages', `${locale}.json`), 'utf8'),
  ) as Record<string, unknown>
}

/** The entries that are under an older one. */
function outOfOrder(entries: readonly Entry[]): string[] {
  return entries
    .slice(1)
    .filter((entry, above) => entry.month > (entries[above]?.month ?? ''))
    .map((entry) => entry.id)
}

/** The message keys an entry needs. */
function keys(entry: Entry): string[] {
  const key = `whats_new_${entry.id.replaceAll('-', '_')}`
  return entry.size === 'big'
    ? [`${key}_title`, `${key}_text`]
    : [`${key}_text`]
}

/** The entry's texts as the map's functions give them, title first. */
function shown(id: EntryId): string[] {
  const texts: { title?: () => string; text: () => string } = TEXTS[id]
  return (texts.title ? [texts.title, texts.text] : [texts.text]).map((text) =>
    text(),
  )
}

describe('The entries of what is new', () => {
  test('Every entry has its texts', () => {
    const missing = locales.flatMap((locale) => {
      const all = messages(locale)
      return ENTRIES.flatMap(keys)
        .filter((key) => !all[key])
        .map((key) => `${locale} ${key}`)
    })
    expect(missing).toEqual([])
    // The map gives the messages of those keys.
    const finnish = messages('fi')
    expect(ENTRIES.map((entry) => shown(entry.id))).toEqual(
      ENTRIES.map((entry) => keys(entry).map((key) => finnish[key])),
    )
    expect(new Set(ENTRIES.map((entry) => entry.id)).size).toBe(ENTRIES.length)
  })

  test("An entry's guide page exists", () => {
    const missing = ENTRIES.filter((entry) => entry.size === 'big')
      .map((entry) => `${entry.guide}.mdx`)
      .filter(
        (page) => !existsSync(join(ROOT, 'docs/guide/src/content/docs', page)),
      )
    expect(missing).toEqual([])
  })

  test('The list is in order', () => {
    expect(outOfOrder(ENTRIES)).toEqual([])
    expect(
      outOfOrder([
        { id: 'a', month: '2026-12', size: 'improvement', plus: false },
        { id: 'b', month: '2027-01', size: 'improvement', plus: false },
      ]),
    ).toEqual(['b'])
  })
})
