import { describe, expect, test } from 'vitest'
import { saveSummaryInput, summaryFields } from './schemas'

const ref = {
  propertyId: 'flat',
  documentId: 'doc',
  version: 'v1',
}
const point = (text: string) => ({ index: 0, text, status: 'info' as const })
const date = (more: Record<string, string> = {}) => ({
  index: 0,
  date: '8.9.2026',
  time: '17.00',
  what: 'Tilaisuus',
  ...more,
})
const reasonOf = (result: {
  success: boolean
  error?: { issues: { message: string }[] }
}) => result.error?.issues[0].message

describe("Correcting a paper's summary", () => {
  test('A point has its text, at most 300 characters', () => {
    const parse = (text: string) =>
      summaryFields.safeParse({ points: [point(text)], dates: [] })

    expect(parse('Lukitus uusitaan.').success).toBe(true)
    expect(parse('x'.repeat(300)).success).toBe(true)
    expect(reasonOf(parse('   '))).toBe('summary_text_required')
    expect(reasonOf(parse('x'.repeat(301)))).toBe('summary_text_too_long')
  })

  test('A date has its description, at most 200 characters', () => {
    const parse = (what: string) =>
      summaryFields.safeParse({ points: [], dates: [date({ what })] })

    expect(parse('x'.repeat(200)).success).toBe(true)
    expect(reasonOf(parse(''))).toBe('summary_what_required')
    expect(reasonOf(parse('x'.repeat(201)))).toBe('summary_what_too_long')
  })

  test('A day is a real day as typed in either language', () => {
    const day = (text: string) =>
      summaryFields.safeParse({ points: [], dates: [date({ date: text })] })

    expect(day('8.9.2026').data?.dates[0].date).toBe('2026-09-08')
    expect(day('08/09/2026').data?.dates[0].date).toBe('2026-09-08')
    expect(reasonOf(day('31.9.2026'))).toBe('date_invalid')
    expect(reasonOf(day(''))).toBe('date_invalid')
  })

  test('A time is HH:MM, typed with a dot or a colon, or empty', () => {
    const time = (text: string) =>
      summaryFields.safeParse({ points: [], dates: [date({ time: text })] })

    expect(time('17.00').data?.dates[0].time).toBe('17:00')
    expect(time('9:30').data?.dates[0].time).toBe('09:30')
    expect(time('').data?.dates[0].time).toBeNull()
    expect(reasonOf(time('25.00'))).toBe('summary_time_invalid')
    expect(reasonOf(time('noon'))).toBe('summary_time_invalid')
  })

  test('There are no more points and dates than a reading keeps', () => {
    const points = Array.from({ length: 9 }, (_, index) => ({
      ...point('x'),
      index,
    }))

    expect(
      saveSummaryInput.safeParse({ ...ref, points, dates: [] }).success,
    ).toBe(false)
    expect(
      saveSummaryInput.safeParse({
        ...ref,
        points: points.slice(0, 8),
        dates: [],
      }).success,
    ).toBe(true)
  })
})
