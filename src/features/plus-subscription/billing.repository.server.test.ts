import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import type { ProviderSubscription } from '#/server/billing/billing'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  billingRepository,
  CONFIRMATION_CLAIM_MS,
} from './billing.repository.server'

const billing = billingRepository(createDb(env.DB))
const now = new Date(Date.UTC(2027, 0, 10, 12, 0, 0))

function subscription(
  overrides: Partial<ProviderSubscription> = {},
): ProviderSubscription {
  return {
    id: 'sub_1',
    status: 'active',
    interval: 'year',
    amount: 4900,
    startedAt: now,
    periodEnd: new Date(Date.UTC(2028, 0, 10, 12, 0, 0)),
    endsAt: null,
    ...overrides,
  }
}

const reading = (
  sub: ProviderSubscription | undefined,
  second: number,
): { subscription: ProviderSubscription | undefined; startedAt: Date } => ({
  subscription: sub,
  startedAt: new Date(Date.UTC(2027, 0, 10, 12, 0, second)),
})

async function plusRow(userId: string) {
  return env.DB.prepare(
    'SELECT source, granted_at FROM plus_subscriptions WHERE user_id = ?',
  )
    .bind(userId)
    .first<{ source: string; granted_at: number }>()
}

beforeEach(async () => {
  await emptyTables('plus_billing', 'plus_subscriptions', 'user')
  await addTestUser('annika')
  await addTestUser('jussi')
  await billing.storeCustomer('annika', 'cus_annika')
})

describe('billingRepository.storeCustomer', () => {
  test('keeps the first customer however many times it is stored', async () => {
    const again = await billing.storeCustomer('annika', 'cus_other')

    expect(again.customerId).toBe('cus_annika')
  })

  test('finds the user of a customer', async () => {
    expect((await billing.findByCustomer('cus_annika'))?.userId).toBe('annika')
    expect(await billing.findByCustomer('cus_nobody')).toBeUndefined()
  })
})

describe('Plus follows the paid subscription', () => {
  test('stores the subscription and gives Plus while it is active', async () => {
    const saved = await billing.sync('annika', reading(subscription(), 0), now)

    expect(saved).toBe(true)
    expect(await plusRow('annika')).toEqual({
      source: 'stripe',
      granted_at: now.getTime(),
    })
    expect(await billing.findByUser('annika')).toMatchObject({
      subscriptionId: 'sub_1',
      status: 'active',
      interval: 'year',
      amount: 4900,
    })
  })

  test.each(['past_due', 'trialing'] as const)(
    'keeps Plus while the status is %s',
    async (status) => {
      await billing.sync('annika', reading(subscription(), 0), now)
      await billing.sync('annika', reading(subscription({ status }), 1), now)

      expect(await plusRow('annika')).not.toBeNull()
    },
  )

  test('takes Plus away when the subscription ends', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.sync(
      'annika',
      reading(subscription({ status: 'canceled' }), 1),
      now,
    )

    expect(await plusRow('annika')).toBeNull()
    expect((await billing.findByUser('annika'))?.status).toBe('canceled')
  })

  test('gives no Plus for an incomplete first payment', async () => {
    await billing.sync(
      'annika',
      reading(subscription({ status: 'incomplete' }), 0),
      now,
    )

    expect(await plusRow('annika')).toBeNull()
  })

  test('takes Plus away from a customer with no subscription', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.sync('annika', reading(undefined, 1), now)

    expect(await plusRow('annika')).toBeNull()
  })

  test('keeps the first grant date when read again', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.sync(
      'annika',
      reading(subscription(), 1),
      new Date(now.getTime() + 86_400_000),
    )

    expect((await plusRow('annika'))?.granted_at).toBe(now.getTime())
  })

  test("An older reading doesn't replace a newer one", async () => {
    const newer = reading(subscription({ status: 'canceled' }), 1)
    const older = reading(subscription({ status: 'active' }), 0)

    expect(await billing.sync('annika', newer, now)).toBe(true)
    expect(await billing.sync('annika', older, now)).toBe(false)

    expect((await billing.findByUser('annika'))?.status).toBe('canceled')
    expect(await plusRow('annika')).toBeNull()
  })

  test('an older reading does not give Plus back after the end', async () => {
    await billing.sync(
      'annika',
      reading(subscription({ status: 'canceled' }), 1),
      now,
    )
    await billing.sync('annika', reading(subscription(), 0), now)

    expect(await plusRow('annika')).toBeNull()
  })

  test('Plus granted by hand outlives the subscription', async () => {
    await grantPlus('annika')
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.sync(
      'annika',
      reading(subscription({ status: 'canceled' }), 1),
      now,
    )

    expect(await plusRow('annika')).toMatchObject({ source: 'manual' })
  })

  test("one user's subscription does not touch another's Plus", async () => {
    await billing.storeCustomer('jussi', 'cus_jussi')
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.sync('jussi', reading(subscription({ id: 'sub_2' }), 0), now)
    await billing.sync(
      'annika',
      reading(subscription({ status: 'canceled' }), 1),
      now,
    )

    expect(await plusRow('annika')).toBeNull()
    expect(await plusRow('jussi')).not.toBeNull()
  })

  test('a new subscription starts its own withdrawal period', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.claimWithdrawal('annika', 'sub_1', now)
    await billing.markRefunded('annika', 'sub_1', now)
    await billing.sync('annika', reading(subscription({ id: 'sub_2' }), 1), now)

    expect(await billing.findByUser('annika')).toMatchObject({
      subscriptionId: 'sub_2',
      withdrawnAt: null,
      refundedAt: null,
    })
  })

  test('the same subscription keeps its withdrawal when read again', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.claimWithdrawal('annika', 'sub_1', now)
    await billing.sync(
      'annika',
      reading(subscription({ status: 'canceled' }), 1),
      now,
    )

    expect((await billing.findByUser('annika'))?.withdrawnAt).toEqual(now)
  })
})

describe('billingRepository.markRefundFailed', () => {
  test('empties the refund of a withdrawn purchase and keeps the notice', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.claimWithdrawal('annika', 'sub_1', now)
    await billing.markRefunded('annika', 'sub_1', now)

    await billing.markRefundFailed('sub_1')

    expect(await billing.findByUser('annika')).toMatchObject({
      withdrawnAt: now,
      refundedAt: null,
    })
  })

  test('leaves a purchase with no withdrawal, and other purchases, as they are', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    await billing.markRefunded('annika', 'sub_1', now)

    await billing.markRefundFailed('sub_1')
    await billing.markRefundFailed('sub_other')

    expect((await billing.findByUser('annika'))?.refundedAt).toEqual(now)
  })
})

describe('billingRepository.claimWithdrawal', () => {
  test('records the notice once under two parallel calls', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)

    const results = await Promise.all([
      billing.claimWithdrawal('annika', 'sub_1', now),
      billing.claimWithdrawal('annika', 'sub_1', now),
    ])

    expect(results.filter(Boolean)).toHaveLength(1)
  })

  test("is refused for a subscription that isn't the stored one", async () => {
    await billing.sync('annika', reading(subscription(), 0), now)

    expect(await billing.claimWithdrawal('annika', 'sub_other', now)).toBe(
      false,
    )
  })
})

describe('billingRepository.claimConfirmation', () => {
  test('lets one of two parallel calls send the confirmation', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)

    const results = await Promise.all([
      billing.claimConfirmation('annika', 'sub_1', now),
      billing.claimConfirmation('annika', 'sub_1', now),
    ])

    expect(results.filter(Boolean)).toHaveLength(1)
  })

  test('is claimed again after it was released', async () => {
    await billing.claimConfirmation('annika', 'sub_1', now)
    await billing.releaseConfirmation('annika', 'sub_1', now)

    expect(await billing.claimConfirmation('annika', 'sub_1', now)).toBe(true)
  })

  test('an unfinished claim is taken over after a while, a sent one never', async () => {
    await billing.sync('annika', reading(subscription(), 0), now)
    const later = (ms: number) => new Date(now.getTime() + ms)
    const claim = (at: Date) => billing.claimConfirmation('annika', 'sub_1', at)

    expect(await claim(now)).toBe(true)
    expect(await claim(later(CONFIRMATION_CLAIM_MS - 1))).toBe(false)
    const takenOver = later(CONFIRMATION_CLAIM_MS)
    expect(await claim(takenOver)).toBe(true)

    // The first sender fails late: the claim is no longer its to give back.
    await billing.releaseConfirmation('annika', 'sub_1', now)
    expect(await claim(takenOver)).toBe(false)

    await billing.markConfirmed('annika', 'sub_1')
    expect(await claim(later(10 * CONFIRMATION_CLAIM_MS))).toBe(false)
  })

  test('a later subscription is confirmed on its own', async () => {
    await billing.claimConfirmation('annika', 'sub_1', now)

    expect(await billing.claimConfirmation('annika', 'sub_2', now)).toBe(true)
    expect(await billing.claimConfirmation('annika', 'sub_2', now)).toBe(false)
  })
})
