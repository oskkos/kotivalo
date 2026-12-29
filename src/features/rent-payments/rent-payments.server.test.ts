import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { grantPlus } from '#/test/plus'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { rentPaymentRepository } from './rent-payment.repository.server'
import { MAX_MONTHS_TO_MARK, monthsToMark } from './status'
import {
  deleteRentPayment,
  getPaidMonths,
  getRentMonth,
  getRentPayments,
  listRentThisMonth,
  markYearPaid,
  recordRentPayment,
  type RentPaymentDeps,
} from './rent-payments.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 22 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 22, 10, 0, 0))
let capture = createCaptureLogger()
let flat = ''
let tenancy = ''

function deps(userId = 'annika'): RentPaymentDeps {
  return {
    userId,
    payments: rentPaymentRepository(db),
    tenancies: tenancyRepository(db),
    properties: propertyRepository(db),
    sharing: sharingRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  termEnd: null,
  dueDay: 5,
}

const november = (amount = 89000, paidOn = '2026-11-22') => ({
  tenancyId: tenancy,
  month: '2026-11',
  amount,
  paidOn,
})

beforeEach(async () => {
  capture = createCaptureLogger()
  await emptyTables(
    'rent_payments',
    'tenancies',
    'recurring_amounts',
    'financing_treatments',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await addTestUser('stranger')
  flat = (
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
      '2025-03-01',
    )
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', ?)",
  )
    .bind(flat, now.getTime())
    .run()
  tenancy =
    (await tenancyRepository(db).create('annika', flat, aino, now)) ?? ''
  await tenancyRepository(db).setRent({
    actorId: 'annika',
    propertyId: flat,
    tenancyId: tenancy,
    amount: 89000,
    from: '2025-03-01',
    latestStart: null,
  })
})

describe('Recording a rent payment', () => {
  test('records a payment and logs it with ids only', async () => {
    const result = await recordRentPayment(deps(), flat, november())
    expect(result.ok).toBe(true)
    const view = await getRentPayments(deps('jussi'), flat)
    expect(view.ok && view.payments.map((p) => [p.month, p.amount])).toEqual([
      ['2026-11', 89000],
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      level: 'info',
      event: 'rent_payment.recorded',
      propertyId: flat,
      tenancyId: tenancy,
    })
    expect(JSON.stringify(capture.lines)).not.toMatch(
      /(?<![\w-])89000(?![\w-])/,
    )
  })

  test('A payment date in the future is refused', async () => {
    expect(
      await recordRentPayment(deps(), flat, november(89000, '2026-11-23')),
    ).toEqual({ ok: false, reason: 'rent_payment_date_in_future' })
  })

  test('A month outside the tenancy is refused', async () => {
    expect(
      await recordRentPayment(deps(), flat, {
        ...november(),
        month: '2025-02',
      }),
    ).toEqual({ ok: false, reason: 'rent_payment_month_outside_tenancy' })
    const view = await getRentPayments(deps(), flat)
    expect(view.ok && view.payments).toEqual([])
  })

  test("A member can't record a payment", async () => {
    expect(await recordRentPayment(deps('jussi'), flat, november())).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
  })

  test('a stranger is refused as not found', async () => {
    expect(await recordRentPayment(deps('stranger'), flat, november())).toEqual(
      { ok: false, reason: 'property_not_found' },
    )
  })

  test("another flat's tenancy is refused", async () => {
    expect(
      await recordRentPayment(deps(), flat, {
        ...november(),
        tenancyId: 'nope',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
  })
})

describe('Deleting a rent payment', () => {
  test('deletes a payment and logs it', async () => {
    const recorded = await recordRentPayment(deps(), flat, november())
    const id = recorded.ok ? recorded.paymentId : ''
    expect(await deleteRentPayment(deps(), flat, id)).toEqual({ ok: true })
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'rent_payment.deleted',
      paymentId: id,
    })
    expect(await deleteRentPayment(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'rent_payment_not_found',
    })
  })

  test("A member can't delete a payment", async () => {
    const recorded = await recordRentPayment(deps(), flat, november())
    const id = recorded.ok ? recorded.paymentId : ''
    expect(await deleteRentPayment(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    const view = await getRentPayments(deps(), flat)
    expect(view.ok && view.payments).toHaveLength(1)
  })
})

describe('The rent payment views', () => {
  test('give everyone with access the tenancies, the rent and the payments', async () => {
    await recordRentPayment(deps(), flat, november(50000, '2026-11-04'))
    const view = await getRentPayments(deps('jussi'), flat)
    expect(view).toMatchObject({
      ok: true,
      role: 'member',
      today: '2026-11-22',
      tenancies: [
        {
          tenants: [tenantNamed('Aino Koski')],
          rent: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
        },
      ],
    })
  })

  test('narrow to a month of a tenancy', async () => {
    await recordRentPayment(deps(), flat, november(50000, '2026-11-04'))
    await recordRentPayment(deps(), flat, {
      ...november(),
      month: '2026-10',
    })
    const month = await getRentMonth(deps(), flat, tenancy, '2026-11')
    expect(month.ok && month.payments.map((p) => p.amount)).toEqual([50000])
    // The whole flat's too, for the table beside the month.
    const list = await getRentPayments(deps(), flat)
    expect(list.ok && list.payments).toHaveLength(2)
    expect(month.ok && month.allPayments).toEqual(list.ok && list.payments)
    expect(
      await getRentMonth(deps('stranger'), flat, tenancy, '2026-11'),
    ).toEqual({ ok: false, reason: 'property_not_found' })
    expect(await getRentMonth(deps(), flat, tenancy, '2025-02')).toEqual({
      ok: false,
      reason: 'rent_payment_month_outside_tenancy',
    })
    expect(await getRentMonth(deps(), flat, 'nope', '2026-11')).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
  })

  test('give the occupants and the tenant fees with the rent', async () => {
    await env.DB.prepare(
      "INSERT INTO tenancy_occupants (id, tenancy_id, persons, valid_from) VALUES ('o1', ?, 2, '2025-03-01')",
    )
      .bind(tenancy)
      .run()
    await env.DB.prepare(
      "INSERT INTO tenant_fees (id, tenancy_id, kind, basis) VALUES ('f1', ?, 'water', 'per_occupant')",
    )
      .bind(tenancy)
      .run()
    await env.DB.prepare(
      "INSERT INTO tenant_fee_amounts (id, tenant_fee_id, amount, valid_from) VALUES ('a1', 'f1', 2200, '2025-03-01')",
    ).run()
    const view = await getRentPayments(deps('jussi'), flat)
    const read = view.ok ? view.tenancies.find((t) => t.id === tenancy) : null
    expect(read?.occupants).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 2 },
    ])
    expect(read?.fees).toEqual([
      expect.objectContaining({
        id: 'f1',
        kind: 'water',
        amounts: [{ validFrom: '2025-03-01', validTo: null, value: 2200 }],
      }),
    ])
    const month = await listRentThisMonth(deps('jussi'))
    expect(month.flats[0]?.tenancies[0]?.fees).toHaveLength(1)
  })

  test('a stranger gets not found', async () => {
    expect(await getRentPayments(deps('stranger'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe("This month's rent across the user's flats", () => {
  test("gives an owner and a member the flat's tenancies, rent and this month's payments", async () => {
    await recordRentPayment(deps(), flat, november(50000))
    await recordRentPayment(deps(), flat, {
      ...november(),
      month: '2026-10',
      paidOn: '2026-10-03',
    })
    for (const user of ['annika', 'jussi']) {
      const view = await listRentThisMonth(deps(user))
      expect(view.today).toBe('2026-11-22')
      expect(view.flats).toEqual([
        {
          propertyId: flat,
          tenancies: [
            expect.objectContaining({
              id: tenancy,
              rent: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
              rentExceptions: [],
              occupants: [],
              fees: [],
            }),
          ],
          payments: [
            {
              tenancyId: tenancy,
              month: '2026-11',
              amount: 50000,
              paidOn: '2026-11-22',
            },
          ],
        },
      ])
    }
  })

  test("leaves a stranger's flats out", async () => {
    expect((await listRentThisMonth(deps('stranger'))).flats).toEqual([])
  })

  test('includes a tenancy that ended earlier this month and leaves out one that ended before', async () => {
    await env.DB.prepare(
      "UPDATE tenancies SET valid_from = '2026-11-15', contract_made = '2026-11-01' WHERE id = ?",
    )
      .bind(tenancy)
      .run()
    const fixedTerm = (tenantName: string, from: string, to: string) =>
      tenancyRepository(db).create(
        'annika',
        flat,
        {
          ...aino,
          tenants: [tenantNamed(tenantName)],
          contractType: 'fixed_term',
          contractMade: from,
          validFrom: from,
          termEnd: to,
        },
        now,
      )
    await fixedTerm('Pekka', '2024-01-01', '2026-10-31')
    const ville = await fixedTerm('Ville', '2026-11-01', '2026-11-14')
    const view = await listRentThisMonth(deps())
    expect(view.flats[0]?.tenancies.map((t) => t.id)).toEqual([ville, tenancy])
  })
})

describe('The rent summary on the flats list', () => {
  test('An archived flat is left out of the summary', async () => {
    await propertyRepository(db).setArchived('annika', flat, now)

    expect((await listRentThisMonth(deps('annika'))).flats).toEqual([])
    expect(
      (await listRentThisMonth(deps('jussi'))).flats.map((f) => f.propertyId),
    ).toEqual([flat])
  })
})

/** What the confirmation sends: the year's months to mark, as the page lists them. */
async function confirmed(userId: string, propertyId: string, year: number) {
  const view = await getRentPayments(deps(userId), propertyId)
  if (!view.ok) {
    throw new Error(view.reason)
  }
  return {
    year,
    months: monthsToMark({
      tenancies: view.tenancies,
      payments: view.payments,
      today: view.today,
      year,
    })
      .slice(0, MAX_MONTHS_TO_MARK)
      .map((row) => ({
        tenancyId: row.tenancy.id,
        month: row.month,
        amount: row.missing ?? 0,
      })),
  }
}

/** A second flat of Annika's (Plus lifts the free tier's limit), with its tenancies. */
async function otherFlat(
  tenants: { validFrom: string; validTo?: string; dueDay?: number }[],
) {
  await grantPlus('annika')
  const id = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Rantatie 15 C 21',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2013-01-01',
    )
  ).id
  const tenancyIds: string[] = []
  for (const tenant of tenants) {
    const created =
      (await tenancyRepository(db).create(
        'annika',
        id,
        {
          ...aino,
          validFrom: tenant.validFrom,
          contractMade: tenant.validFrom,
          dueDay: tenant.dueDay ?? 5,
        },
        now,
      )) ?? ''
    await tenancyRepository(db).setRent({
      actorId: 'annika',
      propertyId: id,
      tenancyId: created,
      amount: 89000,
      from: tenant.validFrom,
      latestStart: null,
    })
    if (tenant.validTo) {
      await env.DB.prepare('UPDATE tenancies SET valid_to = ? WHERE id = ?')
        .bind(tenant.validTo, created)
        .run()
    }
    tenancyIds.push(created)
  }
  return { id, tenancyIds }
}

const paymentsOf = async (propertyId: string, user = 'annika') => {
  const view = await getRentPayments(deps(user), propertyId)
  return view.ok ? view.payments : []
}

describe("Marking a year's rent as paid", () => {
  test('Each month is paid on its due date', async () => {
    const { id } = await otherFlat([{ validFrom: '2014-01-15', dueDay: 31 }])
    const result = await markYearPaid(
      deps(),
      id,
      await confirmed('annika', id, 2014),
    )
    expect(result).toEqual({ ok: true, count: 12 })
    const payments = await paymentsOf(id)
    expect(payments.slice(0, 2).map((p) => [p.month, p.paidOn])).toEqual([
      ['2014-01', '2014-01-31'],
      ['2014-02', '2014-02-28'],
    ])
  })

  test('A partly paid month gets the rest', async () => {
    await recordRentPayment(deps(), flat, {
      tenancyId: tenancy,
      month: '2025-10',
      amount: 50000,
      paidOn: '2025-10-05',
    })
    const result = await markYearPaid(
      deps(),
      flat,
      await confirmed('annika', flat, 2025),
    )
    expect(result).toEqual({ ok: true, count: 10 })
    const payments = await paymentsOf(flat)
    expect(
      payments
        .filter((p) => p.month >= '2025-10' && p.month <= '2025-11')
        .map((p) => [p.month, p.amount]),
    ).toEqual([
      ['2025-10', 50000],
      ['2025-10', 39000],
      ['2025-11', 89000],
    ])
  })

  test('Saving the same months twice', async () => {
    const sent = await confirmed('annika', flat, 2025)
    expect(await markYearPaid(deps(), flat, sent)).toEqual({
      ok: true,
      count: 10,
    })
    expect(await markYearPaid(deps(), flat, sent)).toEqual({
      ok: false,
      reason: 'rent_payments_changed',
    })
    expect(await paymentsOf(flat)).toHaveLength(10)
  })

  test('A month sent twice is refused', async () => {
    const sent = await confirmed('annika', flat, 2025)
    expect(
      await markYearPaid(deps(), flat, {
        ...sent,
        months: [...sent.months, ...sent.months.slice(0, 1)],
      }),
    ).toEqual({ ok: false, reason: 'rent_payments_changed' })
    expect(await paymentsOf(flat)).toEqual([])
  })

  test('The rent changed in between', async () => {
    const sent = await confirmed('annika', flat, 2025)
    await env.DB.prepare(
      'UPDATE tenancy_rents SET amount = 70000 WHERE tenancy_id = ?',
    )
      .bind(tenancy)
      .run()
    expect(await markYearPaid(deps(), flat, sent)).toEqual({
      ok: false,
      reason: 'rent_payments_changed',
    })
    expect(await paymentsOf(flat)).toEqual([])
  })

  test("Another flat's tenancy", async () => {
    const other = await otherFlat([{ validFrom: '2014-01-01' }])
    const foreign = await confirmed('annika', other.id, 2014)
    expect(await markYearPaid(deps(), flat, foreign)).toEqual({
      ok: false,
      reason: 'rent_payments_changed',
    })
    expect(await paymentsOf(other.id)).toEqual([])
    expect(await paymentsOf(flat)).toEqual([])
  })

  test("A member can't mark a year as paid", async () => {
    const sent = await confirmed('annika', flat, 2025)
    expect(await markYearPaid(deps('jussi'), flat, sent)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await markYearPaid(deps('stranger'), flat, sent)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    expect(await paymentsOf(flat)).toEqual([])
  })

  test('Marking a year is logged once', async () => {
    const sent = await confirmed('annika', flat, 2025)
    await markYearPaid(deps(), flat, sent)

    const events = capture.lines.filter((line) =>
      line.event.startsWith('rent_payment.'),
    )
    expect(events).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'rent_payment.year_recorded',
        propertyId: flat,
        payments: 10,
      }),
    ])
    expect(JSON.stringify(capture.lines)).not.toMatch(
      /(?<![\w-])89000(?![\w-])/,
    )
  })

  test("a save of the most months stays within D1's 50 queries an invocation", async () => {
    // The tenant changes in the middle of every month: two rows a month.
    const month = (n: number) => String(n).padStart(2, '0')
    const tenants = Array.from({ length: 13 }, (_, k) => ({
      validFrom: k === 0 ? '2014-01-01' : `2014-${month(k)}-16`,
      validTo:
        k === 12
          ? undefined
          : k === 0
            ? '2014-01-15'
            : `2014-${month(k + 1)}-15`,
    }))
    const { id } = await otherFlat(tenants)
    const sent = await confirmed('annika', id, 2014)
    expect(sent.months).toHaveLength(MAX_MONTHS_TO_MARK)

    let queries = 0
    const counting = new Proxy(env.DB, {
      get(target, property) {
        const value: unknown = Reflect.get(target, property, target)
        if (typeof value !== 'function') {
          return value
        }
        return (...args: unknown[]) => {
          if (property === 'prepare') {
            queries += 1
          }
          return (value as (...a: unknown[]) => unknown).apply(target, args)
        }
      },
    })
    const countedDb = createDb(counting)
    const counted: RentPaymentDeps = {
      ...deps(),
      payments: rentPaymentRepository(countedDb),
      tenancies: tenancyRepository(countedDb),
      properties: propertyRepository(countedDb),
      sharing: sharingRepository(countedDb),
      changes: changeRepository(countedDb),
    }

    expect(await markYearPaid(counted, id, sent)).toEqual({
      ok: true,
      count: MAX_MONTHS_TO_MARK,
    })
    expect(queries).toBeLessThanOrEqual(49)
    expect(await paymentsOf(id)).toHaveLength(MAX_MONTHS_TO_MARK)
  })

  test('a save of the most months, each of its own tenancy', async () => {
    // Two short tenancies a month: the guards on 24 tenancies have to fit
    // D1's 100 bound parameters a statement.
    const { id } = await otherFlat(
      Array.from({ length: MAX_MONTHS_TO_MARK }, (_, k) => {
        const month = `2014-${String(Math.floor(k / 2) + 1).padStart(2, '0')}`
        return k % 2 === 0
          ? { validFrom: `${month}-01`, validTo: `${month}-14` }
          : { validFrom: `${month}-15`, validTo: `${month}-28` }
      }),
    )
    const sent = await confirmed('annika', id, 2014)
    expect(new Set(sent.months.map((month) => month.tenancyId)).size).toBe(
      MAX_MONTHS_TO_MARK,
    )
    expect(await markYearPaid(deps(), id, sent)).toEqual({
      ok: true,
      count: MAX_MONTHS_TO_MARK,
    })
    expect(await paymentsOf(id)).toHaveLength(MAX_MONTHS_TO_MARK)
  })
})

describe("Recording a flat's changes", () => {
  test("Marking a year's rent as paid is one change", async () => {
    await grantPlus('annika')
    const result = await markYearPaid(
      deps(),
      flat,
      await confirmed('annika', flat, 2025),
    )
    expect(result).toEqual({ ok: true, count: 10 })

    const changes = await recordedChanges(flat)
    expect(changes).toHaveLength(1)
    // The subject is the oldest marked month's payment.
    const [oldest] = await paymentsOf(flat)
    expect(changes).toEqual([
      ['rent_payment.year_recorded', oldest.id, 'annika'],
    ])
    expect(oldest.month).toBe('2025-03')
  })

  test('a payment recorded and deleted is recorded with the payment as subject', async () => {
    await grantPlus('annika')
    const result = await recordRentPayment(deps(), flat, november())
    if (!result.ok) {
      throw new Error(result.reason)
    }
    await deleteRentPayment(deps(), flat, result.paymentId)

    expect(await recordedChanges(flat)).toEqual([
      ['rent_payment.recorded', result.paymentId, 'annika'],
      ['rent_payment.deleted', result.paymentId, 'annika'],
    ])
  })
})

describe('the paid months of a tenancy', () => {
  test('sums each month that has a payment, for everyone with access', async () => {
    await recordRentPayment(deps(), flat, {
      ...november(50000),
    })
    await recordRentPayment(deps(), flat, {
      ...november(39000, '2026-11-21'),
    })
    await recordRentPayment(deps(), flat, {
      ...november(89000),
      month: '2026-10',
    })
    const expected = { ok: true, paid: { '2026-10': 89000, '2026-11': 89000 } }
    expect(await getPaidMonths(deps(), flat, tenancy)).toEqual(expected)
    expect(await getPaidMonths(deps('jussi'), flat, tenancy)).toEqual(expected)
  })

  test('is refused without access and empty for another flat', async () => {
    await recordRentPayment(deps(), flat, { ...november() })
    expect(await getPaidMonths(deps('stranger'), flat, tenancy)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    await grantPlus('annika')
    const other = (
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress: 'Koivupolku 7 A 4',
          postcode: '33100',
          city: 'Tampere',
          roomCount: 1,
          floorArea: 320,
        },
        now,
        '2025-03-01',
      )
    ).id
    expect(await getPaidMonths(deps(), other, tenancy)).toEqual({
      ok: true,
      paid: {},
    })
  })
})
