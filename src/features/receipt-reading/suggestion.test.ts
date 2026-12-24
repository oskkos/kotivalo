import { describe, expect, test } from 'vitest'
import type { ReceiptAnswer } from './instructions'
import { toSuggestion } from './suggestion'

const limits = { today: '2026-12-24', ownedFrom: '2025-01-01' }

const answer = (changes: Partial<ReceiptAnswer> = {}): ReceiptAnswer => ({
  kind: 'receipt',
  total: 64.15,
  date: '2026-11-14',
  vendor: 'Rauta-Esimerkki Oy',
  category: 'annual_repair',
  description: 'Seinämaali ja maalitela',
  ...changes,
})

describe('What a receipt reading fills in', () => {
  test('a receipt fills in the amount, the date, the category and the note', () => {
    expect(toSuggestion(answer(), limits)).toEqual({
      kind: 'receipt',
      amount: 6415,
      date: '2026-11-14',
      category: 'annual_repair',
      note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
    })
  })

  test('An invoice gives no date', () => {
    const suggestion = toSuggestion(
      answer({
        kind: 'invoice',
        total: 121.36,
        date: '2026-05-18',
        vendor: 'LV-Huolto J.Kork',
        description: 'Suihkuletkun vaihto',
      }),
      limits,
    )

    expect(suggestion).toEqual({
      kind: 'invoice',
      amount: 12136,
      date: null,
      category: 'annual_repair',
      note: 'Suihkuletkun vaihto · LV-Huolto J.Kork',
    })
  })

  test('A negative amount is left empty', () => {
    const suggestion = toSuggestion(
      answer({ total: -16.43, date: '2026-04-22' }),
      limits,
    )

    expect(suggestion.amount).toBeNull()
    expect(suggestion.date).toBe('2026-04-22')
  })

  test.each([0, 100_000, 99_999.995, 12.345, Number.NaN, Infinity])(
    'an amount of %s is left empty',
    (total) => {
      expect(toSuggestion(answer({ total }), limits).amount).toBeNull()
    },
  )

  test.each([
    [0.01, 1],
    [99_999.99, 9_999_999],
    [11.08, 1108],
    [0.1 + 0.2, 30],
    [1.1, 110],
  ])('euros %s are %s cents, only when exact', (total, cents) => {
    expect(toSuggestion(answer({ total }), limits).amount).toBe(cents)
  })

  test('A future date is left out', () => {
    const suggestion = toSuggestion(answer({ date: '2027-01-10' }), limits)

    expect(suggestion.date).toBeNull()
    expect(suggestion.amount).toBe(6415)
  })

  test('today is not in the future', () => {
    expect(toSuggestion(answer({ date: '2026-12-24' }), limits).date).toBe(
      '2026-12-24',
    )
  })

  test('A date before the ownership is left out', () => {
    const suggestion = toSuggestion(answer({ date: '2024-02-27' }), limits)

    expect(suggestion.date).toBeNull()
    expect(suggestion.amount).toBe(6415)
    expect(suggestion.category).toBe('annual_repair')
  })

  test.each(['14.11.2026', '2026-13-01', '2026-02-30', 'yesterday', ''])(
    'a date written as "%s" is left out',
    (date) => {
      expect(toSuggestion(answer({ date }), limits).date).toBeNull()
    },
  )

  test('A receipt without a category keeps the form’s category', () => {
    const suggestion = toSuggestion(
      answer({ total: 11.08, category: null }),
      limits,
    )

    expect(suggestion.amount).toBe(1108)
    expect(suggestion.category).toBeNull()
  })

  test('An offer fills in nothing', () => {
    expect(
      toSuggestion(answer({ kind: 'other', total: 8900 }), limits),
    ).toEqual({
      kind: 'other',
      amount: null,
      date: null,
      category: null,
      note: null,
    })
  })

  test('a housing charge invoice fills in nothing', () => {
    expect(
      toSuggestion(
        answer({ kind: 'housing_charge', total: 228, category: null }),
        limits,
      ),
    ).toEqual({
      kind: 'housing_charge',
      amount: null,
      date: null,
      category: null,
      note: null,
    })
  })

  test('A note without a description has the vendor', () => {
    const suggestion = toSuggestion(
      answer({ vendor: 'Tokmanni', description: 'x'.repeat(95) }),
      limits,
    )

    expect(suggestion.note).toBe('Tokmanni')
  })

  test('a note without a vendor is the description', () => {
    expect(toSuggestion(answer({ vendor: null }), limits).note).toBe(
      'Seinämaali ja maalitela',
    )
  })

  test('a note of nothing is null, and blanks count as nothing', () => {
    expect(
      toSuggestion(answer({ vendor: '  ', description: null }), limits).note,
    ).toBeNull()
  })

  test('a note is at most 200 characters', () => {
    const suggestion = toSuggestion(
      answer({ vendor: 'V'.repeat(150), description: 'D'.repeat(60) }),
      limits,
    )

    expect(suggestion.note).toBeNull()
    expect(toSuggestion(answer({ vendor: 'V'.repeat(201) }), limits).note).toBe(
      'Seinämaali ja maalitela',
    )
  })

  test('a description is tidied of line breaks', () => {
    expect(
      toSuggestion(
        answer({ description: 'Seinämaali\n  ja maalitela' }),
        limits,
      ).note,
    ).toBe('Seinämaali ja maalitela · Rauta-Esimerkki Oy')
  })
})
