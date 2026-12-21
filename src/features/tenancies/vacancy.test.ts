import { describe, expect, test } from 'vitest'
import { vacantMonth } from './vacancy'

describe('vacantMonth', () => {
  test('is vacant with no tenancy at all', () => {
    expect(vacantMonth([], '2025-10')).toBe(true)
  })

  test('is not vacant in the month a tenancy ends on its last day', () => {
    const tenancies = [{ validFrom: '2025-01-01', validTo: '2025-09-30' }]
    expect(vacantMonth(tenancies, '2025-09')).toBe(false)
    expect(vacantMonth(tenancies, '2025-10')).toBe(true)
  })

  test('is not vacant in the month a tenancy ends on its first day', () => {
    const tenancies = [{ validFrom: '2025-01-01', validTo: '2025-09-01' }]
    expect(vacantMonth(tenancies, '2025-09')).toBe(false)
    expect(vacantMonth(tenancies, '2025-10')).toBe(true)
  })

  test('is not vacant in the month a tenancy starts on its last day', () => {
    const tenancies = [{ validFrom: '2025-10-31', validTo: null }]
    expect(vacantMonth(tenancies, '2025-10')).toBe(false)
    expect(vacantMonth(tenancies, '2025-09')).toBe(true)
  })

  test('is not vacant during an open-ended tenancy', () => {
    const tenancies = [{ validFrom: '2025-03-15', validTo: null }]
    expect(vacantMonth(tenancies, '2030-01')).toBe(false)
  })

  test('is vacant in the gap between two tenancies', () => {
    const tenancies = [
      { validFrom: '2025-01-01', validTo: '2025-06-15' },
      { validFrom: '2025-09-01', validTo: null },
    ]
    expect(vacantMonth(tenancies, '2025-07')).toBe(true)
    expect(vacantMonth(tenancies, '2025-08')).toBe(true)
    expect(vacantMonth(tenancies, '2025-06')).toBe(false)
    expect(vacantMonth(tenancies, '2025-09')).toBe(false)
  })
})
