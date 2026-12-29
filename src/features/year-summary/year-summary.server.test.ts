import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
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
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  loadFlatYear,
  loadYearSummary,
  loadYearSummaryPdf,
  type YearSummaryDeps,
} from './year-summary.server'
import { yearEstimate } from './estimate'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 25 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0))

// 15 March 2026 at noon in Finland, the scenarios' spring day.
const spring = new Date(Date.UTC(2026, 2, 15, 10, 0, 0))

function deps(userId = 'annika', database = db, today = now): YearSummaryDeps {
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
    now: () => today,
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

  contractType: 'fixed_term',
  contractMade: '2025-03-15',
  validFrom: '2025-03-15',
  termEnd: '2026-12-14',
  dueDay: 5,
}

const addAccess = (propertyId: string, userId: string, role = 'member') =>
  env.DB.prepare(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(propertyId, userId, role, now.getTime())
    .run()

/**
 * A flat of `owner` from `from`, with a maintenance charge, a water usage
 * charge, a tenancy and one rent payment in April 2025.
 */
async function seedFlat(owner: string, address: string, from = '2025-01-01') {
  const id = (
    await propertyRepository(db).create(owner, details(address), now, from)
  ).id
  await recurringAmountRepository(db).setAmount({
    propertyId: id,
    actorId: owner,
    kind: 'maintenance_charge',
    amount: 20000,
    from,
    latestStart: null,
  })
  await usageChargeRepository(db).add({
    actorId: owner,
    propertyId: id,
    kind: 'water',
    basis: 'fixed',
    description: null,
    amount: 2000,
    from,
  })
  const tenancy =
    (await tenancyRepository(db).create(owner, id, aino, now)) ?? ''
  await rentPaymentRepository(db).record(
    owner,
    id,
    {
      tenancyId: tenancy,
      month: '2025-04',
      amount: 89000,
      paidOn: '2025-04-04',
    },
    now,
  )
  return id
}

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
    'user',
  )
  for (const id of ['annika', 'jussi', 'mikko', 'stranger', 'solo', 'trio']) {
    await addTestUser(id)
    await grantPlus(id)
  }
  for (const [id, name] of [
    ['annika', 'Annika'],
    ['jussi', 'Jussi Laine'],
    ['mikko', 'Mikko Virtanen'],
  ]) {
    await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
      .bind(name, id)
      .run()
  }
  // Kuusikuja: Annika and Jussi 50 % each from 1 May 2024.
  kuusikuja = await seedFlat('annika', 'Kuusikuja 3 B 12', '2024-05-01')
  await addAccess(kuusikuja, 'jussi')
  await ownershipRepository(db).change({
    propertyId: kuusikuja,
    actorId: 'annika',
    currentStart: '2024-05-01',
    from: '2024-05-01',
    reason: 'sale',
    split: [
      { userId: 'annika', share: 5000 },
      { userId: 'jussi', share: 5000 },
    ],
    removeAccess: [],
  })
  rantatie = await seedFlat('annika', 'Rantatie 15 C 21')
})

describe('The year summary page', () => {
  test('The cards of the flats owned in the year', async () => {
    const view = await loadYearSummary(deps(), 2025)
    expect(view.year).toBe(2025)
    expect(view.years).toEqual([2024, 2025, 2026])
    const byAddress = Object.fromEntries(
      view.flats.map((card) => [card.streetAddress, card]),
    )
    expect(byAddress['Kuusikuja 3 B 12']).toMatchObject({
      propertyId: kuusikuja,
      share: 5000,
      income: 44500,
      // 12 × (200,00 + 20,00) € at 50 %.
      costs: 132000,
    })
    expect(byAddress['Rantatie 15 C 21']).toMatchObject({
      propertyId: rantatie,
      share: 10000,
      income: 89000,
      costs: 264000,
    })
    expect(view.notIncluded).toEqual([])
  })

  test('A flat without a share is named, not summarised', async () => {
    const hallilantie = await seedFlat('jussi', 'Hallilantie 12 B 8')
    await addAccess(hallilantie, 'annika')
    const view = await loadYearSummary(deps(), 2025)
    expect(view.flats.map((card) => card.propertyId)).not.toContain(hallilantie)
    expect(view.notIncluded).toEqual([
      { propertyId: hallilantie, streetAddress: 'Hallilantie 12 B 8' },
    ])
  })

  test('No share in any flat', async () => {
    const flat = await seedFlat('annika', 'Koivupolku 7 A 4')
    await addAccess(flat, 'stranger')
    const view = await loadYearSummary(deps('stranger'))
    expect(view.flats).toEqual([])
    // A member without a share moves between the years of the whole flats.
    expect(view.years).toEqual([2025, 2026])
    expect(view.notIncluded.map((f) => f.propertyId)).toEqual([flat])
  })

  test('Moving to the previous year', async () => {
    const view = await loadYearSummary(deps(), 2024)
    expect(view.year).toBe(2024)
    expect(view.flats.map((card) => card.propertyId)).toEqual([kuusikuja])
    expect(view.notIncluded.map((f) => f.propertyId)).toEqual([rantatie])
  })

  test('Without a year the summary opens on the opening year', async () => {
    // 25 November: the current year.
    expect((await loadYearSummary(deps())).year).toBe(2026)
  })

  test('A year outside the range opens the nearest year', async () => {
    expect((await loadYearSummary(deps(), 2010)).year).toBe(2024)
    expect((await loadYearSummary(deps(), 2040)).year).toBe(2026)
  })

  test('A card leaves out payment rows and tenants', async () => {
    const view = await loadYearSummary(deps(), 2025)
    expect(JSON.stringify(view)).not.toContain('paidOn')
    expect(JSON.stringify(view)).not.toContain('Aino')
  })
})

describe('Flats in the year summary', () => {
  test('An archived flat is included', async () => {
    await propertyRepository(db).setArchived('annika', kuusikuja, now)
    const view = await loadYearSummary(deps(), 2025)
    expect(view.flats.map((card) => card.propertyId)).toContain(kuusikuja)
  })
})

describe('The form 7H page of a flat', () => {
  test('The rows of a flat', async () => {
    const view = await loadFlatYear(deps(), rantatie, 2025)
    expect(view.ok).toBe(true)
    if (!view.ok) {
      return
    }
    expect(view.property.streetAddress).toBe('Rantatie 15 C 21')
    expect(view.flat?.rows['2.1'].cents).toBe(89000)
    expect(view.flat?.rows['2.2'].parts).toEqual([
      { key: 'maintenance_charge', cents: 240000 },
      { key: 'water', cents: 24000 },
    ])
    expect(view.flat?.details.tenant).toEqual({
      kind: 'one',
      name: 'Aino Koski',
    })
  })

  test("A flat the user can't see", async () => {
    expect(await loadFlatYear(deps('stranger'), kuusikuja, 2025)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test('A flat without a share that year', async () => {
    const flat = await seedFlat('annika', 'Koivupolku 7 A 4')
    await addAccess(flat, 'jussi')
    const view = await loadFlatYear(deps('jussi'), flat, 2025)
    expect(view).toMatchObject({ ok: true, year: 2025, flat: null })
  })

  test('An archived flat opens', async () => {
    await propertyRepository(db).setArchived('annika', kuusikuja, now)
    const view = await loadFlatYear(deps(), kuusikuja, 2025)
    expect(view).toMatchObject({ ok: true, flat: { details: { share: 5000 } } })
  })
})

describe('The breakdown of a form 7H row', () => {
  test('The breakdown of the page lists the items of the rows', async () => {
    const view = await loadFlatYear(deps(), rantatie, 2025)
    if (!view.ok || !view.flat) {
      throw new Error('expected a flat')
    }
    const [rent] = view.flat.breakdown['2.1']
    expect(rent).toMatchObject({ part: 'rent_payments', cents: 89000 })
    expect(rent.groups[0].lines).toEqual([
      expect.objectContaining({
        kind: 'payment',
        month: '2025-04',
        tenants: [{ firstName: 'Aino', lastName: 'Koski' }],
        fromDeposit: false,
        cents: 89000,
      }),
    ])
    const maintenance = view.flat.breakdown['2.2'].find(
      (p) => p.part === 'maintenance_charge',
    )
    expect(maintenance?.groups[0].lines).toEqual([
      expect.objectContaining({
        kind: 'run',
        from: '2025-01',
        to: '2025-12',
        monthly: 20000,
        cents: 240000,
      }),
    ])
  })

  test('Rent kept from the deposit is marked on its payment', async () => {
    const [tenancy] = await tenancyRepository(db).forProperty(rantatie)
    await depositReturnRepository(db).record(
      'annika',
      rantatie,
      tenancy.id,
      { returnedOn: '2025-06-10', rentKept: 30000, damageKept: 0, note: null },
      [{ month: '2025-05', amount: 30000 }],
      now,
    )
    const view = await loadFlatYear(deps(), rantatie, 2025)
    if (!view.ok || !view.flat) {
      throw new Error('expected a flat')
    }
    expect(
      view.flat.breakdown['2.1'][0].groups[0].lines.map(
        (line) => line.kind === 'payment' && line.fromDeposit,
      ),
    ).toEqual([false, true])
  })

  test("Another owner's figures have the breakdown", async () => {
    const view = await loadFlatYear(deps(), kuusikuja, 2025, 'jussi')
    if (!view.ok || !view.flat) {
      throw new Error('expected a flat')
    }
    const [rent] = view.flat.breakdown['2.1']
    expect(rent).toMatchObject({ shared: true, cents: 44500 })
    expect(rent.groups).toMatchObject([{ share: 5000, cents: 89000 }])
  })
})

describe('Loading the year summary', () => {
  test('the number of queries does not grow with the flats', async () => {
    await seedFlat('solo', 'Kuusikuja 1')
    for (const address of ['Kuusikuja 2', 'Kuusikuja 4', 'Kuusikuja 6']) {
      await seedFlat('trio', address)
    }
    const one = countingDb()
    const three = countingDb()
    const soloView = await loadYearSummary(deps('solo', one.db), 2025)
    const trioView = await loadYearSummary(deps('trio', three.db), 2025)
    expect(soloView.flats).toHaveLength(1)
    expect(trioView.flats).toHaveLength(3)
    expect(three.counter.queries).toBe(one.counter.queries)
    expect(one.counter.queries).toBeGreaterThan(5)
    expect(one.counter.queries).toBeLessThanOrEqual(20)
  })

  test('a failed read leaves no other read failing unhandled', async () => {
    await seedFlat('solo', 'Kuusikuja 1')
    const unhandled: unknown[] = []
    const record = (event: PromiseRejectionEvent) => {
      unhandled.push(event.reason)
      event.preventDefault()
    }
    addEventListener('unhandledrejection', record)
    try {
      const base = deps('solo')
      const failing: YearSummaryDeps = {
        ...base,
        ownership: {
          ...base.ownership,
          rowsFor: () => Promise.reject(new Error('ownership')),
        },
        tenancies: {
          ...base.tenancies,
          forProperties: () =>
            new Promise((_, reject) =>
              setTimeout(() => {
                reject(new Error('tenancies'))
              }, 10),
            ),
        },
      }
      await expect(loadYearSummary(failing, 2025)).rejects.toThrow()
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(unhandled).toEqual([])
    } finally {
      removeEventListener('unhandledrejection', record)
    }
  })

  test('more tenancies and fees than D1 binds in one query still load', async () => {
    // 110 earlier one-month tenancies of Rantatie, each with a rent, its
    // occupants and two fees: over D1's 100 bound parameters per query.
    const statements = Array.from({ length: 110 }, (_, i) => {
      const id = `old-${String(i)}`
      const from = `${String(2010 + Math.floor(i / 12))}-${String((i % 12) + 1).padStart(2, '0')}-01`
      const to = `${from.slice(0, 8)}28`
      return [
        env.DB.prepare(
          "INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, valid_to, due_day, created_by, created_at, updated_at) VALUES (?, ?, 'Aino Koski', 'open_ended', ?, ?, ?, 5, 'annika', ?, ?)",
        ).bind(id, rantatie, from, from, to, now.getTime(), now.getTime()),
        env.DB.prepare(
          'INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from, valid_to) VALUES (?, ?, 89000, ?, ?)',
        ).bind(`${id}-rent`, id, from, to),
        env.DB.prepare(
          'INSERT INTO tenancy_occupants (id, tenancy_id, persons, valid_from, valid_to) VALUES (?, ?, 1, ?, ?)',
        ).bind(`${id}-occupants`, id, from, to),
        ...['water', 'parking'].flatMap((kind) => [
          env.DB.prepare(
            "INSERT INTO tenant_fees (id, tenancy_id, kind, basis, description) VALUES (?, ?, ?, 'fixed', NULL)",
          ).bind(`${id}-${kind}`, id, kind),
          env.DB.prepare(
            'INSERT INTO tenant_fee_amounts (id, tenant_fee_id, amount, valid_from, valid_to) VALUES (?, ?, 1500, ?, ?)',
          ).bind(`${id}-${kind}-amount`, `${id}-${kind}`, from, to),
        ]),
      ]
    })
    await env.DB.batch(statements.flat())
    const view = await loadYearSummary(deps(), 2025)
    expect(view.flats.map((f) => f.propertyId)).toContain(rantatie)
    const flat = await loadFlatYear(deps(), rantatie, 2025)
    expect(flat.ok && flat.flat?.rows['2.1'].cents).toBe(89000)
  })
})

describe('Rent kept from the deposit', () => {
  test('The rent kept counts in the year of the return', async () => {
    const [tenancy] = await tenancyRepository(db).forProperty(rantatie)
    const id = await depositReturnRepository(db).record(
      'annika',
      rantatie,
      tenancy.id,
      { returnedOn: '2025-06-10', rentKept: 30000, damageKept: 0, note: null },
      [{ month: '2025-05', amount: 30000 }],
      now,
    )
    expect(id).not.toBeNull()
    const flat = await loadFlatYear(deps(), rantatie, 2025)
    expect(flat.ok && flat.flat?.rows['2.1'].cents).toBe(119000)
    const next = await loadFlatYear(deps(), rantatie, 2026)
    expect(next.ok && next.flat?.rows['2.1'].cents).toBe(0)
  })
})

/** Annika and `other` 50 % each of a new flat of Annika, from `from`. */
async function coOwn(
  address: string,
  other: string,
  from: string,
  to?: string,
) {
  const id = await seedFlat('annika', address)
  await addAccess(id, other)
  await ownershipRepository(db).change({
    propertyId: id,
    actorId: 'annika',
    currentStart: '2025-01-01',
    from,
    reason: 'sale',
    split: [
      { userId: 'annika', share: 5000 },
      { userId: other, share: 5000 },
    ],
    removeAccess: [],
  })
  if (to !== undefined) {
    await ownershipRepository(db).change({
      propertyId: id,
      actorId: 'annika',
      currentStart: from,
      from: to,
      reason: 'sale',
      split: [{ userId: 'annika', share: 10000 }],
      removeAccess: [other],
    })
  }
  return id
}

describe('The year summary as a table on wide screens', () => {
  test("a card's rows are the form 7H page's", async () => {
    const view = await loadYearSummary(deps(), 2025)
    expect(view.flats).toHaveLength(2)
    for (const { propertyId, rows, income, costs } of view.flats) {
      const page = await loadFlatYear(deps(), propertyId, 2025)
      const of = page.ok ? page.flat?.rows : undefined
      expect(rows).toEqual({
        '2.1': of?.['2.1'].cents,
        '2.2': of?.['2.2'].cents,
        '2.3': of?.['2.3'].cents,
        '2.4': of?.['2.4'].cents,
        '2.5': of?.['2.5'].cents,
      })
      expect(rows['2.1']).toBe(income)
      expect(rows['2.2'] + rows['2.3'] + rows['2.4'] + rows['2.5']).toBe(costs)
    }
  })
})

describe('The form 7H page on wide screens', () => {
  const flatsOf = async (
    userId: string,
    propertyId: string,
    year: number,
    person?: string,
  ) => {
    const page = await loadFlatYear(deps(userId), propertyId, year, person)
    return page.ok
      ? page.flats
          .map((flat) => `${flat.streetAddress}: ${String(flat.share)}`)
          .sort()
      : undefined
  }

  test("the flats are the summary's, with the person's share", async () => {
    const koivupolku = await coOwn(
      'Koivupolku 7 A 4',
      'mikko',
      '2025-01-01',
      '2025-07-01',
    )
    expect(await flatsOf('annika', kuusikuja, 2025)).toEqual([
      'Koivupolku 7 A 4: 10000',
      'Kuusikuja 3 B 12: 5000',
      'Rantatie 15 C 21: 10000',
    ])
    expect(await flatsOf('annika', kuusikuja, 2025, 'jussi')).toEqual([
      'Kuusikuja 3 B 12: 5000',
    ])
    expect(await flatsOf('annika', rantatie, 2025, 'whole')).toHaveLength(3)
    // Only Kuusikuja had an owner in 2024.
    expect(await flatsOf('annika', rantatie, 2024)).toEqual([
      'Kuusikuja 3 B 12: 5000',
    ])
    // A former owner has the flat of their period, for their own share.
    expect(await flatsOf('mikko', koivupolku, 2025, 'whole')).toEqual([
      'Koivupolku 7 A 4: 5000',
    ])
    expect(await flatsOf('jussi', kuusikuja, 2025, 'whole')).toEqual([
      'Kuusikuja 3 B 12: 10000',
    ])
  })
})

describe('Choosing whose figures', () => {
  test("The sheet lists the year's owners", async () => {
    const koivupolku = await coOwn(
      'Koivupolku 7 A 4',
      'mikko',
      '2025-01-01',
      '2025-07-01',
    )
    const view = await loadYearSummary(deps(), 2025)
    expect(view.holder).toEqual({ kind: 'own' })
    expect(view.people).toEqual([
      { userId: 'jussi', name: 'Jussi Laine', flats: 1 },
      { userId: 'mikko', name: 'Mikko Virtanen', flats: 1 },
    ])
    expect(view.counts).toEqual({ own: 3, whole: 3 })
    expect(view.flats.map((f) => f.propertyId)).toContain(koivupolku)
  })

  test('No selector for a sole owner', async () => {
    await seedFlat('solo', 'Kuusikuja 1')
    const view = await loadYearSummary(deps('solo'), 2025)
    expect(view.people).toEqual([])
    expect(view.counts).toEqual({ own: 1, whole: 1 })
  })

  test('A person without a share that year', async () => {
    const koivupolku = await coOwn(
      'Koivupolku 7 A 4',
      'jussi',
      '2025-01-01',
      '2025-07-01',
    )
    // Jussi also co-owns Kuusikuja: leave him only Koivupolku, ended 2025-06-30.
    await env.DB.prepare('DELETE FROM properties WHERE id = ?')
      .bind(kuusikuja)
      .run()
    const view = await loadYearSummary(deps(), 2026, 'jussi')
    expect(view.holder).toEqual({
      kind: 'person',
      userId: 'jussi',
      name: 'Jussi Laine',
    })
    expect(view.year).toBe(2026)
    expect(view.flats).toEqual([])
    expect(view.notIncluded.map((f) => f.propertyId)).toContain(koivupolku)
    // The selector keeps Jussi, with no flats, so the choice stays marked.
    expect(view.people).toEqual([
      { userId: 'jussi', name: 'Jussi Laine', flats: 0 },
    ])
  })

  test('An unknown person in the URL', async () => {
    const own = await loadYearSummary(deps(), 2025)
    const view = await loadYearSummary(deps(), 2025, 'someone-else')
    expect(view).toEqual(own)
    // A person who owns none of the user's flats stays unknown.
    await seedFlat('mikko', 'Pyynikintie 5 A 3')
    expect(await loadYearSummary(deps(), 2025, 'mikko')).toEqual(own)
  })
})

describe("Another owner's figures", () => {
  test("A co-owner's cards", async () => {
    const view = await loadYearSummary(deps(), 2025, 'jussi')
    expect(view.holder).toMatchObject({ kind: 'person', name: 'Jussi Laine' })
    expect(view.flats).toHaveLength(1)
    expect(view.flats[0]).toMatchObject({
      propertyId: kuusikuja,
      share: 5000,
      income: 44500,
      costs: 132000,
    })
    expect(view.notIncluded).toEqual([
      { propertyId: rantatie, streetAddress: 'Rantatie 15 C 21' },
    ])
  })

  test("A member sees an owner's figures", async () => {
    const view = await loadYearSummary(deps('stranger'), 2025, 'annika')
    expect(view.flats).toEqual([])
    await addAccess(kuusikuja, 'stranger')
    const seen = await loadYearSummary(deps('stranger'), 2025, 'annika')
    expect(seen.holder).toMatchObject({ kind: 'person', name: 'Annika' })
    expect(seen.flats.map((f) => f.propertyId)).toEqual([kuusikuja])
    expect(seen.flats[0]).toMatchObject({ share: 5000, income: 44500 })
  })

  test("A flat the user can't see is not counted", async () => {
    await coOwn('Koivupolku 7 A 4', 'mikko', '2025-03-01')
    const pyynikintie = await seedFlat('mikko', 'Pyynikintie 5 A 3')
    const view = await loadYearSummary(deps(), 2025, 'mikko')
    expect(JSON.stringify(view)).not.toContain(pyynikintie)
    expect(JSON.stringify(view)).not.toContain('Pyynikintie')
    expect(view.flats.map((f) => f.streetAddress)).toEqual(['Koivupolku 7 A 4'])
  })

  test("A co-owner's form 7H page", async () => {
    const view = await loadFlatYear(deps(), kuusikuja, 2025, 'jussi')
    expect(view).toMatchObject({
      ok: true,
      holder: { kind: 'person', name: 'Jussi Laine' },
      owners: [],
      flat: { details: { share: 5000 }, rows: { '2.1': { cents: 44500 } } },
    })
  })

  test("a co-owner of another flat has no share on this flat's page", async () => {
    // Jussi co-owns Kuusikuja, not Rantatie.
    const view = await loadFlatYear(deps(), rantatie, 2025, 'jussi')
    expect(view).toMatchObject({
      ok: true,
      holder: { kind: 'person', userId: 'jussi', name: 'Jussi Laine' },
      flat: null,
    })
  })
})

describe('The whole flats', () => {
  test('The whole flats include a flat without the own share', async () => {
    const hallilantie = await seedFlat('jussi', 'Hallilantie 12 B 8')
    await addAccess(hallilantie, 'annika')
    const view = await loadYearSummary(deps(), 2025, 'whole')
    expect(view.holder).toEqual({ kind: 'whole' })
    expect(view.flats.map((f) => f.propertyId).sort()).toEqual(
      [hallilantie, kuusikuja, rantatie].sort(),
    )
    const card = view.flats.find((f) => f.propertyId === kuusikuja)
    expect(card).toMatchObject({ share: 10000, income: 89000 })
    expect(card?.owners).toEqual([
      { name: 'Annika', share: 5000, isYou: true },
      { name: 'Jussi Laine', share: 5000, isYou: false },
    ])
    expect(view.notIncluded).toEqual([])
  })

  test('An owner change in the middle of the year', async () => {
    await coOwn('Koivupolku 7 A 4', 'jussi', '2025-01-01', '2025-07-01')
    const view = await loadYearSummary(deps(), 2025, 'whole')
    const card = view.flats.find((f) => f.streetAddress === 'Koivupolku 7 A 4')
    expect(card?.owners).toEqual([
      { name: 'Annika', share: 10000, isYou: true },
      { name: 'Jussi Laine', share: 5000, isYou: false },
    ])
    expect(card?.checks.some((c) => c.kind === 'share_changed')).toBe(false)
  })
})

describe('The year the summary opens on', () => {
  test('The years of another owner', async () => {
    // Annika's flat since 2022-06-12, Mikko's 50 % of it from 2025-03-01.
    const flat = await seedFlat('annika', 'Koivupolku 7 A 4', '2022-06-12')
    await addAccess(flat, 'mikko')
    await ownershipRepository(db).change({
      propertyId: flat,
      actorId: 'annika',
      currentStart: '2022-06-12',
      from: '2025-03-01',
      reason: 'sale',
      split: [
        { userId: 'annika', share: 5000 },
        { userId: 'mikko', share: 5000 },
      ],
      removeAccess: [],
    })
    const at = deps('annika', db, spring)
    expect((await loadYearSummary(at, undefined, 'mikko')).years).toEqual([
      2025, 2026,
    ])
    expect((await loadYearSummary(at, undefined, 'whole')).years).toEqual([
      2022, 2023, 2024, 2025, 2026,
    ])
  })

  test('A member without a share moves between years', async () => {
    const flat = await seedFlat('annika', 'Koivupolku 7 A 4', '2022-06-12')
    await addAccess(flat, 'stranger')
    const view = await loadYearSummary(deps('stranger', db, spring))
    expect(view.years).toEqual([2022, 2023, 2024, 2025, 2026])
    expect(view.holder).toEqual({ kind: 'own' })
    expect(view.year).toBe(2025)
  })
})

describe("The whole flat's page", () => {
  test("The whole flat's rows and owners", async () => {
    const view = await loadFlatYear(deps(), kuusikuja, 2025, 'whole')
    expect(view).toMatchObject({
      ok: true,
      holder: { kind: 'whole' },
      flat: { rows: { '2.1': { cents: 89000 } } },
    })
    if (!view.ok) {
      return
    }
    expect(view.owners).toEqual([
      {
        userId: 'annika',
        name: 'Annika',
        share: 5000,
        income: 44500,
        isYou: true,
      },
      {
        userId: 'jussi',
        name: 'Jussi Laine',
        share: 5000,
        income: 44500,
        isYou: false,
      },
    ])
  })
})

describe('The PDF view', () => {
  test('The PDF view has the figures of the page', async () => {
    for (const person of [undefined, 'jussi', 'whole']) {
      const page = await loadYearSummary(deps(), 2025, person)
      const pdf = await loadYearSummaryPdf(deps(), 2025, person)
      expect(pdf.cards).toEqual(page.flats)
      expect(pdf.notIncluded).toEqual(page.notIncluded)
      expect(pdf.holder).toEqual(page.holder)
      expect(pdf.flats.map((f) => f.propertyId)).toEqual(
        pdf.cards.map((c) => c.propertyId),
      )
      for (const flat of pdf.flats) {
        const year = await loadFlatYear(deps(), flat.propertyId, 2025, person)
        if (!year.ok || !year.flat) {
          throw new Error('The flat year is missing')
        }
        // The breakdown is for the page only.
        const { breakdown, ...figures } = year.flat
        expect(breakdown).toBeDefined()
        expect(flat).not.toHaveProperty('breakdown')
        expect(flat).toMatchObject({
          streetAddress: year.property.streetAddress,
          postcode: year.property.postcode,
          city: year.property.city,
          owners: year.owners,
          ...figures,
        })
      }
    }
  })

  test("The own share's name, another owner's name and the year", async () => {
    const own = await loadYearSummaryPdf(deps(), 2025)
    expect(own).toMatchObject({ holder: { kind: 'own' }, holderName: 'Annika' })
    const other = await loadYearSummaryPdf(deps(), 2025, 'jussi')
    expect(other).toMatchObject({
      holder: { kind: 'person', userId: 'jussi' },
      holderName: 'Jussi Laine',
    })
    const whole = await loadYearSummaryPdf(deps(), 2025, 'whole')
    expect(whole).toMatchObject({ holder: { kind: 'whole' }, holderName: '' })
    expect(whole.flats[0]?.owners.length).toBeGreaterThan(0)
    expect((await loadYearSummaryPdf(deps(), 1999)).year).toBe(2024)
    expect((await loadYearSummaryPdf(deps(), 2100)).year).toBe(2026)
  })

  test("No flat the user can't see", async () => {
    const view = await loadYearSummaryPdf(deps('stranger'), 2025)
    expect(view.flats).toEqual([])
    expect(view.cards).toEqual([])
    const jussi = await loadYearSummaryPdf(deps('stranger'), 2025, 'jussi')
    expect(jussi.flats).toEqual([])
  })

  test('The PDF view keeps the fixed number of queries', async () => {
    await seedFlat('solo', 'Kuusikuja 1')
    for (const address of ['Kuusikuja 2', 'Kuusikuja 4', 'Kuusikuja 6']) {
      await seedFlat('trio', address)
    }
    const one = countingDb()
    const three = countingDb()
    const page = countingDb()
    await loadYearSummary(deps('trio', page.db), 2025)
    const soloView = await loadYearSummaryPdf(deps('solo', one.db), 2025)
    const trioView = await loadYearSummaryPdf(deps('trio', three.db), 2025)
    expect(soloView.flats).toHaveLength(1)
    expect(trioView.flats).toHaveLength(3)
    expect(three.counter.queries).toBe(one.counter.queries)
    expect(three.counter.queries).toBe(page.counter.queries)
  })
})

describe("A former owner's year summary", () => {
  /** Annika records herself at 100 % from 1 July 2025; Jussi's access goes. */
  async function jussiSells(removeAccess: string[] = ['jussi']) {
    await ownershipRepository(db).change({
      propertyId: kuusikuja,
      actorId: 'annika',
      currentStart: '2024-05-01',
      from: '2025-07-01',
      reason: 'sale',
      split: [
        { userId: 'annika', share: 10000 },
        { userId: 'jussi', share: 0 },
      ],
      removeAccess,
    })
  }

  test('A former owner sees their period', async () => {
    await jussiSells()
    const view = await loadYearSummary(deps('jussi'), 2025)
    expect(view.flats).toHaveLength(1)
    expect(view.flats[0]).toMatchObject({
      propertyId: kuusikuja,
      share: 5000,
      income: 44500,
      // 6 × (200,00 + 20,00) € at 50 %.
      costs: 66000,
    })
    expect(view.counts.own).toBe(1)
    expect(await propertyRepository(db).listForUser('jussi')).toEqual([])
    const page = await loadFlatYear(deps('jussi'), kuusikuja, 2025)
    expect(page).toMatchObject({
      ok: true,
      former: true,
      owners: [],
      holder: { kind: 'own' },
      flat: { details: { share: 5000 } },
    })
    // Only the tenant of the own period, on the page and in the PDF.
    const pdf = await loadYearSummaryPdf(deps('jussi'), 2025)
    expect(pdf.flats[0]?.details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-03-15', to: '2025-06-30' },
    ])
    expect(pdf.flats[0]?.details.period).toEqual({
      from: '2025-03-15',
      to: '2025-06-30',
    })
  })

  describe('The breakdown of a form 7H row', () => {
    test("A tenant after a former owner's sale is not named", async () => {
      await jussiSells()
      const [aino] = await tenancyRepository(db).forProperty(kuusikuja)
      expect(
        await tenancyRepository(db).end(
          'annika',
          kuusikuja,
          aino.id,
          {
            noticeGivenBy: 'tenant',
            noticeDate: '2025-05-01',
            lastDay: '2025-06-30',
          },
          now,
        ),
      ).toBe(true)
      const pekka = await tenancyRepository(db).create(
        'annika',
        kuusikuja,
        {
          ...aino,
          tenants: [tenantNamed('Pekka Laine')],
          contractMade: '2025-06-01',
          validFrom: '2025-07-01',
          termEnd: '2026-06-30',
        },
        now,
      )
      expect(pekka).not.toBeNull()
      // July's rent paid in advance, while Jussi still had his share.
      expect(
        await rentPaymentRepository(db).record(
          'annika',
          kuusikuja,
          {
            tenancyId: pekka ?? '',
            month: '2025-07',
            amount: 89000,
            paidOn: '2025-06-28',
          },
          now,
        ),
      ).not.toBeNull()
      const view = await loadFlatYear(deps('jussi'), kuusikuja, 2025)
      if (!view.ok || !view.flat) {
        throw new Error('expected a flat')
      }
      const lines = view.flat.breakdown['2.1'][0].groups.flatMap((g) => g.lines)
      expect(lines).toEqual([
        expect.objectContaining({
          month: '2025-04',
          tenants: [{ firstName: 'Aino', lastName: 'Koski' }],
        }),
        expect.objectContaining({ month: '2025-07', tenants: null }),
      ])
      expect(JSON.stringify(view)).not.toContain('Pekka')
    })

    test("A former owner's year summary has no tenant's contact details", async () => {
      await jussiSells()
      await env.DB.prepare(
        "UPDATE tenancy_tenants SET phone = '040 999 8877', email = 'aino.secret@example.com'",
      ).run()
      await env.DB.prepare(
        "UPDATE tenancies SET tenant_phone = '040 999 8877', tenant_email = 'aino.secret@example.com'",
      ).run()
      const view = await loadFlatYear(deps('jussi'), kuusikuja, 2025)
      expect(view.ok).toBe(true)
      const text = JSON.stringify(view)
      expect(text).not.toContain('040 999 8877')
      expect(text).not.toContain('aino.secret@example.com')
    })

    test("A former owner's breakdown has no links", async () => {
      await jussiSells()
      const tenancy = await env.DB.prepare(
        'SELECT id FROM tenancies WHERE property_id = ?',
      )
        .bind(kuusikuja)
        .first<{ id: string }>()
      // A payment after the sale, besides the fixture's April payment.
      const august = await rentPaymentRepository(db).record(
        'annika',
        kuusikuja,
        {
          tenancyId: tenancy?.id ?? '',
          month: '2025-08',
          amount: 89000,
          paidOn: '2025-08-04',
        },
        now,
      )
      expect(august).not.toBeNull()
      const view = await loadFlatYear(deps('jussi'), kuusikuja, 2025)
      if (!view.ok || !view.flat) {
        throw new Error('expected a flat')
      }
      // Without access the page has no links (`former`), and the rent
      // payments are only those of his own period.
      expect(view.former).toBe(true)
      const [rent] = view.flat.breakdown['2.1']
      expect(rent).toMatchObject({ part: 'rent_payments', cents: 44500 })
      expect(rent.groups.flatMap((g) => g.lines)).toEqual([
        expect.objectContaining({
          kind: 'payment',
          date: '2025-04-04',
          month: '2025-04',
          tenants: [{ firstName: 'Aino', lastName: 'Koski' }],
        }),
      ])
      // Only the own period's items: the maintenance charge of January to June.
      const charge = view.flat.breakdown['2.2'].find(
        (p) => p.part === 'maintenance_charge',
      )
      expect(charge?.groups).toMatchObject([{ share: 5000, cents: 120000 }])
      expect(charge?.groups[0].lines).toMatchObject([
        { kind: 'run', from: '2025-01', to: '2025-06' },
      ])
    })
  })

  test('Only the own share of a former flat', async () => {
    await jussiSells()
    const whole = await loadYearSummary(deps('jussi'), 2025, 'whole')
    expect(whole.flats).toEqual([])
    expect(whole.counts.whole).toBe(0)
    const sheet = await loadYearSummary(deps('jussi'), 2025, 'annika')
    // A person he can't see falls back to his own share; the former flat
    // never makes Annika a known person.
    expect(sheet.holder).toEqual({ kind: 'own' })
    expect(sheet.people).toEqual([])
    const page = await loadFlatYear(deps('jussi'), kuusikuja, 2025, 'annika')
    expect(page).toMatchObject({
      ok: true,
      former: true,
      holder: { kind: 'own' },
      flat: { details: { share: 5000 } },
    })
    const wholePage = await loadFlatYear(
      deps('jussi'),
      kuusikuja,
      2025,
      'whole',
    )
    expect(wholePage).toMatchObject({ holder: { kind: 'own' }, owners: [] })
    const pdf = await loadYearSummaryPdf(deps('jussi'), 2025, 'whole')
    expect(pdf.flats).toEqual([])
  })

  test("The years after a former owner's period", async () => {
    await jussiSells()
    await seedFlat('jussi', 'Hallilantie 12 B 8', '2025-01-01')
    const view = await loadYearSummary(deps('jussi'), 2026)
    expect(view.year).toBe(2026)
    expect(view.flats.map((card) => card.streetAddress)).toEqual([
      'Hallilantie 12 B 8',
    ])
    expect(view.notIncluded).toEqual([])
    expect(view.counts.own).toBe(1)
  })

  test('A member who leaves after their share ended', async () => {
    await jussiSells([])
    expect(
      (await loadYearSummary(deps('jussi'), 2025)).flats.map(
        (card) => card.propertyId,
      ),
    ).toEqual([kuusikuja])
    await env.DB.prepare(
      "DELETE FROM property_access WHERE user_id = 'jussi'",
    ).run()
    const view = await loadYearSummary(deps('jussi'), 2025)
    expect(view.flats.map((card) => card.propertyId)).toEqual([kuusikuja])
    expect(view.notIncluded).toEqual([])
  })

  test('A member keeps the whole year of the tenants', async () => {
    await jussiSells([])
    const page = await loadFlatYear(deps('jussi'), kuusikuja, 2025)
    expect(page).toMatchObject({ ok: true, former: false })
    const pdf = await loadYearSummaryPdf(deps('jussi'), 2025)
    expect(pdf.flats[0]?.details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-03-15', to: '2025-12-31' },
    ])
  })

  test('A user who never had a share still gets not found', async () => {
    await jussiSells()
    expect(await loadFlatYear(deps('mikko'), kuusikuja, 2025)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    await addAccess(kuusikuja, 'mikko')
    await env.DB.prepare(
      "DELETE FROM property_access WHERE user_id = 'mikko'",
    ).run()
    expect(await loadFlatYear(deps('mikko'), kuusikuja, 2025)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    expect((await loadYearSummary(deps('mikko'), 2025)).flats).toEqual([])
  })

  test('The query count stays fixed with a former flat', async () => {
    await jussiSells()
    await seedFlat('solo', 'Kuusikuja 1')
    for (const address of ['Kuusikuja 2', 'Kuusikuja 4']) {
      await seedFlat('jussi', address)
    }
    const one = countingDb()
    const three = countingDb()
    expect(
      (await loadYearSummary(deps('solo', one.db), 2025)).flats,
    ).toHaveLength(1)
    expect(
      (await loadYearSummary(deps('jussi', three.db), 2025)).flats,
    ).toHaveLength(3)
    expect(three.counter.queries).toBe(one.counter.queries)
    const pdf = countingDb()
    await loadYearSummaryPdf(deps('jussi', pdf.db), 2025)
    expect(pdf.counter.queries).toBe(one.counter.queries)
  })
})

describe('The capital income tax estimate', () => {
  test("A former owner's flat in the estimate", async () => {
    // Jussi's 50 % of Kuusikuja ended on 30 June 2025; Hallilantie is his own.
    await ownershipRepository(db).change({
      propertyId: kuusikuja,
      actorId: 'annika',
      currentStart: '2024-05-01',
      from: '2025-07-01',
      reason: 'sale',
      split: [
        { userId: 'annika', share: 10000 },
        { userId: 'jussi', share: 0 },
      ],
      removeAccess: ['jussi'],
    })
    const hallilantie = await seedFlat('jussi', 'Hallilantie 12 B 8')
    const view = await loadYearSummary(deps('jussi'), 2025)
    expect(view.flats.map((card) => card.propertyId).sort()).toEqual(
      [kuusikuja, hallilantie].sort(),
    )
    const estimate = yearEstimate(view.flats, view.holder)
    expect(estimate.income).toBe(
      view.flats.reduce((sum, card) => sum + card.income, 0),
    )
    expect(estimate.net).toBe(estimate.income - estimate.costs)
    expect(estimate.kind).toBe(estimate.net < 0 ? 'loss' : 'own')
  })
})
