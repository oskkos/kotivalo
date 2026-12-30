import { describe, expect, test } from 'vitest'
import fixture from './fixtures/11xl-top3.json'
import { IndexError } from './index-figures'
import { readJsonStat } from './json-stat'

const answer = (overrides: Record<string, unknown>) => ({
  ...fixture,
  ...overrides,
})

describe('Reading an answer of Statistics Finland', () => {
  test("an answer from the API gives its months' figures", () => {
    expect(readJsonStat(fixture)).toEqual([
      { month: '2026-09-01', figure: 2401 },
      { month: '2026-10-01', figure: 2412 },
      { month: '2026-11-01', figure: 2409 },
    ])
  })

  test('a month without a figure is left out', () => {
    expect(
      readJsonStat(answer({ value: [null, 2412, 2409] })).map((f) => f.month),
    ).toEqual(['2026-10-01', '2026-11-01'])
  })

  test('an answer without months is invalid', () => {
    expect(() => readJsonStat({})).toThrow(IndexError)
    expect(() => readJsonStat(answer({ value: [] }))).toThrow(
      expect.objectContaining({ failure: 'invalid' }),
    )
    expect(() =>
      readJsonStat(
        answer({
          dimension: {
            ...fixture.dimension,
            timeperiod_m: { category: { index: {} } },
          },
        }),
      ),
    ).toThrow(expect.objectContaining({ failure: 'invalid' }))
  })

  test('an answer with only missing figures is invalid', () => {
    expect(() => readJsonStat(answer({ value: [null, null, null] }))).toThrow(
      expect.objectContaining({ failure: 'invalid' }),
    )
  })

  test('a decimal figure is invalid', () => {
    expect(() => readJsonStat(answer({ value: [2401, 2412.5, 2409] }))).toThrow(
      expect.objectContaining({ failure: 'invalid' }),
    )
  })

  test('a month that is not a month is invalid', () => {
    expect(() =>
      readJsonStat(
        answer({
          dimension: {
            ...fixture.dimension,
            timeperiod_m: {
              category: { index: { '2026M13': 0, '2026M10': 1, '2026M11': 2 } },
            },
          },
        }),
      ),
    ).toThrow(expect.objectContaining({ failure: 'invalid' }))
  })

  test('a second dimension with several values is invalid', () => {
    expect(() => readJsonStat(answer({ size: [3, 2] }))).toThrow(
      expect.objectContaining({ failure: 'invalid' }),
    )
  })
})
