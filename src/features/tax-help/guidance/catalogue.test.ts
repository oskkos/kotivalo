import { describe, expect, test } from 'vitest'
import { CATALOGUE, GUIDANCE_DOCUMENTS } from './catalogue.ts'
import text from './text.json'

describe('The guidance catalogue', () => {
  test('every id is unique and has text and an address', () => {
    const ids = CATALOGUE.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const { id, document } of CATALOGUE) {
      const section = (
        text.sections as Partial<
          Record<string, { url: string; sentences: string[] }>
        >
      )[id]
      expect(section).toBeDefined()
      expect(section?.sentences.length).toBeGreaterThan(0)
      const page = GUIDANCE_DOCUMENTS.find((entry) => entry.id === document)
      expect(section?.url.startsWith(page?.url ?? '?')).toBe(true)
    }
  })

  test('the saved text has no section the catalogue lacks', () => {
    expect(Object.keys(text.sections).sort()).toEqual(
      CATALOGUE.map(({ id }) => id).sort(),
    )
  })

  test('the two general sections are always included', () => {
    expect(
      CATALOGUE.filter(({ always }) => always).map(({ id }) => id),
    ).toEqual(['K10', 'K12'])
  })

  test('the text says when it was read', () => {
    expect(text.readOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
