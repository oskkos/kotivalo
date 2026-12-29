// The shared period statements, on the occupants of a tenancy and the
// amounts of a usage charge (openspec: tenancies "Occupants of a tenancy",
// usage-charges "Usage charges are recorded as monthly periods").
import { env } from 'cloudflare:workers'
import { sql } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { applyPeriodChange, createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  occupantsSequence,
  periodStartEarlier,
  periodUndo,
  periodWrite,
  usageChargeSequence,
  type PeriodSequence,
  type PeriodWrite,
} from './periods'
import type { RecordingGuard } from './plan'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 24, 12, 0, 0))
// The rule itself is tested in features/plus; here only its outcome counts.
const allowed = sql`1 = 1` as RecordingGuard
const denied = sql`1 = 0` as RecordingGuard

let tenancy = ''
let charge = ''

beforeEach(async () => {
  await emptyTables(
    'usage_charge_amounts',
    'usage_charges',
    'tenancy_occupants',
    'tenancies',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  const flat = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Kuusikuja 3 B 12',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2025-01-01',
    )
  ).id
  tenancy =
    (await tenancyRepository(db).create(
      'annika',
      flat,
      {
        tenants: [tenantNamed('Aino Koski')],

        contractType: 'open_ended',
        contractMade: '2025-02-12',
        validFrom: '2025-03-01',
        termEnd: null,
        dueDay: 5,
      },
      now,
    )) ?? ''
  charge = crypto.randomUUID()
  await env.DB.prepare(
    "INSERT INTO usage_charges (id, property_id, kind, basis) VALUES (?, ?, 'water', 'per_occupant')",
  )
    .bind(charge, flat)
    .run()
})

type Sequence = (owned: RecordingGuard) => PeriodSequence

const occupantsPeriods: Sequence = (owned) => occupantsSequence(tenancy, owned)
const usageChargePeriods: Sequence = (owned) =>
  usageChargeSequence(charge, owned)

function write(
  periods: Sequence,
  fields: Partial<PeriodWrite> &
    Pick<PeriodWrite, 'value' | 'from'> & { owned?: typeof allowed },
): Promise<boolean> {
  const { owned = allowed, ...change } = fields
  return applyPeriodChange(
    db,
    periodWrite(db, periods(owned), { latestStart: null, ...change }),
  )
}

function undo(
  periods: Sequence,
  fields: {
    latestStart: string
    previousStart: string
    owned?: typeof allowed
  },
): Promise<boolean> {
  const { owned = allowed, ...change } = fields
  return applyPeriodChange(db, periodUndo(db, periods(owned), change))
}

function earlier(
  periods: Sequence,
  fields: Parameters<typeof periodStartEarlier>[2] & {
    owned?: typeof allowed
  },
): Promise<boolean> {
  const { owned = allowed, ...change } = fields
  return applyPeriodChange(db, periodStartEarlier(db, periods(owned), change))
}

const amountRows = async () =>
  (
    await env.DB.prepare(
      'SELECT amount, valid_from AS validFrom, valid_to AS validTo FROM usage_charge_amounts ORDER BY valid_from',
    ).all()
  ).results

async function twoAmounts() {
  await write(usageChargePeriods, { value: 2200, from: '2026-07-01' })
  await write(usageChargePeriods, {
    value: 3000,
    from: '2027-01-01',
    latestStart: '2026-07-01',
  })
}

async function rows(table: string): Promise<unknown[]> {
  const result = await env.DB.prepare(
    `SELECT valid_from AS validFrom, valid_to AS validTo FROM ${table} ORDER BY valid_from`,
  ).all()
  return result.results
}

const occupantRows = async () =>
  (
    await env.DB.prepare(
      'SELECT persons, valid_from AS validFrom, valid_to AS validTo FROM tenancy_occupants ORDER BY valid_from',
    ).all()
  ).results

describe('The shared period statements', () => {
  test('a first period, then a change that closes it the day before', async () => {
    expect(
      await write(occupantsPeriods, { value: 1, from: '2025-03-01' }),
    ).toBe(true)
    expect(
      await write(occupantsPeriods, {
        value: 2,
        from: '2026-09-01',
        latestStart: '2025-03-01',
      }),
    ).toBe(true)
    expect(await occupantRows()).toEqual([
      { persons: 1, validFrom: '2025-03-01', validTo: '2026-08-31' },
      { persons: 2, validFrom: '2026-09-01', validTo: null },
    ])
  })

  test('correcting the latest period changes its value only', async () => {
    await write(occupantsPeriods, { value: 1, from: '2025-03-01' })
    expect(
      await write(occupantsPeriods, {
        value: 2,
        from: '2025-03-01',
        latestStart: '2025-03-01',
        corrects: true,
      }),
    ).toBe(true)
    expect(await occupantRows()).toEqual([
      { persons: 2, validFrom: '2025-03-01', validTo: null },
    ])
  })

  test('undoing deletes the latest period and reopens the previous', async () => {
    await write(occupantsPeriods, { value: 1, from: '2025-03-01' })
    await write(occupantsPeriods, {
      value: 2,
      from: '2026-12-01',
      latestStart: '2025-03-01',
    })
    expect(
      await undo(occupantsPeriods, {
        latestStart: '2026-12-01',
        previousStart: '2025-03-01',
      }),
    ).toBe(true)
    expect(await occupantRows()).toEqual([
      { persons: 1, validFrom: '2025-03-01', validTo: null },
    ])
  })

  test('usage charge amounts follow the same rules', async () => {
    await write(usageChargePeriods, { value: 2200, from: '2026-01-01' })
    await write(usageChargePeriods, {
      value: 0,
      from: '2026-09-01',
      latestStart: '2026-01-01',
    })
    expect(await rows('usage_charge_amounts')).toEqual([
      { validFrom: '2026-01-01', validTo: '2026-08-31' },
      { validFrom: '2026-09-01', validTo: null },
    ])
    expect(
      await undo(usageChargePeriods, {
        latestStart: '2026-09-01',
        previousStart: '2026-01-01',
      }),
    ).toBe(true)
    expect(await rows('usage_charge_amounts')).toEqual([
      { validFrom: '2026-01-01', validTo: null },
    ])
  })

  test('a concurrent write applies nothing', async () => {
    await write(occupantsPeriods, { value: 1, from: '2025-03-01' })
    await write(occupantsPeriods, {
      value: 2,
      from: '2026-09-01',
      latestStart: '2025-03-01',
    })
    // A second writer read the latest start before the change above.
    expect(
      await write(occupantsPeriods, {
        value: 3,
        from: '2026-10-01',
        latestStart: '2025-03-01',
      }),
    ).toBe(false)
    expect(await occupantRows()).toEqual([
      { persons: 1, validFrom: '2025-03-01', validTo: '2026-08-31' },
      { persons: 2, validFrom: '2026-09-01', validTo: null },
    ])
    expect(
      await undo(occupantsPeriods, {
        latestStart: '2026-10-01',
        previousStart: '2026-09-01',
      }),
    ).toBe(false)
  })

  test('a correction of a period no longer the latest applies nothing', async () => {
    await write(occupantsPeriods, { value: 1, from: '2025-03-01' })
    await write(occupantsPeriods, {
      value: 2,
      from: '2026-09-01',
      latestStart: '2025-03-01',
    })
    // A second writer read 2025-03-01 as the latest start before the change.
    expect(
      await write(occupantsPeriods, {
        value: 3,
        from: '2025-03-01',
        latestStart: '2025-03-01',
        corrects: true,
      }),
    ).toBe(false)
    expect(await occupantRows()).toEqual([
      { persons: 1, validFrom: '2025-03-01', validTo: '2026-08-31' },
      { persons: 2, validFrom: '2026-09-01', validTo: null },
    ])
  })

  test('a write without the owner check applies nothing', async () => {
    expect(
      await write(occupantsPeriods, {
        value: 1,
        from: '2025-03-01',
        owned: denied,
      }),
    ).toBe(false)
    await write(occupantsPeriods, { value: 1, from: '2025-03-01' })
    expect(
      await write(occupantsPeriods, {
        value: 2,
        from: '2026-09-01',
        latestStart: '2025-03-01',
        owned: denied,
      }),
    ).toBe(false)
    expect(
      await write(occupantsPeriods, {
        value: 2,
        from: '2025-03-01',
        latestStart: '2025-03-01',
        corrects: true,
        owned: denied,
      }),
    ).toBe(false)
    expect(await occupantRows()).toEqual([
      { persons: 1, validFrom: '2025-03-01', validTo: null },
    ])
  })

  test('a sequence that allows it corrects an earlier period', async () => {
    const anyPeriod: Sequence = (owned) => ({
      ...occupantsSequence(tenancy, owned),
      correctsAnyPeriod: true,
    })
    await write(anyPeriod, { value: 1, from: '2025-03-01' })
    await write(anyPeriod, {
      value: 2,
      from: '2026-09-01',
      latestStart: '2025-03-01',
    })
    expect(
      await write(anyPeriod, {
        value: 3,
        from: '2025-03-01',
        latestStart: '2026-09-01',
        corrects: true,
      }),
    ).toBe(true)
    expect(await occupantRows()).toEqual([
      { persons: 3, validFrom: '2025-03-01', validTo: '2026-08-31' },
      { persons: 2, validFrom: '2026-09-01', validTo: null },
    ])
  })

  test('undoing the only period empties a sequence whose first is removable', async () => {
    const removable = {
      ...usageChargeSequence(charge, allowed),
      firstRemovable: true,
    }
    await write(usageChargePeriods, { value: 2200, from: '2026-01-01' })
    expect(
      await applyPeriodChange(
        db,
        periodUndo(db, removable, {
          latestStart: '2026-01-01',
          previousStart: null,
        }),
      ),
    ).toBe(true)
    expect(await rows('usage_charge_amounts')).toEqual([])
  })

  test('a sequence that keeps its first period never undoes it', () => {
    expect(() =>
      periodUndo(db, usageChargeSequence(charge, allowed), {
        latestStart: '2026-01-01',
        previousStart: null,
      }),
    ).toThrow()
  })

  test('an undo whose previous period changed meanwhile applies nothing', async () => {
    await write(usageChargePeriods, { value: 2200, from: '2026-01-01' })
    await write(usageChargePeriods, {
      value: 2400,
      from: '2026-06-01',
      latestStart: '2026-01-01',
    })
    // Read as the previous start before a correction moved it elsewhere.
    expect(
      await undo(usageChargePeriods, {
        latestStart: '2026-06-01',
        previousStart: '2025-12-01',
      }),
    ).toBe(false)
    expect(await rows('usage_charge_amounts')).toEqual([
      { validFrom: '2026-01-01', validTo: '2026-05-31' },
      { validFrom: '2026-06-01', validTo: null },
    ])
  })

  test('an undo whose previous period no longer ends the day before applies nothing', async () => {
    await write(usageChargePeriods, { value: 2200, from: '2025-03-01' })
    await write(usageChargePeriods, {
      value: 2400,
      from: '2026-01-01',
      latestStart: '2025-03-01',
    })
    await write(usageChargePeriods, {
      value: 2600,
      from: '2027-01-01',
      latestStart: '2026-01-01',
    })
    // Read when 2025-03-01 was the previous period, before 2026-01-01 came
    // between: it still starts there but no longer ends the day before.
    expect(
      await undo(usageChargePeriods, {
        latestStart: '2027-01-01',
        previousStart: '2025-03-01',
      }),
    ).toBe(false)
    expect(await rows('usage_charge_amounts')).toEqual([
      { validFrom: '2025-03-01', validTo: '2025-12-31' },
      { validFrom: '2026-01-01', validTo: '2026-12-31' },
      { validFrom: '2027-01-01', validTo: null },
    ])
  })

  test('starting earlier with the first value moves the first start back', async () => {
    await twoAmounts()
    expect(
      await earlier(usageChargePeriods, {
        value: 2200,
        from: '2026-01-01',
        firstStart: '2026-07-01',
        firstValue: 2200,
      }),
    ).toBe(true)
    expect(await amountRows()).toEqual([
      { amount: 2200, validFrom: '2026-01-01', validTo: '2026-12-31' },
      { amount: 3000, validFrom: '2027-01-01', validTo: null },
    ])
  })

  test('starting earlier with another value adds a period that ends before the first', async () => {
    await twoAmounts()
    expect(
      await earlier(usageChargePeriods, {
        value: 500,
        from: '2026-01-01',
        firstStart: '2026-07-01',
        firstValue: 2200,
      }),
    ).toBe(true)
    expect(await amountRows()).toEqual([
      { amount: 500, validFrom: '2026-01-01', validTo: '2026-06-30' },
      { amount: 2200, validFrom: '2026-07-01', validTo: '2026-12-31' },
      { amount: 3000, validFrom: '2027-01-01', validTo: null },
    ])
  })

  test('starting earlier applies nothing for a stale first period or without the right', async () => {
    await twoAmounts()
    const stale = {
      from: '2026-01-01',
      firstStart: '2026-09-01',
      firstValue: 2200,
    }
    expect(await earlier(usageChargePeriods, { value: 2200, ...stale })).toBe(
      false,
    )
    expect(await earlier(usageChargePeriods, { value: 500, ...stale })).toBe(
      false,
    )
    const read = { from: '2026-01-01', firstStart: '2026-07-01' }
    expect(
      await earlier(usageChargePeriods, {
        value: 500,
        ...read,
        firstValue: 1,
      }),
    ).toBe(false)
    for (const value of [2200, 500]) {
      expect(
        await earlier(usageChargePeriods, {
          value,
          ...read,
          firstValue: 2200,
          owned: denied,
        }),
      ).toBe(false)
    }
    expect(await amountRows()).toEqual([
      { amount: 2200, validFrom: '2026-07-01', validTo: '2026-12-31' },
      { amount: 3000, validFrom: '2027-01-01', validTo: null },
    ])
  })
})
