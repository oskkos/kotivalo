import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/ownership/periods'
import type { ImprovementDeduction } from '#/server/db/schema'
import { improvementYear } from './improvements'
import {
  flatYear,
  type FlatYearInput,
  type Holder,
  type SummaryEntry,
} from './summary'

const ANNIKA: Holder = { kind: 'owner', userId: 'annika' }
const WHOLE: Holder = { kind: 'whole' }
/** Late enough that every year asked is a past one. */
const LATER = '2040-01-01'

/** Annika's ownership as periods: `[share, from, to]` each. */
const ownership = (...spans: [number, string, string | null][]): Period[] =>
  spans.map(([share, validFrom, validTo]) => ({
    validFrom,
    validTo,
    reason: null,
    shares: [{ userId: 'annika', share }],
  }))

const improvement = (
  amount: number,
  date: string,
  improvementDeduction: ImprovementDeduction | null = 'ten_year',
  id = `improvement-${date}`,
): SummaryEntry => ({
  id,
  category: 'improvement',
  note: null,
  amount,
  date,
  improvementDeduction,
})

const input = (
  owners: readonly Period[],
  entries: readonly SummaryEntry[],
): FlatYearInput => ({
  propertyId: 'flat',
  housingCompany: { name: null, businessId: null, apartmentNumber: null },
  ownership: owners,
  tenancies: [],
  payments: [],
  entries,
  charges: { exceptions: {}, maintenance: [], financing: [] },
  treatments: [],
  usageCharges: [],
})

/** The improvements' tenths part of row 2.5, cents (0 when it is left out). */
const tenths = (
  data: FlatYearInput,
  year: number,
  holder: Holder = ANNIKA,
  today = LATER,
) =>
  flatYear(data, holder, year, today).rows['2.5'].parts.find(
    (part) => part.key === 'improvement_tenths',
  )?.cents ?? 0

describe('Ten-year deduction of an improvement', () => {
  test('Ten years and no more', () => {
    const data = input(ownership([5000, '2020-01-01', null]), [
      improvement(1200000, '2024-09-15'),
    ])
    for (let year = 2024; year <= 2033; year++) {
      expect(tenths(data, year)).toBe(60000)
    }
    expect(tenths(data, 2034)).toBe(0)
    expect(tenths(data, 2023)).toBe(0)
  })

  test('The tenths of a year are rounded once', () => {
    const data = input(ownership([3333, '2025-01-01', null]), [
      improvement(10000, '2025-02-01', 'ten_year', 'a'),
      improvement(10000, '2025-08-01', 'ten_year', 'b'),
    ])
    expect(tenths(data, 2025)).toBe(667)
  })

  test('A share bought later does not add to the tenth', () => {
    const data = input(
      ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [10000, '2025-07-01', null],
      ),
      [improvement(1200000, '2025-03-10')],
    )
    expect(tenths(data, 2025)).toBe(60000)
    expect(tenths(data, 2026)).toBe(60000)
  })

  test('Selling part of the share', () => {
    const data = input(
      ownership(
        [10000, '2024-01-01', '2026-06-30'],
        [5000, '2026-07-01', null],
      ),
      [improvement(1200000, '2024-03-10')],
    )
    expect(tenths(data, 2025)).toBe(120000)
    expect(tenths(data, 2026)).toBe(60000)
    expect(
      flatYear(data, ANNIKA, 2026, LATER).outside.improvementRemainder,
    ).toBe(480000)
    // The remainder goes once, in the year the share fell.
    expect(tenths(data, 2027)).toBe(60000)
    expect(
      flatYear(data, ANNIKA, 2027, LATER).outside.improvementRemainder,
    ).toBe(0)
  })

  test('Selling the whole share', () => {
    const data = input(
      ownership([10000, '2024-01-01', '2026-06-30'], [0, '2026-07-01', null]),
      [improvement(1200000, '2024-03-10')],
    )
    const sold = flatYear(data, ANNIKA, 2026, LATER)
    expect(
      sold.rows['2.5'].parts.some((part) => part.key === 'improvement_tenths'),
    ).toBe(false)
    expect(sold.outside.improvementRemainder).toBe(960000)
  })

  test('Selling the whole share on 31 December', () => {
    const data = input(
      [
        ...ownership([10000, '2024-01-01', '2026-12-31']),
        {
          validFrom: '2027-01-01',
          validTo: null,
          reason: null,
          shares: [{ userId: 'buyer', share: 10000 }],
        },
      ],
      [improvement(1200000, '2024-03-10')],
    )
    const sold = flatYear(data, ANNIKA, 2026, LATER)
    // The year's tenth is deducted, the seven after it go with the share.
    expect(tenths(data, 2026)).toBe(120000)
    expect(sold.outside.improvementRemainder).toBe(840000)
    expect(sold.included).toBe(true)
    expect(flatYear(data, ANNIKA, 2027, LATER).included).toBe(false)
  })

  test('a partial sale on 31 December shows the remainder once', () => {
    const data = input(
      ownership(
        [10000, '2024-01-01', '2026-12-31'],
        [5000, '2027-01-01', null],
      ),
      [improvement(1200000, '2024-03-10')],
    )
    expect(tenths(data, 2026)).toBe(120000)
    expect(
      flatYear(data, ANNIKA, 2026, LATER).outside.improvementRemainder,
    ).toBe(420000)
    expect(tenths(data, 2027)).toBe(60000)
    expect(
      flatYear(data, ANNIKA, 2027, LATER).outside.improvementRemainder,
    ).toBe(0)
  })

  test('the turn of the year counts only once it has come', () => {
    const data = input(
      ownership(
        [10000, '2024-01-01', '2026-12-31'],
        [5000, '2027-01-01', null],
      ),
      [improvement(1200000, '2024-03-10')],
    )
    expect(
      flatYear(data, ANNIKA, 2026, '2026-12-31').outside.improvementRemainder,
    ).toBe(0)
    expect(
      flatYear(data, ANNIKA, 2026, '2027-01-01').outside.improvementRemainder,
    ).toBe(420000)
  })

  test('An improvement before the share is not counted', () => {
    const data = input(ownership([5000, '2025-07-01', null]), [
      improvement(1200000, '2025-03-10'),
    ])
    for (let year = 2025; year <= 2035; year++) {
      expect(tenths(data, year)).toBe(0)
      expect(
        flatYear(data, ANNIKA, year, LATER).outside.improvementRemainder,
      ).toBe(0)
    }
  })

  test("The whole flat's tenth", () => {
    const data = input(
      [
        {
          validFrom: '2025-01-01',
          validTo: null,
          reason: null,
          shares: [
            { userId: 'annika', share: 5000 },
            { userId: 'jussi', share: 5000 },
          ],
        },
      ],
      [improvement(1200000, '2025-05-20')],
    )
    expect(tenths(data, 2025, WHOLE)).toBe(120000)
    expect(tenths(data, 2025, ANNIKA)).toBe(60000)
  })

  test('the share falling in the year paid moves the whole fall', () => {
    const data = input(
      ownership(
        [10000, '2024-01-01', '2025-06-30'],
        [5000, '2025-07-01', null],
      ),
      [improvement(1200000, '2025-03-10')],
    )
    expect(tenths(data, 2025)).toBe(60000)
    expect(
      flatYear(data, ANNIKA, 2025, LATER).outside.improvementRemainder,
    ).toBe(600000)
  })

  test('the end of the current year is today', () => {
    const data = input(
      ownership(
        [10000, '2024-01-01', '2026-06-30'],
        [5000, '2026-07-01', null],
      ),
      [improvement(1200000, '2024-03-10')],
    )
    // Before the sale the full share still counts this year.
    expect(tenths(data, 2026, ANNIKA, '2026-05-01')).toBe(120000)
    expect(tenths(data, 2026, ANNIKA, '2026-08-01')).toBe(60000)
  })

  test('an improvement saved without a choice is deducted in tenths', () => {
    const data = input(ownership([10000, '2024-01-01', null]), [
      improvement(1200000, '2024-03-10', null),
    ])
    expect(tenths(data, 2025)).toBe(120000)
  })

  test('each tenth knows which of the ten it is', () => {
    const { tenths: items } = improvementYear(
      [improvement(1200000, '2024-09-15')],
      ownership([5000, '2020-01-01', null]),
      ANNIKA,
      2026,
      LATER,
    )
    expect(items).toMatchObject([
      {
        row: '2.5',
        part: 'improvement_tenths',
        cents: 1200000,
        share: 5000,
        divisor: 10,
        source: { kind: 'entry', tenth: 3 },
      },
    ])
  })

  test("a former owner's year has the tenths of the own days", () => {
    const data = input(
      ownership([5000, '2024-01-01', '2025-06-30'], [0, '2025-07-01', null]),
      [improvement(1200000, '2024-03-10')],
    )
    const own = (year: number) =>
      flatYear(data, ANNIKA, year, LATER, { ownDaysOnly: true })
    expect(
      own(2024).rows['2.5'].parts.find((p) => p.key === 'improvement_tenths')
        ?.cents,
    ).toBe(60000)
    // Sold in 2025: that year's tenth and the eight after go with the share.
    expect(own(2025).rows['2.5'].cents).toBe(0)
    expect(own(2025).outside.improvementRemainder).toBe(540000)
  })
})

describe('Improvements added to the acquisition cost', () => {
  test('only in the year paid, at the share on the date paid', () => {
    const data = input(ownership([5000, '2024-01-01', null]), [
      improvement(120000, '2025-04-02', 'acquisition_cost'),
    ])
    expect(flatYear(data, ANNIKA, 2025, LATER).outside.improvements).toBe(60000)
    expect(flatYear(data, ANNIKA, 2026, LATER).outside.improvements).toBe(0)
    expect(tenths(data, 2025)).toBe(0)
  })
})
