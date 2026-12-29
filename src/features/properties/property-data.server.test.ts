// Reading a list of flats' data in one module: each flat's tenancies with
// their periods, payments, charges and usage charges, with a fixed number of
// queries.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { createDb, type Db } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { propertyRepository } from './property.repository.server'
import {
  loadPropertyData,
  loadTenancyData,
  userFlats,
  withTenancyPeriods,
  type PropertyDataDeps,
} from './property-data.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0))

const deps = (database: Db = db): PropertyDataDeps => ({
  tenancies: tenancyRepository(database),
  payments: rentPaymentRepository(database),
  amounts: recurringAmountRepository(database),
  usageCharges: usageChargeRepository(database),
})

/** The database with every statement prepared or batched counted. */
function countingDb() {
  const counter = { queries: 0 }
  const d1 = Object.assign(Object.create(env.DB) as D1Database, {
    prepare: (query: string) => {
      counter.queries += 1
      return env.DB.prepare(query)
    },
    batch: <T>(statements: D1PreparedStatement[]) => {
      counter.queries += 1
      return env.DB.batch<T>(statements)
    },
  })
  return { db: createDb(d1), counter }
}

const tenant = (validFrom: string, validTo: string | null): TenancyFields => ({
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended',
  contractMade: validFrom,
  validFrom,
  termEnd: null,
  dueDay: 5,
  ...(validTo === null ? {} : { validTo }),
})

/**
 * A flat of annika's with a maintenance charge, a water charge, an ended
 * tenancy with two occupants and a fee, a current one and a payment.
 */
async function seedFlat(address: string) {
  const id = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: address,
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2025-01-01',
    )
  ).id
  await recurringAmountRepository(db).setAmount({
    propertyId: id,
    actorId: 'annika',
    kind: 'maintenance_charge',
    amount: 20000,
    from: '2025-01-01',
    latestStart: null,
  })
  await usageChargeRepository(db).add({
    actorId: 'annika',
    propertyId: id,
    kind: 'water',
    basis: 'fixed',
    description: null,
    amount: 2000,
    from: '2025-01-01',
  })
  const tenancies = tenancyRepository(db)
  const earlier = await tenancies.createWithRent(
    'annika',
    id,
    tenant('2025-01-01', null),
    80000,
    now,
    {
      noticeGivenBy: 'tenant',
      noticeDate: '2025-04-20',
      lastDay: '2025-06-30',
    },
    2,
    [{ kind: 'parking', basis: 'fixed', description: null, amount: 1500 }],
  )
  const current = await tenancies.createWithRent(
    'annika',
    id,
    tenant('2025-07-01', null),
    90000,
    now,
  )
  if (earlier.outcome !== 'created' || current.outcome !== 'created') {
    throw new Error('expected two tenancies')
  }
  await rentPaymentRepository(db).record(
    'annika',
    id,
    {
      tenancyId: current.id,
      month: '2025-07',
      amount: 90000,
      paidOn: '2025-07-04',
    },
    now,
  )
  return { id, earlier: earlier.id, current: current.id }
}

beforeEach(async () => {
  await emptyTables(
    'usage_charge_amounts',
    'usage_charges',
    'rent_payments',
    'tenant_fee_amounts',
    'tenant_fees',
    'tenancy_occupants',
    'tenancy_rent_exceptions',
    'tenancy_rents',
    'tenancies',
    'recurring_amount_exceptions',
    'recurring_amounts',
    'financing_charges',
    'financing_treatments',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await grantPlus('annika')
})

describe("Reading a list of flats' data", () => {
  test('gives each flat its own tenancies with their periods, newest first', async () => {
    const koivu = await seedFlat('Koivupolku 3')
    const kuusi = await seedFlat('Kuusikuja 1')

    const data = await loadPropertyData(deps(), [koivu.id, kuusi.id])

    expect(Object.keys(data)).toEqual([koivu.id, kuusi.id])
    const flat = data[koivu.id]
    expect(flat.tenancies.map((t) => t.id)).toEqual([
      koivu.current,
      koivu.earlier,
    ])
    const [current, earlier] = flat.tenancies
    expect(current.rent).toMatchObject([{ value: 90000, validTo: null }])
    expect(earlier.occupants).toMatchObject([{ value: 2 }])
    expect(earlier.fees).toMatchObject([
      { kind: 'parking', amounts: [{ value: 1500 }] },
    ])
    expect(earlier.rentExceptions).toEqual([])
    expect(flat.payments).toMatchObject([
      { tenancyId: koivu.current, month: '2025-07', amount: 90000 },
    ])
    expect(flat.amounts.amounts.maintenance_charge).toMatchObject([
      { value: 20000 },
    ])
    expect(flat.charges).toEqual({
      maintenance: flat.amounts.amounts.maintenance_charge,
      financing: flat.amounts.financingCharges,
      exceptions: flat.amounts.exceptions,
    })
    expect(flat.usageCharges).toMatchObject([
      { kind: 'water', periods: [{ value: 2000 }] },
    ])
    expect(data[kuusi.id].tenancies.map((t) => t.id)).toEqual([
      kuusi.current,
      kuusi.earlier,
    ])
  })

  test('gives a flat with nothing recorded empty lists', async () => {
    const id = (
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress: 'Rantatie 2',
          postcode: '33100',
          city: 'Tampere',
          roomCount: 1,
          floorArea: 300,
        },
        now,
        '2025-01-01',
      )
    ).id

    const data = await loadPropertyData(deps(), [id])

    expect(data[id]).toMatchObject({
      tenancies: [],
      payments: [],
      usageCharges: [],
    })
  })

  test('the number of queries does not grow with the flats', async () => {
    const one = await seedFlat('Koivupolku 3')
    const others = [
      one,
      await seedFlat('Kuusikuja 1'),
      await seedFlat('Kuusikuja 2'),
    ]
    const single = countingDb()
    const three = countingDb()

    await loadPropertyData(deps(single.db), [one.id])
    await loadPropertyData(
      deps(three.db),
      others.map((flat) => flat.id),
    )

    expect(three.counter.queries).toBe(single.counter.queries)
    expect(single.counter.queries).toBeLessThanOrEqual(14)
  })

  test('attaches the periods to the tenancies given, in their order', async () => {
    const flat = await seedFlat('Koivupolku 3')
    const given = [{ id: flat.earlier }, { id: flat.current }]

    const tenancies = await withTenancyPeriods(deps(), given)

    expect(tenancies.map((t) => t.id)).toEqual([flat.earlier, flat.current])
    expect(tenancies[0].rent).toMatchObject([{ value: 80000 }])
    expect(tenancies[1].rent).toMatchObject([{ value: 90000 }])
  })
})

describe("Reading a list of flats' tenancies only", () => {
  test('gives the same tenancies and payments with fewer queries', async () => {
    const flat = await seedFlat('Koivupolku 3')
    const full = countingDb()
    const tenancyOnly = countingDb()

    const all = await loadPropertyData(deps(full.db), [flat.id])
    const some = await loadTenancyData(deps(tenancyOnly.db), [flat.id])

    expect(some[flat.id]).toEqual({
      tenancies: all[flat.id].tenancies,
      payments: all[flat.id].payments,
    })
    expect(tenancyOnly.counter.queries).toBeLessThan(full.counter.queries)
  })
})

describe("The flats a user's reports read", () => {
  test('are the active and archived flats, with the archived ones named', async () => {
    const kept = await seedFlat('Koivupolku 3')
    const archived = await seedFlat('Kuusikuja 1')
    await propertyRepository(db).setArchived('annika', archived.id, now)
    const properties = propertyRepository(db)

    const flats = await userFlats(
      { userId: 'annika', properties },
      { former: false },
    )

    expect(flats.accessible.map((f) => f.id).sort()).toEqual(
      [kept.id, archived.id].sort(),
    )
    expect([...flats.archivedIds]).toEqual([archived.id])
    expect(flats.former).toEqual([])
  })

  test('give no flats to a user without access', async () => {
    await seedFlat('Koivupolku 3')
    await addTestUser('bertta')

    const flats = await userFlats(
      { userId: 'bertta', properties: propertyRepository(db) },
      { former: true },
    )

    expect(flats).toEqual({
      accessible: [],
      archivedIds: new Set(),
      former: [],
    })
  })
})
