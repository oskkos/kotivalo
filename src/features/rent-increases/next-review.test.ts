import { describe, expect, test } from 'vitest'
import { nextReviewDate } from './next-review'

const running = { validTo: null }

describe('The next review date', () => {
  test('The first review is in the first year', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2028 },
        running,
        ['2024-01-01'],
        '2026-12-30',
      ),
    ).toBe('2028-01-01')
  })

  test('A review date that has passed moves to the next year', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        running,
        ['2024-01-01'],
        '2027-01-05',
      ),
    ).toBe('2028-01-01')
  })

  test('A rent already changed on the review date', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        running,
        ['2024-01-01', '2027-01-01'],
        '2026-12-10',
      ),
    ).toBe('2028-01-01')
  })

  test('A later rent change is already saved', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        running,
        ['2024-01-01', '2027-03-01'],
        '2026-12-30',
      ),
    ).toBe('2028-01-01')
  })

  test('A tenancy that has not started', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        running,
        ['2027-06-01'],
        '2026-12-30',
      ),
    ).toBe('2028-01-01')
  })

  test('A tenancy that ends before the review has none', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        { validTo: '2027-06-30' },
        ['2024-01-01'],
        '2027-02-01',
      ),
    ).toBeUndefined()
  })

  test('today itself is not after today', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 3, firstYear: 2020 },
        running,
        [],
        '2027-03-01',
      ),
    ).toBe('2028-03-01')
  })

  test('several years of changes on the review dates are skipped', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 1, firstYear: 2027 },
        running,
        ['2027-01-01', '2028-01-01', '2029-01-01'],
        '2026-12-10',
      ),
    ).toBe('2030-01-01')
  })

  test('a review in the tenancy’s last month still counts', () => {
    expect(
      nextReviewDate(
        { reviewMonth: 6, firstYear: 2027 },
        { validTo: '2027-06-30' },
        [],
        '2027-02-01',
      ),
    ).toBe('2027-06-01')
  })
})
