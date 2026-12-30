import { describe, expect, test } from 'vitest'
import { latestPublishedMonth } from './publication'

describe('The latest month published by a date', () => {
  test('before the 14th it is the month before last', () => {
    expect(latestPublishedMonth('2026-12-13')).toBe('2026-10-01')
    expect(latestPublishedMonth('2026-12-01')).toBe('2026-10-01')
  })

  test('from the 14th it is last month', () => {
    expect(latestPublishedMonth('2026-12-14')).toBe('2026-11-01')
    expect(latestPublishedMonth('2026-12-30')).toBe('2026-11-01')
  })

  test('in January it steps back into the year before', () => {
    expect(latestPublishedMonth('2027-01-13')).toBe('2026-11-01')
    expect(latestPublishedMonth('2027-01-14')).toBe('2026-12-01')
    expect(latestPublishedMonth('2027-02-05')).toBe('2026-12-01')
  })
})
