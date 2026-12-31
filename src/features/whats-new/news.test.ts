import { describe, expect, test } from 'vitest'
import type { Entry } from './entries'
import { byMonth, isNewer, unseenBig } from './news'

function big(id: string, month = '2026-12', plus = false): Entry {
  return { id, month, size: 'big', plus, guide: 'tilasto' }
}

function improvement(id: string, month = '2026-12'): Entry {
  return { id, month, size: 'improvement', plus: false }
}

describe('The page of what is new', () => {
  test('The months are in order', () => {
    const months = byMonth([
      big('january', '2027-01'),
      improvement('small'),
      big('december'),
    ])

    expect(
      months.map((month) => ({
        month: month.month,
        big: month.big.map((entry) => entry.id),
        improvements: month.improvements.map((entry) => entry.id),
      })),
    ).toEqual([
      { month: '2027-01', big: ['january'], improvements: [] },
      { month: '2026-12', big: ['december'], improvements: ['small'] },
    ])
  })
})

describe('The dot for what is new', () => {
  test("An improvement doesn't light the dot", () => {
    expect(unseenBig([improvement('small'), big('seen')], 'seen')).toBe('none')
  })

  test('A second big entry on the next day', () => {
    expect(unseenBig([big('first')], 'first')).toBe('none')
    expect(unseenBig([big('second'), big('first')], 'first')).toBe('everyone')
  })

  test('An account older than the page', () => {
    expect(unseenBig([improvement('small'), big('old')], null)).toBe('everyone')
  })

  test('The seen entry is no longer in the list', () => {
    expect(unseenBig([big('first'), big('second')], 'removed')).toBe('everyone')
  })

  test('only Plus features unseen are for Plus users only', () => {
    const entries = [big('plus', '2026-12', true), big('seen')]

    expect(unseenBig(entries, 'seen')).toBe('plus')
    expect(unseenBig([big('free'), ...entries], 'seen')).toBe('everyone')
  })
})

describe('isNewer', () => {
  const entries = [big('new'), big('old')]

  test('only moves forward, and only to an entry in the list', () => {
    expect(isNewer(entries, 'new', 'old')).toBe(true)
    expect(isNewer(entries, 'old', 'new')).toBe(false)
    expect(isNewer(entries, 'new', 'new')).toBe(false)
    expect(isNewer(entries, 'old', null)).toBe(true)
    expect(isNewer(entries, 'unknown', null)).toBe(false)
  })
})
