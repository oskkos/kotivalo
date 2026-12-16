import { describe, expect, test } from 'vitest'
import { timeAxis } from './time-axis'

const texts = (from: string, to: string) =>
  timeAxis(from, to).map((label) => label.text)

describe('The rent and charges of a flat over time', () => {
  test('The years on the time axis', () => {
    const labels = timeAxis('2025-10', '2026-12')
    expect(labels.map((label) => label.text)).toEqual([
      '10/2025',
      '2026',
      '12/2026',
    ])
    // 2026 is at its January, 3 months of 15 in.
    expect(labels[1].x).toBeCloseTo((3 / 15) * 292)
    expect(labels[1].kind).toBe('year')
  })

  test('A time axis within one year', () => {
    const labels = timeAxis('2026-03', '2026-12')
    expect(labels.map((label) => label.text)).toEqual(['3/2026', '12/2026'])
    expect(labels.every((label) => label.kind === 'month')).toBe(true)
  })

  test('Ten years on the time axis', () => {
    const labels = timeAxis('2017-01', '2026-12')
    expect(labels.map((label) => label.text)).toEqual(
      Array.from({ length: 10 }, (_, i) => String(2017 + i)),
    )
  })

  test('a range that starts in December leaves out the month the year touches', () => {
    expect(texts('2025-12', '2026-12')).toEqual(['2026', '12/2026'])
    // With room for both, both stay.
    expect(texts('2025-12', '2026-04')).toEqual(['12/2025', '2026', '4/2026'])
  })

  test('a range that ends in January names its year, not the month', () => {
    const labels = timeAxis('2026-03', '2027-01')
    expect(labels.map((label) => label.text)).toEqual(['3/2026', '2027'])
    expect(labels[1].x).toBeCloseTo((10 / 11) * 292)
  })

  test('one month has one label', () => {
    expect(texts('2026-03', '2026-03')).toEqual(['3/2026'])
  })
})
