import { describe, expect, test } from 'vitest'
import { canReadAgain, cutShort, isAsRead, pageNote } from './pages'

describe('The charge invoice card: the page note', () => {
  test('Twelve pages were read', () => {
    expect(pageNote(12, 12)).toEqual({ kind: 'limit', pages: 12 })
  })

  test('The allowance cut the pages asked for', () => {
    expect(pageNote(3, 3)).toEqual({ kind: 'cut', pages: 3 })
    expect(pageNote(1, 1)).toEqual({ kind: 'cut', pages: 1 })
  })

  test('Only four pages were read', () => {
    expect(pageNote(4, null)).toEqual({ kind: 'earlier', pages: 4 })
  })

  test('A short file says nothing about pages', () => {
    expect(pageNote(3, 12)).toBeUndefined()
    expect(pageNote(2, 3)).toBeUndefined()
    expect(pageNote(3, null)).toBeUndefined()
    expect(pageNote(1, null)).toBeUndefined()
  })
})

const line = (target?: string) => ({
  type: 'maintenance' as const,
  name: 'Hoitovastike',
  amount: 22800,
  unitPrice: null,
  quantity: null,
  basis: null,
  ...(target === undefined ? {} : { target }),
})

const asRead = (lines = [line()]) => ({
  reading: {
    periods: [{ start: null, end: null, total: null, lines }],
  },
  reviewedAt: null,
})

describe('Reading a housing company paper again: when it is offered', () => {
  test('only a reading the allowance cut short can be read again', () => {
    expect(cutShort({ pages: 3, pagesAsked: 3 })).toBe(true)
    expect(cutShort({ pages: 12, pagesAsked: 12 })).toBe(false)
    expect(cutShort({ pages: 4, pagesAsked: null })).toBe(false)
    expect(cutShort({ pages: 2, pagesAsked: 3 })).toBe(false)
  })

  test('a reading as it was read', () => {
    expect(isAsRead(asRead())).toBe(true)
    expect(isAsRead(asRead([]))).toBe(true)
  })

  test('a corrected reading is not as it was read', () => {
    expect(isAsRead({ ...asRead(), reviewedAt: new Date(0) })).toBe(false)
  })

  test('a reading with a corrected summary is not as it was read', () => {
    const corrected = {
      ...asRead(),
      reading: { ...asRead().reading, summaryCorrected: true },
    }

    expect(isAsRead(corrected)).toBe(false)
    expect(canReadAgain({ ...corrected, pages: 3, pagesAsked: 3 })).toBe(false)
  })

  test('a reading with a line that created a charge is not as it was read', () => {
    expect(isAsRead(asRead([line(), line('charge-1')]))).toBe(false)
  })

  test('a cut reading as it was read can be read again, any other not', () => {
    expect(canReadAgain({ ...asRead(), pages: 3, pagesAsked: 3 })).toBe(true)
    expect(canReadAgain({ ...asRead(), pages: 12, pagesAsked: 12 })).toBe(false)
    expect(
      canReadAgain({
        ...asRead(),
        reviewedAt: new Date(0),
        pages: 3,
        pagesAsked: 3,
      }),
    ).toBe(false)
  })
})
