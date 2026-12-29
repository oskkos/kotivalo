import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import {
  loadFlatYear,
  type YearSummaryDeps,
} from '#/features/year-summary/year-summary.server'
import { createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  getLedgerView,
  type LedgerDeps,
  type LedgerView,
} from './ledger.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 24 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 24, 10, 0, 0))

const deps = (userId = 'annika'): YearSummaryDeps & LedgerDeps => ({
  sharing: sharingRepository(db),
  userId,
  properties: propertyRepository(db),
  ownership: ownershipRepository(db),
  tenancies: tenancyRepository(db),
  payments: rentPaymentRepository(db),
  depositReturns: depositReturnRepository(db),
  transactions: transactionRepository(db),
  amounts: recurringAmountRepository(db),
  usageCharges: usageChargeRepository(db),
  now: () => now,
})

const details = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
}

const addAccess = (propertyId: string, userId: string) =>
  env.DB.prepare(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(propertyId, userId, 'member', now.getTime())
    .run()

const entry = (
  category: 'insurance' | 'annual_repair',
  amount: number,
  date: string,
) => ({
  type: 'expense' as const,
  category,
  amount,
  date,
  note: null,
  improvementDeduction: null,
})

let flat = ''
let tenancy = ''

/** Annika and Jussi own from 2024-06-01; Aino rents from 2025-03-01. */
beforeEach(async () => {
  await emptyTables(
    'usage_charge_amounts',
    'usage_charges',
    'deposit_returns',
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
  for (const id of ['annika', 'jussi', 'stranger']) {
    await addTestUser(id)
  }
  flat = (
    await propertyRepository(db).create('annika', details, now, '2024-06-01')
  ).id
  await addAccess(flat, 'jussi')
  await ownershipRepository(db).change({
    propertyId: flat,
    actorId: 'annika',
    currentStart: '2024-06-01',
    from: '2024-06-01',
    reason: 'sale',
    split: [
      { userId: 'annika', share: 5000 },
      { userId: 'jussi', share: 5000 },
    ],
    removeAccess: [],
  })
  await recurringAmountRepository(db).setAmount({
    propertyId: flat,
    actorId: 'annika',
    kind: 'maintenance_charge',
    amount: 21400,
    from: '2025-01-01',
    latestStart: null,
  })
  tenancy =
    (await tenancyRepository(db).create(
      'annika',
      flat,
      {
        tenants: [tenantNamed('Aino Koski')],

        contractType: 'fixed_term',
        contractMade: '2025-03-01',
        validFrom: '2025-03-01',
        termEnd: '2027-02-28',
        dueDay: 5,
      },
      now,
    )) ?? ''
  await rentPaymentRepository(db).record(
    'annika',
    flat,
    {
      tenancyId: tenancy,
      month: '2025-03',
      amount: 89000,
      paidOn: '2025-03-03',
    },
    now,
  )
  await transactionRepository(db).create(
    'annika',
    flat,
    entry('insurance', 24000, '2025-05-10'),
    null,
    now,
  )
})

const ok = (view: LedgerView) => {
  if (!view.ok) {
    throw new Error('expected a ledger')
  }
  return view
}

describe('The income and costs page', () => {
  test("The year's totals on the income and costs page", async () => {
    const view = ok(await getLedgerView(deps(), flat, 2025))
    const whole = await loadFlatYear(deps(), flat, 2025, 'whole')
    if (!whole.ok || !whole.flat) {
      throw new Error('expected a flat')
    }
    const { rows } = whole.flat
    expect(view.income).toBe(rows['2.1'].cents)
    expect(view.costs).toBe(
      rows['2.2'].cents +
        rows['2.3'].cents +
        rows['2.4'].cents +
        rows['2.5'].cents,
    )
    // Twelve charges of 214,00 € and the insurance; the rent of March.
    expect(view).toMatchObject({
      income: 89000,
      costs: 12 * 21400 + 24000,
      net: 89000 - 12 * 21400 - 24000,
    })
  })

  test('Choosing a year on the income and costs page', async () => {
    const current = ok(await getLedgerView(deps(), flat))
    expect(current.years).toEqual([2024, 2025, 2026])
    expect(current.year).toBe(2026)
    expect(current.ledger.months[0]?.month).toBe('2026-11')
    const earlier = ok(await getLedgerView(deps(), flat, 2025))
    expect(earlier.ledger.months[0]?.month).toBe('2025-12')
    expect(earlier.ledger.months.at(-1)?.month).toBe('2025-01')
  })

  test('A member sees the income and costs', async () => {
    const owner = ok(await getLedgerView(deps(), flat, 2025))
    const member = ok(await getLedgerView(deps('jussi'), flat, 2025))
    expect(member).toEqual(owner)
  })

  test('only an owner may set one-off months from the income and costs page', async () => {
    await addTestUser('pekka')
    await addAccess(flat, 'pekka')
    expect(ok(await getLedgerView(deps(), flat, 2025)).canSetOneOff).toBe(true)
    expect(
      ok(await getLedgerView(deps('pekka'), flat, 2025)).canSetOneOff,
    ).toBe(false)
  })

  test('A year without income or costs', async () => {
    const view = ok(await getLedgerView(deps(), flat, 2024))
    expect(view.ledger.months).toEqual([])
    expect(view.ledger.tenths).toEqual([])
    expect(view).toMatchObject({ income: 0, costs: 0, net: 0 })
  })

  test("Another user can't open the income and costs page", async () => {
    expect(await getLedgerView(deps('stranger'), flat, 2025)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test("A former owner can't open the income and costs page", async () => {
    await ownershipRepository(db).change({
      propertyId: flat,
      actorId: 'annika',
      currentStart: '2024-06-01',
      from: '2025-07-01',
      reason: 'sale',
      split: [
        { userId: 'annika', share: 10000 },
        { userId: 'jussi', share: 0 },
      ],
      removeAccess: ['jussi'],
    })
    expect(await getLedgerView(deps('jussi'), flat, 2025)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('What the income and costs page leaves out of the costs', () => {
  test('Deposit damage over the annual repairs on the income and costs page', async () => {
    await transactionRepository(db).create(
      'annika',
      flat,
      entry('annual_repair', 30000, '2025-04-02'),
      null,
      now,
    )
    await depositReturnRepository(db).record(
      'annika',
      flat,
      tenancy,
      { returnedOn: '2025-10-15', rentKept: 0, damageKept: 40000, note: null },
      [],
      now,
    )
    const view = ok(await getLedgerView(deps(), flat, 2025))
    const october = view.ledger.months.find((m) => m.month === '2025-10')
    expect(october?.rows.map((r) => [r.part, r.cents])).toContainEqual([
      'deposit_damage',
      -40000,
    ])
    expect(view.damageNotCounted).toBe(10000)
  })

  test('A financing charge without a treatment on the income and costs page', async () => {
    await recurringAmountRepository(db).addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: crypto.randomUUID(),
      name: 'Putkiremontti',
      amount: 6050,
      from: '2025-01-01',
    })
    const view = ok(await getLedgerView(deps(), flat, 2025))
    expect(view.treatmentNotSet).toHaveLength(12)
    expect(
      view.ledger.months.flatMap((m) => m.rows).map((r) => r.part),
    ).not.toContain('financing_charge')
  })
})
