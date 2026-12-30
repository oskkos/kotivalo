import { describe, expect, test } from 'vitest'
import { emptyTypedTerms, rentIncreaseTermsInput } from './schemas'

const TODAY = '2026-12-30'
const input = (terms: Partial<typeof emptyTypedTerms>) => ({
  propertyId: 'flat',
  tenancyId: 'tenancy',
  terms: { ...emptyTypedTerms, firstYear: '2028', ...terms },
})
const parse = (terms: Partial<typeof emptyTypedTerms>, today = TODAY) =>
  rentIncreaseTermsInput(today).safeParse(input(terms))
const reasons = (terms: Partial<typeof emptyTypedTerms>, today = TODAY) => {
  const result = parse(terms, today)
  return result.success
    ? []
    : result.error.issues.map((i) => [i.path.join('.'), i.message])
}

const index = {
  method: 'index' as const,
  referenceMonth: '2023-12',
  referenceFigure: '2316',
  referenceRent: '900',
}

describe("A tenancy's rent increase terms", () => {
  test('Index terms are stored', () => {
    const result = parse(index)
    expect(result.success && result.data.write).toEqual({
      reviewMonth: 1,
      firstYear: 2028,
      method: 'index',
      percentage: null,
      referenceMonth: '2023-12-01',
      referenceFigure: 2316,
      referenceRent: 90000,
    })
  })

  test('Percentage terms keep no index values', () => {
    const result = parse({
      ...index,
      method: 'percentage',
      percentage: '3',
      // Typed for the index before, and wrong now: dropped, not checked.
      referenceFigure: 'abc',
    })
    expect(result.success && result.data.write).toEqual({
      reviewMonth: 1,
      firstYear: 2028,
      method: 'percentage',
      percentage: 300,
      referenceMonth: null,
      referenceFigure: null,
      referenceRent: null,
    })
  })

  test('Other terms keep no values', () => {
    const result = parse({ ...index, method: 'other', percentage: '3' })
    expect(result.success && result.data.write).toMatchObject({
      method: 'other',
      percentage: null,
      referenceMonth: null,
      referenceFigure: null,
      referenceRent: null,
    })
  })

  test('A percentage over 20 is refused', () => {
    expect(reasons({ method: 'percentage', percentage: '25' })).toEqual([
      ['terms.percentage', 'increase_percentage_invalid'],
    ])
  })

  test('a percentage of 0, with three decimals or not a number is refused', () => {
    for (const percentage of ['0', '0,001', 'x', '', '-3']) {
      expect(reasons({ method: 'percentage', percentage })).toEqual([
        ['terms.percentage', 'increase_percentage_invalid'],
      ])
    }
  })

  test('the percentage limits and two decimals are accepted', () => {
    for (const [percentage, points] of [
      ['0,01', 1],
      ['20', 2000],
      ['3.25', 325],
    ] as const) {
      const result = parse({ method: 'percentage', percentage })
      expect(result.success && result.data.write.percentage).toBe(points)
    }
  })

  test('A reference month in the future is refused', () => {
    expect(reasons({ ...index, referenceMonth: '2027-02' })).toEqual([
      ['terms.referenceMonth', 'increase_reference_month_invalid'],
    ])
  })

  test('the current month and October 1951 are accepted, September 1951 and a bad month are not', () => {
    expect(reasons({ ...index, referenceMonth: '2026-12' })).toEqual([])
    expect(reasons({ ...index, referenceMonth: '1951-10' })).toEqual([])
    for (const referenceMonth of ['1951-09', '2026-13', '', '12/2023']) {
      expect(reasons({ ...index, referenceMonth })).toEqual([
        ['terms.referenceMonth', 'increase_reference_month_invalid'],
      ])
    }
  })

  test('A point figure with decimals is refused', () => {
    expect(reasons({ ...index, referenceFigure: '2316,5' })).toEqual([
      ['terms.referenceFigure', 'increase_figure_invalid'],
    ])
  })

  test('a point figure from 1 to 99 999 is accepted, 0 and 100 000 are not', () => {
    expect(reasons({ ...index, referenceFigure: '1' })).toEqual([])
    expect(reasons({ ...index, referenceFigure: '99 999' })).toEqual([])
    for (const referenceFigure of ['0', '100000', '', 'x']) {
      expect(reasons({ ...index, referenceFigure })).toEqual([
        ['terms.referenceFigure', 'increase_figure_invalid'],
      ])
    }
  })

  test('the reference rent is a rent', () => {
    expect(reasons({ ...index, referenceRent: '900,50' })).toEqual([])
    expect(reasons({ ...index, referenceRent: 'x' })).toEqual([
      ['terms.referenceRent', 'amount_invalid'],
    ])
  })

  test("the first year's limits", () => {
    expect(reasons({ method: 'other', firstYear: '2000' })).toEqual([])
    expect(reasons({ method: 'other', firstYear: '2100' })).toEqual([])
    for (const firstYear of ['1999', '2101', '', '28', '2028,5']) {
      expect(reasons({ method: 'other', firstYear })).toEqual([
        ['terms.firstYear', 'increase_first_year_invalid'],
      ])
    }
  })

  test('the review month is a month', () => {
    for (const reviewMonth of ['0', '13', '', 'x']) {
      expect(reasons({ method: 'other', reviewMonth })).toEqual([
        ['terms.reviewMonth', 'date_invalid'],
      ])
    }
    expect(reasons({ method: 'other', reviewMonth: '12' })).toEqual([])
  })
})
