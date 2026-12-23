import { describe, expect, test } from 'vitest'
import type { ProviderSubscription } from '#/server/billing/billing'
import {
  chooseSubscription,
  givesPlus,
  withdrawalLastDay,
  withdrawalOpen,
} from './state'

function subscription(
  overrides: Partial<ProviderSubscription>,
): ProviderSubscription {
  return {
    id: 'sub_1',
    status: 'active',
    interval: 'year',
    amount: 4900,
    startedAt: new Date('2027-01-10T10:00:00Z'),
    periodEnd: new Date('2028-01-10T10:00:00Z'),
    endsAt: null,
    ...overrides,
  }
}

describe('givesPlus', () => {
  test.each(['active', 'trialing', 'past_due'])('%s gives Plus', (status) => {
    expect(givesPlus(status)).toBe(true)
  })

  test.each([
    'incomplete',
    'incomplete_expired',
    'canceled',
    'unpaid',
    'paused',
    null,
  ])('%s gives none', (status) => {
    expect(givesPlus(status)).toBe(false)
  })
})

describe('chooseSubscription', () => {
  test('is undefined for a customer with no subscriptions', () => {
    expect(chooseSubscription([])).toEqual({
      chosen: undefined,
      doubled: false,
    })
  })

  test('prefers the one that gives Plus over a newer ended one', () => {
    const active = subscription({ id: 'sub_old' })
    const ended = subscription({
      id: 'sub_new',
      status: 'canceled',
      startedAt: new Date('2027-06-01T00:00:00Z'),
    })
    expect(chooseSubscription([ended, active])).toEqual({
      chosen: active,
      doubled: false,
    })
  })

  test('takes the newest of those that give Plus and flags the double', () => {
    const older = subscription({ id: 'sub_a' })
    const newer = subscription({
      id: 'sub_b',
      startedAt: new Date('2027-02-01T00:00:00Z'),
    })
    expect(chooseSubscription([older, newer])).toEqual({
      chosen: newer,
      doubled: true,
    })
  })

  test('takes the newest ended one when none gives Plus', () => {
    const first = subscription({ id: 'sub_a', status: 'canceled' })
    const second = subscription({
      id: 'sub_b',
      status: 'incomplete',
      startedAt: new Date('2027-03-01T00:00:00Z'),
    })
    expect(chooseSubscription([first, second]).chosen).toBe(second)
  })
})

describe('withdrawalOpen', () => {
  const bought = new Date('2027-01-10T08:00:00Z')

  test('the last day is the 18th after the purchase', () => {
    expect(withdrawalLastDay(bought)).toBe('2027-01-28')
  })

  test('is open late on the last day, Finland time', () => {
    // 23:30 in Finland (UTC+2) is 21:30 UTC.
    expect(withdrawalOpen(bought, new Date('2027-01-28T21:30:00Z'))).toBe(true)
  })

  test('is closed just after midnight on the next day', () => {
    expect(withdrawalOpen(bought, new Date('2027-01-28T22:30:00Z'))).toBe(false)
  })

  test('is open on the day of the purchase', () => {
    expect(withdrawalOpen(bought, bought)).toBe(true)
  })

  test('counts a purchase late in the evening on its Finnish day', () => {
    // 23:30 on 2027-01-10 in Finland is still the 10th, not the 11th.
    const late = new Date('2027-01-10T21:30:00Z')
    expect(withdrawalLastDay(late)).toBe('2027-01-28')
  })

  test('keeps the boundary across the daylight saving change', () => {
    // Bought 2027-03-20; Finland moves to summer time on 2027-03-28.
    const spring = new Date('2027-03-20T08:00:00Z')
    expect(withdrawalLastDay(spring)).toBe('2027-04-07')
    // 23:30 in Finland (UTC+3) is 20:30 UTC.
    expect(withdrawalOpen(spring, new Date('2027-04-07T20:30:00Z'))).toBe(true)
    expect(withdrawalOpen(spring, new Date('2027-04-07T21:30:00Z'))).toBe(false)
  })
})
