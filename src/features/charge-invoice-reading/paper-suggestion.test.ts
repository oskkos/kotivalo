import { describe, expect, test } from 'vitest'
import { toPaperSuggestion } from './paper-suggestion'

const TODAY = '2026-12-28'

const answer = (more: Record<string, unknown> = {}) => ({
  name: 'Tiedote' as string | null,
  date: null as string | null,
  about_date: null as string | null,
  category: null,
  ...more,
})

describe('What a housing company paper fills in', () => {
  test("A paper's own date comes before the meeting's", () => {
    expect(
      toPaperSuggestion(
        answer({ date: '2025-12-17', about_date: '2025-12-16' }),
        TODAY,
      ).date,
    ).toBe('2025-12-17')
  })

  test('Minutes are dated by the meeting', () => {
    expect(
      toPaperSuggestion(
        answer({ category: 'minutes', about_date: '2026-04-21' }),
        TODAY,
      ),
    ).toMatchObject({ date: '2026-04-21', category: 'minutes' })
  })

  test('A statement without a signing date is dated by its financial year', () => {
    expect(
      toPaperSuggestion(answer({ about_date: '2024-12-31' }), TODAY).date,
    ).toBe('2024-12-31')
  })

  test('A paper without a date keeps today', () => {
    expect(toPaperSuggestion(answer(), TODAY)).toEqual({
      name: 'Tiedote',
      date: null,
      category: null,
    })
  })

  test('A date over a year ahead is left out', () => {
    expect(toPaperSuggestion(answer({ date: '2027-12-28' }), TODAY).date).toBe(
      '2027-12-28',
    )
    expect(
      toPaperSuggestion(answer({ date: '2027-12-29' }), TODAY).date,
    ).toBeNull()
  })

  test('A date that is too far ahead leaves the other one to be used', () => {
    expect(
      toPaperSuggestion(
        answer({ date: '2034-12-31', about_date: '2026-12-31' }),
        TODAY,
      ).date,
    ).toBe('2026-12-31')
  })

  test('A date that is not a date is left out', () => {
    for (const date of ['2026-02-30', '28.12.2026', '', '2026-13-01']) {
      expect(toPaperSuggestion(answer({ date }), TODAY).date).toBeNull()
    }
  })

  test('A name that is too long is left out', () => {
    expect(
      toPaperSuggestion(answer({ name: 'a'.repeat(101) }), TODAY).name,
    ).toBeNull()
    expect(
      toPaperSuggestion(answer({ name: 'a'.repeat(100) }), TODAY).name,
    ).toHaveLength(100)
  })

  test('A name is trimmed, and an empty one is left out', () => {
    expect(
      toPaperSuggestion(answer({ name: '  Tilinpäätös 2022 ' }), TODAY).name,
    ).toBe('Tilinpäätös 2022')
    expect(toPaperSuggestion(answer({ name: '   ' }), TODAY).name).toBeNull()
    expect(toPaperSuggestion(answer({ name: null }), TODAY).name).toBeNull()
  })
})
