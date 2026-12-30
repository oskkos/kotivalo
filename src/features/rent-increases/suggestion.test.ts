import { describe, expect, test } from 'vitest'
import {
  indexSuggestion,
  MAX_FIGURE,
  MAX_RENT_CENTS,
  percentageSuggestion,
  roundedRatio,
} from './suggestion'

const terms = {
  referenceMonth: '2023-12-01',
  referenceFigure: 2316,
  referenceRent: 90000,
}

const kinds = (s: ReturnType<typeof indexSuggestion>) =>
  s.options.map((o) => [o.kind, o.amount])

describe('The suggested rent from the index', () => {
  test('The latest year and the whole change', () => {
    const suggestion = indexSuggestion({
      currentRent: 90000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
    })
    expect(kinds(suggestion)).toEqual([
      ['latest_year', 92932],
      ['whole_change', 93614],
    ])
    expect(suggestion.noRoom).toBe(false)
    expect(suggestion.options[0]).toMatchObject({
      changeTenths: 33,
      formula: {
        rent: 90000,
        latestFigure: 2409,
        baseFigure: 2333,
        latestMonth: '2026-11-01',
        baseMonth: '2025-11-01',
      },
    })
    expect(suggestion.options[1]).toMatchObject({
      changeTenths: 40,
      formula: {
        rent: 90000,
        latestFigure: 2409,
        baseFigure: 2316,
        baseMonth: '2023-12-01',
      },
    })
  })

  test("The previous increase's figure is the comparison", () => {
    const suggestion = indexSuggestion({
      currentRent: 92000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
      previous: { month: '2026-05-01', figure: 2390 },
    })
    expect(kinds(suggestion)).toEqual([
      ['latest_year', 92731],
      ['whole_change', 93614],
    ])
    expect(suggestion.options[0]?.formula.baseFigure).toBe(2390)
    expect(suggestion.options[0]?.formula.baseMonth).toBe('2026-05-01')
  })

  test('an earlier previous figure is not the comparison', () => {
    const suggestion = indexSuggestion({
      currentRent: 90000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
      previous: { month: '2025-03-01', figure: 2380 },
    })
    expect(suggestion.options[0]?.formula.baseFigure).toBe(2333)
  })

  test('without a figure a year earlier the previous one is the comparison', () => {
    const suggestion = indexSuggestion({
      currentRent: 90000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      previous: { month: '2026-05-01', figure: 2390 },
    })
    expect(suggestion.options[0]?.formula.baseFigure).toBe(2390)
  })

  test('without any comparison only the whole change is offered', () => {
    const suggestion = indexSuggestion({
      currentRent: 90000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
    })
    expect(kinds(suggestion)).toEqual([['whole_change', 93614]])
  })

  test('The latest year is capped by the whole change', () => {
    const suggestion = indexSuggestion({
      currentRent: 93000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
    })
    expect(kinds(suggestion)).toEqual([['whole_change', 93614]])
  })

  test('A fall in the last year offers only the whole change', () => {
    const suggestion = indexSuggestion({
      currentRent: 90000,
      terms,
      latest: { month: '2025-11-01', figure: 2333 },
      yearEarlier: { month: '2024-11-01', figure: 2334 },
    })
    expect(kinds(suggestion)).toEqual([['whole_change', 90661]])
  })

  test('No room for an increase', () => {
    const suggestion = indexSuggestion({
      currentRent: 95000,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
    })
    expect(suggestion).toEqual({ options: [], noRoom: true })
  })

  test('an amount equal to the current rent is not an increase', () => {
    const suggestion = indexSuggestion({
      currentRent: 93614,
      terms,
      latest: { month: '2026-11-01', figure: 2409 },
      yearEarlier: { month: '2025-11-01', figure: 2333 },
    })
    expect(suggestion.noRoom).toBe(true)
  })
})

describe('The suggested rent from a percentage', () => {
  test('Three percent', () => {
    expect(percentageSuggestion(92000, 300)).toEqual({
      amount: 94760,
      basisPoints: 300,
    })
  })

  test('rounds to the cent, halves up', () => {
    // 100,01 × 1,005 = 100,51005
    expect(percentageSuggestion(10001, 50).amount).toBe(10051)
    // 100,50 × 1,01 = 101,505
    expect(percentageSuggestion(10050, 100).amount).toBe(10151)
  })
})

describe('The exact integer rounding', () => {
  test('rounds halves up and is exact at the largest rent and figure', () => {
    expect(roundedRatio(1, 1, 2)).toBe(1)
    expect(roundedRatio(3, 1, 2)).toBe(2)
    expect(roundedRatio(1, 1, 3)).toBe(0)
    // The same rent and figure: unchanged, whatever the size.
    expect(roundedRatio(MAX_RENT_CENTS, MAX_FIGURE - 1, MAX_FIGURE - 1)).toBe(
      MAX_RENT_CENTS,
    )
    expect(roundedRatio(MAX_RENT_CENTS, MAX_FIGURE - 1, MAX_FIGURE - 2)).toBe(
      Math.round((MAX_RENT_CENTS * (MAX_FIGURE - 1)) / (MAX_FIGURE - 2)),
    )
  })

  test('the product stays under 2^53 at the bounds', () => {
    expect(Number.isSafeInteger(2 * MAX_RENT_CENTS * (MAX_FIGURE - 1))).toBe(
      true,
    )
  })

  test('a value past the bound is refused instead of rounded wrongly', () => {
    expect(() => roundedRatio(2 ** 52, 3, 2)).toThrow(RangeError)
  })
})
