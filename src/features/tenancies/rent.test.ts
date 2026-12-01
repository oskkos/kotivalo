import { describe, expect, test } from 'vitest'
import {
  fillsBeforeFirst,
  suggestedRent,
  validateRentDate,
  validateTenancyPeriodDate,
} from './rent'

const period = (validFrom: string, validTo: string | null, value: number) => ({
  validFrom,
  validTo,
  value,
})

describe('the date of a new rent', () => {
  const tenancy = { validFrom: '2025-03-15', validTo: '2027-01-31' }

  test('the first of a month or the start day inside the tenancy', () => {
    const limits = {
      tenancy,
      starts: ['2025-03-15'],
    }
    expect(validateRentDate('2026-03-01', limits)).toBeUndefined()
    expect(validateRentDate('2025-03-15', limits)).toBeUndefined()
    expect(validateRentDate('2027-01-01', limits)).toBeUndefined()
  })

  test('refused in the order of the rules', () => {
    const limits = {
      tenancy,
      starts: ['2025-03-15', '2026-03-01'],
    }
    expect(validateRentDate('2026-03-15', limits)).toBe(
      'amount_date_not_month_start',
    )
    expect(validateRentDate('2025-01-01', limits)).toBe(
      'rent_date_before_tenancy',
    )
    expect(validateRentDate('2027-02-01', limits)).toBe(
      'rent_date_after_tenancy',
    )
    expect(validateRentDate('2025-06-01', limits)).toBe('amount_date_too_early')
  })

  test('a date before the first period fills the months up to it', () => {
    const migrated = { validFrom: '2024-06-01', validTo: null }
    const limits = {
      tenancy: migrated,
      starts: ['2025-01-01', '2026-03-01'],
    }
    expect(validateRentDate('2024-06-01', limits)).toBeUndefined()
    expect(validateRentDate('2024-09-01', limits)).toBeUndefined()
    expect(fillsBeforeFirst('2024-06-01', limits.starts[0])).toBe(true)
    expect(validateRentDate('2024-09-15', limits)).toBe(
      'amount_date_not_month_start',
    )
    expect(validateRentDate('2024-05-01', limits)).toBe(
      'rent_date_before_tenancy',
    )
    expect(fillsBeforeFirst('2025-01-01', limits.starts[0])).toBe(false)
    expect(validateRentDate('2025-06-01', limits)).toBe('amount_date_too_early')
  })

  test('an open-ended tenancy has no last day', () => {
    expect(
      validateRentDate('2040-01-01', {
        tenancy: { validFrom: '2025-03-01', validTo: null },
        starts: [],
      }),
    ).toBeUndefined()
  })

  test('Correcting an earlier rent period', () => {
    const limits = {
      tenancy: { validFrom: '2025-03-01', validTo: null },
      starts: ['2025-03-01', '2026-01-01'],
    }
    expect(validateRentDate('2025-03-01', limits)).toBeUndefined()
    expect(validateRentDate('2026-01-01', limits)).toBeUndefined()
    expect(validateRentDate('2025-06-01', limits)).toBe('amount_date_too_early')
  })
})

describe('the suggested rent of a new tenancy', () => {
  const pekka = {
    validFrom: '2023-06-01',
    rents: [period('2023-06-01', null, 82000)],
  }
  const aino = {
    validFrom: '2025-03-01',
    rents: [
      period('2025-03-01', '2026-02-28', 85000),
      period('2026-03-01', null, 89000),
    ],
  }

  test('the latest rent of the tenancy that starts last before the start', () => {
    expect(suggestedRent([aino, pekka], '2027-01-01')).toBe(89000)
    expect(suggestedRent([aino, pekka], '2024-01-01')).toBe(82000)
  })

  test('none before the first tenancy, or without a rent', () => {
    expect(suggestedRent([aino, pekka], '2023-01-01')).toBeUndefined()
    expect(suggestedRent([], '2027-01-01')).toBeUndefined()
    expect(
      suggestedRent([{ validFrom: '2025-03-01', rents: [] }], '2027-01-01'),
    ).toBeUndefined()
  })
})

describe('the date of a new occupants or fee period', () => {
  const tenancy = { validFrom: '2025-03-15', validTo: '2027-01-31' }

  test('the first of a month or the start day inside the tenancy', () => {
    const limits = { tenancy, latestStart: undefined }
    expect(validateTenancyPeriodDate('2026-02-01', limits)).toBeUndefined()
    expect(validateTenancyPeriodDate('2025-03-15', limits)).toBeUndefined()
    expect(validateTenancyPeriodDate('2026-02-10', limits)).toBe(
      'amount_date_not_month_start',
    )
    expect(validateTenancyPeriodDate('2025-03-01', limits)).toBe(
      'rent_date_before_tenancy',
    )
    expect(validateTenancyPeriodDate('2027-02-01', limits)).toBe(
      'rent_date_after_tenancy',
    )
  })

  test('not before the latest period, on its start it corrects it', () => {
    const limits = { tenancy, latestStart: '2026-06-01' }
    expect(validateTenancyPeriodDate('2026-06-01', limits)).toBeUndefined()
    expect(validateTenancyPeriodDate('2026-07-01', limits)).toBeUndefined()
    expect(validateTenancyPeriodDate('2026-05-01', limits)).toBe(
      'amount_date_too_early',
    )
  })

  test('a date before the first period is not a fill', () => {
    expect(
      validateTenancyPeriodDate('2025-04-01', {
        tenancy,
        latestStart: '2026-02-01',
      }),
    ).toBe('amount_date_too_early')
  })
})
