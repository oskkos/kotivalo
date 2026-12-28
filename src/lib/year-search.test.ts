import { describe, expect, test } from 'vitest'
import { yearSearch } from './year-search'

describe('the year in an address', () => {
  test('a year is kept', () => {
    expect(yearSearch.parse({ year: 2025 })).toEqual({ year: 2025 })
  })

  test.each([1999, 2101, 2025.5, 'abc', null, undefined])(
    '%s is ignored',
    (year) => {
      expect(yearSearch.parse({ year }).year).toBeUndefined()
    },
  )
})
