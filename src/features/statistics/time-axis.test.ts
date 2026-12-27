import { describe, expect, test } from 'vitest'
import { timeAxis } from './time-axis'

/** The width of the chart's plot. */
const PLOT = 282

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
    expect(labels[1].x).toBeCloseTo((3 / 15) * PLOT)
    expect(labels[1].kind).toBe('year')
  })

  test('A time axis within one year', () => {
    const labels = timeAxis('2026-03', '2026-12')
    expect(labels.map((label) => label.text)).toEqual(['03/2026', '12/2026'])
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
    expect(texts('2025-12', '2026-04')).toEqual(['12/2025', '2026', '04/2026'])
  })

  test('a range that ends in January names its year, not the month', () => {
    const labels = timeAxis('2026-03', '2027-01')
    expect(labels.map((label) => label.text)).toEqual(['03/2026', '2027'])
    expect(labels[1].x).toBeCloseTo((10 / 11) * PLOT)
  })

  test('each year is at its January and no label touches another, in every range of the window', () => {
    // The line starts at the earliest in January nine years back.
    const month = (i: number) =>
      `${String(2018 + Math.floor(i / 12))}-${String((i % 12) + 1).padStart(2, '0')}`
    const problems: string[] = []
    for (let to = 108; to < 120; to++) {
      for (let from = 0; from <= to; from++) {
        const range = `${month(from)}–${month(to)}`
        const labels = timeAxis(month(from), month(to))
        const januaries = Array.from({ length: 10 }, (_, i) => i * 12).filter(
          (i) => i >= from,
        )
        const years = labels.filter((label) => label.kind === 'year')
        januaries.forEach((january, i) => {
          const x = ((january - from) / (to - from + 1)) * PLOT
          if (
            years.at(i)?.text !== String(2018 + january / 12) ||
            Math.abs(years[i].x - x) > 0.001
          ) {
            problems.push(`${range}: ${month(january)} is not at its January`)
          }
        })
        // 6 units a character; the drawing ends 304 units from the plot's left edge.
        const ends = labels.map(({ text, x, anchor }) =>
          anchor === 'start'
            ? [x, x + text.length * 6]
            : [x - text.length * 6, x],
        )
        ends.forEach(([, end], i) => {
          if (end > (ends.at(i + 1)?.[0] ?? 304)) {
            problems.push(`${range}: ${labels[i].text} does not fit`)
          }
        })
      }
    }
    expect(problems).toEqual([])
  })

  test('one month has one label', () => {
    expect(texts('2026-03', '2026-03')).toEqual(['03/2026'])
  })
})
