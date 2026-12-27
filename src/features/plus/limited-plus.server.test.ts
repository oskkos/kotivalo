import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { cleanUpExpired } from '#/server/platform/scheduled.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { planRepository } from './plan.repository.server'

const db = createDb(env.DB)
const plans = planRepository(db)
const end = new Date('2027-02-10T12:00:00Z')

/** Runs the daily cleanup at the time and returns its log lines. */
async function cleanUpAt(iso: string): Promise<LogLine[]> {
  const { log, lines } = createCaptureLogger()
  await cleanUpExpired(db, log, new Date(iso))
  return lines
}

beforeEach(async () => {
  await emptyTables(
    'plus_billing',
    'plus_subscriptions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
})

describe('Plus granted for a limited time', () => {
  test('A grant ends in the first cleanup after its end', async () => {
    await grantPlus('annika', end)
    for (const streetAddress of ['Koivupolku 7 A 4', 'Kuusikuja 3 B 12']) {
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress,
          postcode: '33100',
          city: 'Tampere',
          roomCount: 2,
          floorArea: 485,
        },
        new Date('2027-01-12T10:00:00Z'),
        '2025-03-01',
      )
    }
    const flats = () =>
      env.DB.prepare('SELECT * FROM properties ORDER BY id').all()
    const before = (await flats()).results

    const lines = await cleanUpAt('2027-02-11T03:00:00Z')

    expect(await plans.hasPlus('annika')).toBe(false)
    expect(before).toHaveLength(2)
    expect((await flats()).results).toEqual(before)
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'privacy.expired_data_deleted',
        plus: 1,
      }),
    ])
  })

  test('A grant whose end is ahead stays', async () => {
    await grantPlus('annika', end)

    const lines = await cleanUpAt('2027-02-10T03:00:00Z')

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(lines).toEqual([expect.objectContaining({ plus: 0 })])
  })

  test('A grant without an end stays', async () => {
    await grantPlus('annika')

    await cleanUpAt('2027-12-01T03:00:00Z')

    expect(await plans.hasPlus('annika')).toBe(true)
  })

  test('Paid Plus replaces a grant with an end', async () => {
    const billing = billingRepository(db)
    const paidAt = new Date('2027-02-01T09:00:00Z')
    await grantPlus('annika', end)
    await billing.storeCustomer('annika', 'cus_annika')
    await billing.sync(
      'annika',
      {
        subscription: {
          id: 'sub_1',
          status: 'active',
          interval: 'year',
          amount: 4900,
          startedAt: paidAt,
          periodEnd: new Date('2028-02-01T09:00:00Z'),
          endsAt: null,
        },
        startedAt: paidAt,
      },
      paidAt,
    )

    await cleanUpAt('2027-02-11T03:00:00Z')

    expect(
      await env.DB.prepare(
        'SELECT source, granted_at, expires_at FROM plus_subscriptions',
      ).all(),
    ).toMatchObject({
      results: [
        {
          source: 'stripe',
          granted_at: paidAt.getTime(),
          expires_at: null,
        },
      ],
    })
  })
})
