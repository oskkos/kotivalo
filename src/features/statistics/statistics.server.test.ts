import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { setTestRequest } from '#/test/tanstack-start-server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { INDEX } from './breakdown'
import { statisticsDeps } from './deps.server'
import { loadStatistics, type StatisticsDeps } from './statistics.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 15 March 2027 at noon in Finland.
const now = new Date(Date.UTC(2027, 2, 15, 10, 0, 0))

function deps(userId: string, database = db): StatisticsDeps {
  return {
    userId,
    properties: propertyRepository(database),
    ownership: ownershipRepository(database),
    tenancies: tenancyRepository(database),
    payments: rentPaymentRepository(database),
    depositReturns: depositReturnRepository(database),
    transactions: transactionRepository(database),
    amounts: recurringAmountRepository(database),
    usageCharges: usageChargeRepository(database),
    plans: planRepository(database),
    now: () => now,
  }
}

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

const details = (streetAddress: string) => ({
  streetAddress,
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
})

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended',
  contractMade: '2026-01-01',
  validFrom: '2026-01-01',
  termEnd: null,
  dueDay: 5,
}

const addAccess = (propertyId: string, userId: string, role = 'member') =>
  env.DB.prepare(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(propertyId, userId, role, now.getTime())
    .run()

/**
 * A flat of `owner` with a maintenance charge, a tenancy from 1 January 2026
 * without rent periods, and rent payments of 89000 cents for December 2026 to
 * February 2027.
 */
async function seedFlat(owner: string, address: string) {
  const id = (
    await propertyRepository(db).create(
      owner,
      details(address),
      now,
      '2025-01-01',
    )
  ).id
  await recurringAmountRepository(db).setAmount({
    propertyId: id,
    actorId: owner,
    kind: 'maintenance_charge',
    amount: 20000,
    from: '2025-01-01',
    latestStart: null,
  })
  const tenancy =
    (await tenancyRepository(db).create(owner, id, aino, now)) ?? ''
  for (const month of ['2026-12', '2027-01', '2027-02']) {
    await rentPaymentRepository(db).record(
      owner,
      id,
      { tenancyId: tenancy, month, amount: 89000, paidOn: `${month}-04` },
      now,
    )
  }
  return id
}

const split = (
  propertyId: string,
  split: { userId: string; share: number }[],
  removeAccess: string[] = [],
) =>
  ownershipRepository(db).change({
    propertyId,
    actorId: 'annika',
    currentStart: '2025-01-01',
    from: '2025-01-01',
    reason: 'sale',
    split,
    removeAccess,
  })

/** A month's rent payments and financing charges, in cents. */
const rentOf = (month: { amounts: readonly number[] } | undefined) =>
  month?.amounts[INDEX.rent_payments]
const financingOf = (month: { amounts: readonly number[] } | undefined) =>
  month?.amounts[INDEX.financing_charges]

let kuusikuja = ''
let rantatie = ''

beforeEach(async () => {
  await emptyTables(
    'usage_charge_amounts',
    'usage_charges',
    'rent_payments',
    'tenant_fee_amounts',
    'tenant_fees',
    'tenancy_occupants',
    'tenancy_rents',
    'tenancies',
    'receipts',
    'transactions',
    'recurring_amounts',
    'financing_charges',
    'financing_treatments',
    'ownership_periods',
    'property_invitations',
    'property_access',
    'properties',
    'plus_subscriptions',
    'user',
  )
  for (const id of ['annika', 'jussi', 'liisa', 'solo', 'trio']) {
    await addTestUser(id)
  }
  await grantPlus('annika')
  for (const [id, name] of [
    ['annika', 'Annika'],
    ['jussi', 'Jussi Laine'],
    ['liisa', 'Liisa Mäki'],
  ]) {
    await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
      .bind(name, id)
      .run()
  }
  // Kuusikuja: Annika (Plus) and Jussi (no Plus) 50 % each.
  kuusikuja = await seedFlat('annika', 'Kuusikuja 3 B 12')
  await addAccess(kuusikuja, 'jussi')
  await split(kuusikuja, [
    { userId: 'annika', share: 5000 },
    { userId: 'jussi', share: 5000 },
  ])
  // Rantatie: Jussi alone, no Plus covers it.
  rantatie = await seedFlat('jussi', 'Rantatie 12 C 30')
  await transactionRepository(db).create(
    'jussi',
    rantatie,
    {
      type: 'expense',
      category: 'annual_repair',
      improvementDeduction: null,
      amount: 77777,
      date: '2027-01-12',
      note: 'Salainen',
    },
    null,
    now,
  )
})

describe('Statistics come with Kotivalo Plus', () => {
  test('The server leaves out a flat without Plus', async () => {
    const view = await loadStatistics(deps('jussi'))
    expect(view.flats.map((flat) => flat.propertyId)).toEqual([kuusikuja])
    expect(view.leftOut).toEqual([
      {
        propertyId: rantatie,
        streetAddress: 'Rantatie 12 C 30',
        reason: 'no_plus',
      },
    ])
    // The flat's amounts, tenant and entry are nowhere in the answer.
    const text = JSON.stringify(view)
    expect(text).not.toContain('77777')
    expect(text).not.toContain('Aino')
  })

  test("A co-owner's Plus opens the statistics", async () => {
    const view = await loadStatistics(deps('jussi'))
    expect(view).toMatchObject({ hasPlus: false, accessible: 2, covered: 1 })
    expect(view.flats[0]?.statistics.start).toBe('2026-12')
    // Jussi's half of three rents against his half of the charges.
    expect(view.flats[0]?.statistics.months.map(rentOf)).toEqual([
      44500, 44500, 44500,
    ])
  })

  test('The statistics close when Plus ends', async () => {
    await removePlus('annika')
    const view = await loadStatistics(deps('annika'))
    expect(view.covered).toBe(0)
    expect(view.flats).toEqual([])
    expect(view.leftOut.map((flat) => flat.reason)).toEqual(['no_plus'])
    // Nothing recorded is deleted.
    const row = await env.DB.prepare(
      'SELECT count(*) AS n FROM rent_payments',
    ).first<{ n: number }>()
    expect(row?.n).toBe(6)
  })

  test('a free user without flats has no figures and no Plus', async () => {
    expect(await loadStatistics(deps('solo'))).toMatchObject({
      hasPlus: false,
      accessible: 0,
      covered: 0,
      flats: [],
      leftOut: [],
    })
  })

  test('a Plus user without flats is told they have none', async () => {
    await grantPlus('solo')
    expect(await loadStatistics(deps('solo'))).toMatchObject({
      hasPlus: true,
      accessible: 0,
      covered: 0,
    })
  })
})

describe('The statistics page', () => {
  test('An archived flat is in the statistics', async () => {
    await propertyRepository(db).setArchived('annika', kuusikuja, now)
    const view = await loadStatistics(deps('annika'))
    expect(view.flats.map((flat) => flat.propertyId)).toEqual([kuusikuja])
  })

  test("A former owner's flat is not in the statistics", async () => {
    await split(
      kuusikuja,
      [
        { userId: 'annika', share: 10000 },
        { userId: 'jussi', share: 0 },
      ],
      ['jussi'],
    )
    const view = await loadStatistics(deps('jussi'))
    expect(view.flats).toEqual([])
    expect(JSON.stringify(view)).not.toContain('Kuusikuja')
  })

  test('a flat with nothing recorded is named, with its rent and charges', async () => {
    const quiet = (
      await propertyRepository(db).create(
        'annika',
        details('Aamutie 1'),
        now,
        '2025-01-01',
      )
    ).id
    await recurringAmountRepository(db).setAmount({
      propertyId: quiet,
      actorId: 'annika',
      kind: 'maintenance_charge',
      amount: 15000,
      from: '2025-01-01',
      latestStart: null,
    })
    const view = await loadStatistics(deps('annika'))
    const flat = view.flats.find((f) => f.propertyId === quiet)
    expect(flat?.statistics).toEqual({ start: null, months: [] })
    expect(flat?.trend?.charges?.cents).toBe(15000)
    expect(view.leftOut).toContainEqual({
      propertyId: quiet,
      streetAddress: 'Aamutie 1',
      reason: 'nothing_recorded',
    })
  })
})

describe('The net result of a month', () => {
  test('A financing charge counts whatever its treatment', async () => {
    const amounts = recurringAmountRepository(db)
    await amounts.addFinancingCharge({
      propertyId: kuusikuja,
      actorId: 'annika',
      chargeId: crypto.randomUUID(),
      name: 'Putkiremontti',
      amount: 6000,
      from: '2025-01-01',
    })
    // December has no treatment; the later months are capitalised.
    await amounts.setTreatment({
      propertyId: kuusikuja,
      actorId: 'annika',
      treatment: 'capitalised',
      from: '2027-01-01',
      latestStart: null,
    })
    const view = await loadStatistics(deps('annika'), 'whole')
    expect(view.flats[0]?.statistics.months.map(financingOf)).toEqual([
      6000, 6000, 6000,
    ])
  })
})

describe('The rent and charges of a flat over time', () => {
  test('a one-off rent and a one-off charge are in the data', async () => {
    const tenancies = tenancyRepository(db)
    const [tenancy] = await tenancies.forProperties([kuusikuja])
    await tenancies.setRent({
      actorId: 'annika',
      propertyId: kuusikuja,
      tenancyId: tenancy.id,
      amount: 89000,
      from: '2026-01-01',
      latestStart: null,
    })
    const common = {
      actorId: 'annika',
      propertyId: kuusikuja,
      month: '2027-02',
      note: 'Salainen',
    }
    expect(
      await tenancies.setRentException({
        ...common,
        tenancyId: tenancy.id,
        amount: 60000,
      }),
    ).toBe(true)
    expect(
      await recurringAmountRepository(db).setException({
        ...common,
        kind: 'maintenance_charge',
        amount: 35000,
      }),
    ).toBe(true)
    const view = await loadStatistics(deps('annika'))
    expect(view.flats[0]?.trend?.steps.slice(-2)).toEqual([
      {
        month: '2027-02',
        rent: 60000,
        charges: 35000,
        rentOneOff: true,
        chargesOneOff: true,
      },
      { month: '2027-03', rent: 89000, charges: 20000 },
    ])
    // The note of a one-off month is not sent.
    expect(JSON.stringify(view)).not.toContain('Salainen')
  })
})

describe('Choosing whose statistics', () => {
  test('An unknown person in the statistics URL', async () => {
    const view = await loadStatistics(deps('annika'), 'someone-else')
    expect(view.holder).toEqual({ kind: 'own' })
    expect(rentOf(view.flats[0]?.statistics.months[0])).toBe(44500)
  })

  test("A co-owner's share and the whole flats", async () => {
    const own = await loadStatistics(deps('annika'))
    const whole = await loadStatistics(deps('annika'), 'whole')
    expect(own.people).toEqual([
      { userId: 'jussi', name: 'Jussi Laine', flats: 1 },
    ])
    expect(whole.holder).toEqual({ kind: 'whole' })
    expect(rentOf(whole.flats[0]?.statistics.months[0])).toBe(89000)
    expect(own.counts).toEqual({ own: 1, whole: 1 })
  })

  test("A flat the user can't see is not in a co-owner's figures", async () => {
    // Jussi's Rantatie is covered once Plus owns it too; Annika can't see it.
    await grantPlus('jussi')
    const view = await loadStatistics(deps('annika'), 'jussi')
    expect(view.holder).toMatchObject({ kind: 'person', userId: 'jussi' })
    expect(view.flats.map((flat) => flat.propertyId)).toEqual([kuusikuja])
    expect(view.people).toEqual([
      { userId: 'jussi', name: 'Jussi Laine', flats: 1 },
    ])
    expect(JSON.stringify(view)).not.toContain('Rantatie')
  })

  test("A member looks at the owner's figures", async () => {
    await addAccess(kuusikuja, 'liisa')
    const own = await loadStatistics(deps('liisa'))
    expect(own.holder).toEqual({ kind: 'own' })
    expect(own.flats).toEqual([])
    expect(own.leftOut).toContainEqual({
      propertyId: kuusikuja,
      streetAddress: 'Kuusikuja 3 B 12',
      reason: 'no_share',
    })
    expect(own.people.map((person) => person.userId)).toEqual([
      'annika',
      'jussi',
    ])
    const annika = await loadStatistics(deps('liisa'), 'annika')
    expect(rentOf(annika.flats[0]?.statistics.months[0])).toBe(44500)
  })
})

describe('The statistics read', () => {
  test('the same number of queries for one flat and three', async () => {
    await grantPlus('trio')
    await seedFlat('solo', 'Kuusikuja 1')
    await grantPlus('solo')
    for (const address of ['Kuusikuja 2', 'Kuusikuja 4', 'Kuusikuja 6']) {
      await seedFlat('trio', address)
    }
    const one = countingDb()
    const three = countingDb()
    const soloView = await loadStatistics(deps('solo', one.db))
    const trioView = await loadStatistics(deps('trio', three.db))
    expect(soloView.flats).toHaveLength(1)
    expect(trioView.flats).toHaveLength(3)
    expect(three.counter.queries).toBe(one.counter.queries)
    expect(one.counter.queries).toBeGreaterThan(5)
  })

  test('a user without a session is refused', async () => {
    setTestRequest(new Request('https://kotivalo.example/statistics'))
    await expect(statisticsDeps()).rejects.toThrow('Not signed in')
  })
})
