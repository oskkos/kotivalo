import type { FinancingTreatment } from '#/server/db/schema'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { createDb } from '#/server/platform/db.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { recurringAmountRepository } from './recurring-amount.repository.server'
import {
  addFinancingCharge,
  getChargesByMonth,
  getRecurringAmounts,
  removeChargeException,
  renameFinancingCharge,
  setChargeException,
  setFinancingTreatment,
  setRecurringAmount,
  undoFinancingTreatment,
  undoRecurringAmount,
  type RecurringAmountDeps,
} from './recurring-amounts.server'

const db = createDb(env.DB)
// 21 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 21, 10, 0, 0))
let logLines: LogLine[] = []
let flat = ''

function deps(userId: string): RecurringAmountDeps {
  const capture = createCaptureLogger()
  logLines = capture.lines
  return {
    userId,
    amounts: recurringAmountRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const set = (
  kind: 'maintenance_charge',
  amount: number,
  from: string,
  userId = 'annika',
) => setRecurringAmount(deps(userId), flat, { kind, amount, from })

const view = async (userId = 'annika') => {
  const result = await getRecurringAmounts(deps(userId), flat)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result
}

beforeEach(async () => {
  await emptyTables(
    'tenancies',
    'recurring_amount_exceptions',
    'recurring_amounts',
    'financing_charges',
    'financing_treatments',
    'ownership_periods',
    'property_invitations',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await addTestUser('liisa')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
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
})

describe('Getting the charges', () => {
  test('a member sees the amounts, someone without access does not', async () => {
    await set('maintenance_charge', 89000, '2025-03-01')
    const seen = await view('jussi')
    expect(seen.role).toBe('member')
    expect(seen.amounts.maintenance_charge).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
    expect(await getRecurringAmounts(deps('liisa'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test('the view carries today, the ownership start and the capitalised sum', async () => {
    await addFinancingCharge(deps('annika'), flat, {
      name: 'Putkiremontti',
      amount: 8000,
      from: '2025-03-01',
    })
    await setFinancingTreatment(deps('annika'), flat, {
      treatment: 'capitalised',
      from: '2025-03-01',
    })
    const seen = await view()
    expect(seen.today).toBe('2026-11-21')
    expect(seen.ownershipStart).toBe('2025-03-01')
    expect(seen.capitalised).toBe(21 * 8000)
  })
})

describe('The charges page read', () => {
  const addTenancy = (id: string, from: string, to: string | null) =>
    env.DB.prepare(
      "INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, valid_to, due_day, created_by, created_at, updated_at) VALUES (?, ?, 'Aino Koski', 'open_ended', ?, ?, ?, 5, 'annika', ?, ?)",
    )
      .bind(id, flat, from, from, to, now.getTime(), now.getTime())
      .run()
  const byMonth = (userId: string) =>
    getChargesByMonth(
      { ...deps(userId), tenancies: tenancyRepository(db) },
      flat,
    )

  test('an owner and a member get the dates of every tenancy, ended ones too', async () => {
    await set('maintenance_charge', 89000, '2025-03-01')
    await addTenancy('t1', '2025-03-01', '2026-06-15')
    await addTenancy('t2', '2026-09-01', null)
    for (const userId of ['annika', 'jussi']) {
      const result = await byMonth(userId)
      if (!result.ok) {
        throw new Error(result.reason)
      }
      expect(result.tenancies).toEqual([
        { validFrom: '2026-09-01', validTo: null },
        { validFrom: '2025-03-01', validTo: '2026-06-15' },
      ])
      expect(result.amounts.maintenance_charge).toHaveLength(1)
    }
  })

  test('a user without access gets not found', async () => {
    await addTenancy('t1', '2025-03-01', null)
    expect(await byMonth('liisa')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('Setting a charge', () => {
  test('Setting the first maintenance charge of a flat', async () => {
    expect(await set('maintenance_charge', 89000, '2025-03-01')).toEqual({
      ok: true,
    })
    expect((await view()).amounts.maintenance_charge).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
  })

  test("An amount on the latest period's start corrects it", async () => {
    await set('maintenance_charge', 89000, '2025-03-01')
    await set('maintenance_charge', 92000, '2027-03-01')
    expect(await set('maintenance_charge', 95000, '2027-03-01')).toEqual({
      ok: true,
    })
    expect((await view()).amounts.maintenance_charge).toEqual([
      { validFrom: '2025-03-01', validTo: '2027-02-28', value: 89000 },
      { validFrom: '2027-03-01', validTo: null, value: 95000 },
    ])
  })

  test("A date before the flat's ownership is refused", async () => {
    expect(await set('maintenance_charge', 89000, '2025-01-01')).toEqual({
      ok: false,
      reason: 'amount_date_before_ownership',
    })
    expect((await view()).amounts.maintenance_charge).toEqual([])
  })

  test('A date before the latest change is refused', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    expect(await set('maintenance_charge', 20500, '2025-06-01')).toEqual({
      ok: false,
      reason: 'amount_date_too_early',
    })
    expect((await view()).amounts.maintenance_charge).toHaveLength(1)
  })

  test("A date that isn't the first of a month is refused", async () => {
    expect(await set('maintenance_charge', 89000, '2027-03-15')).toEqual({
      ok: false,
      reason: 'amount_date_not_month_start',
    })
  })

  test("A member can't set an amount", async () => {
    expect(
      await set('maintenance_charge', 89000, '2025-03-01', 'jussi'),
    ).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).amounts.maintenance_charge).toEqual([])
  })

  test('someone without access gets "not found"', async () => {
    expect(
      await set('maintenance_charge', 89000, '2025-03-01', 'liisa'),
    ).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test('setting an amount is logged with ids, not values', async () => {
    await set('maintenance_charge', 89000, '2025-03-01')
    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'recurring_amount.set',
        propertyId: flat,
        kind: 'maintenance_charge',
        from: '2025-03-01',
        corrected: false,
      }),
    ])
    expect(JSON.stringify(logLines)).not.toMatch(/(?<![\w-])89000(?![\w-])/)
  })
})

describe('Undoing the latest charge change', () => {
  test('Undoing a charge increase', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    await set('maintenance_charge', 22600, '2027-01-01')
    expect(
      await undoRecurringAmount(deps('annika'), flat, 'maintenance_charge'),
    ).toEqual({ ok: true })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'recurring_amount.undone',
        kind: 'maintenance_charge',
        from: '2027-01-01',
      }),
    ])
    expect((await view()).amounts.maintenance_charge).toEqual([
      { validFrom: '2026-01-01', validTo: null, value: 21400 },
    ])
  })

  test('Undoing the only maintenance charge', async () => {
    await set('maintenance_charge', 89000, '2025-06-01')
    expect(
      await undoRecurringAmount(deps('annika'), flat, 'maintenance_charge'),
    ).toEqual({
      ok: true,
    })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'recurring_amount.undone',
        kind: 'maintenance_charge',
        from: '2025-06-01',
      }),
    ])
    expect((await view()).amounts.maintenance_charge).toEqual([])
    expect(await set('maintenance_charge', 89000, '2025-03-01')).toEqual({
      ok: true,
    })
    expect((await view()).amounts.maintenance_charge).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
  })

  test('Nothing to undo is refused', async () => {
    expect(
      await undoRecurringAmount(deps('annika'), flat, 'maintenance_charge'),
    ).toEqual({
      ok: false,
      reason: 'amount_nothing_to_undo',
    })
  })

  test("a member can't undo", async () => {
    await set('maintenance_charge', 89000, '2025-03-01')
    await set('maintenance_charge', 92000, '2027-03-01')
    expect(
      await undoRecurringAmount(deps('jussi'), flat, 'maintenance_charge'),
    ).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
  })

  test('Undoing the only maintenance charge removes its one-off months', async () => {
    await set('maintenance_charge', 21400, '2025-06-01')
    await setChargeException(deps('annika'), flat, {
      charge: 'maintenance',
      month: '2025-12',
      amount: 0,
      note: null,
    })
    expect(
      await undoRecurringAmount(deps('annika'), flat, 'maintenance_charge'),
    ).toEqual({ ok: true })
    const seen = await view()
    expect(seen.amounts.maintenance_charge).toEqual([])
    expect(seen.exceptions).toEqual({})
  })

  test('Undoing a later period keeps the one-off months', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    await set('maintenance_charge', 22600, '2027-01-01')
    await setChargeException(deps('annika'), flat, {
      charge: 'maintenance',
      month: '2027-02',
      amount: 0,
      note: null,
    })
    await undoRecurringAmount(deps('annika'), flat, 'maintenance_charge')
    const seen = await view()
    expect(seen.exceptions.maintenance).toHaveLength(1)
    expect(seen.amounts.maintenance_charge).toEqual([
      { validFrom: '2026-01-01', validTo: null, value: 21400 },
    ])
  })

  test("undoing a financing charge's only amount removes its one-off months", async () => {
    const id = await chargeId('Julkisivu', 4200, '2026-01-01')
    await setChargeException(deps('annika'), flat, {
      charge: id,
      month: '2026-05',
      amount: 0,
      note: null,
    })
    await undoRecurringAmount(deps('annika'), flat, 'financing_charge', id)
    expect((await view()).exceptions).toEqual({})
  })
})

describe('The financing charge treatment', () => {
  test('A new treatment keeps the history', async () => {
    await setFinancingTreatment(deps('annika'), flat, {
      treatment: 'capitalised',
      from: '2025-03-01',
    })
    expect(
      await setFinancingTreatment(deps('annika'), flat, {
        treatment: 'income_recognised',
        from: '2027-01-01',
      }),
    ).toEqual({ ok: true })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'financing_treatment.set',
        from: '2027-01-01',
        corrected: false,
      }),
    ])
    expect((await view()).treatments).toEqual([
      { validFrom: '2025-03-01', validTo: '2026-12-31', value: 'capitalised' },
      { validFrom: '2027-01-01', validTo: null, value: 'income_recognised' },
    ])
  })

  test('The same treatment from before the first period', async () => {
    const treat = (treatment: FinancingTreatment, from: string) =>
      setFinancingTreatment(deps('annika'), flat, { treatment, from })
    await treat('capitalised', '2026-07-01')
    await treat('income_recognised', '2027-01-01')
    logLines.length = 0
    expect(await treat('capitalised', '2026-01-01')).toEqual({ ok: true })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'financing_treatment.set',
        from: '2026-01-01',
        corrected: false,
      }),
    ])
    expect((await view()).treatments).toEqual([
      { validFrom: '2026-01-01', validTo: '2026-12-31', value: 'capitalised' },
      { validFrom: '2027-01-01', validTo: null, value: 'income_recognised' },
    ])
  })

  test('The other treatment from before the first period', async () => {
    await setFinancingTreatment(deps('annika'), flat, {
      treatment: 'capitalised',
      from: '2026-07-01',
    })
    expect(
      await setFinancingTreatment(deps('annika'), flat, {
        treatment: 'income_recognised',
        from: '2026-01-01',
      }),
    ).toEqual({ ok: true })
    expect((await view()).treatments).toEqual([
      {
        validFrom: '2026-01-01',
        validTo: '2026-06-30',
        value: 'income_recognised',
      },
      { validFrom: '2026-07-01', validTo: null, value: 'capitalised' },
    ])
  })

  test('A date between two treatment periods is refused', async () => {
    const treat = (treatment: FinancingTreatment, from: string) =>
      setFinancingTreatment(deps('annika'), flat, { treatment, from })
    await treat('capitalised', '2026-01-01')
    await treat('income_recognised', '2027-01-01')
    expect(await treat('capitalised', '2026-06-01')).toEqual({
      ok: false,
      reason: 'treatment_date_between_changes',
    })
    expect((await view()).treatments).toHaveLength(2)
  })

  test('a date before the ownership is refused also before the first period', async () => {
    await setFinancingTreatment(deps('annika'), flat, {
      treatment: 'capitalised',
      from: '2026-01-01',
    })
    expect(
      await setFinancingTreatment(deps('annika'), flat, {
        treatment: 'income_recognised',
        from: '2025-02-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_before_ownership' })
    expect((await view()).treatments).toHaveLength(1)
  })

  test("A member can't set the treatment", async () => {
    expect(
      await setFinancingTreatment(deps('jussi'), flat, {
        treatment: 'capitalised',
        from: '2025-03-01',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
  })

  test('the treatment follows the same date rules', async () => {
    expect(
      await setFinancingTreatment(deps('annika'), flat, {
        treatment: 'capitalised',
        from: '2024-12-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_before_ownership' })
  })
})

describe('Undoing the latest treatment change', () => {
  const treat = (
    treatment: 'capitalised' | 'income_recognised',
    from: string,
  ) => setFinancingTreatment(deps('annika'), flat, { treatment, from })

  test('Undoing a treatment change', async () => {
    await treat('capitalised', '2025-03-01')
    await treat('income_recognised', '2027-01-01')
    expect(await undoFinancingTreatment(deps('annika'), flat)).toEqual({
      ok: true,
    })
    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'financing_treatment.undone',
        propertyId: flat,
        from: '2027-01-01',
      }),
    ])
    expect((await view()).treatments).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 'capitalised' },
    ])
  })

  test('Undoing the only treatment', async () => {
    await addFinancingCharge(deps('annika'), flat, {
      name: 'Putkiremontti',
      amount: 8000,
      from: '2025-03-01',
    })
    await treat('capitalised', '2025-03-01')
    expect((await view()).capitalised).toBe(21 * 8000)
    expect(await undoFinancingTreatment(deps('annika'), flat)).toEqual({
      ok: true,
    })
    const seen = await view()
    expect(seen.treatments).toEqual([])
    expect(seen.capitalised).toBe(0)
  })

  test('No treatment to undo is refused', async () => {
    expect(await undoFinancingTreatment(deps('annika'), flat)).toEqual({
      ok: false,
      reason: 'treatment_nothing_to_undo',
    })
    expect(logLines).toEqual([])
  })

  test("A member can't undo the treatment", async () => {
    await treat('capitalised', '2025-03-01')
    expect(await undoFinancingTreatment(deps('jussi'), flat)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).treatments).toHaveLength(1)
  })

  test('someone without access gets "not found"', async () => {
    await treat('capitalised', '2025-03-01')
    expect(await undoFinancingTreatment(deps('liisa'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

const addCharge = async (
  name: string,
  amount: number,
  from: string,
  userId = 'annika',
  propertyId = flat,
) => addFinancingCharge(deps(userId), propertyId, { name, amount, from })

/** Adds a charge as Annika and returns its id. */
const chargeId = async (name: string, amount: number, from: string) => {
  const added = await addCharge(name, amount, from)
  if (!added.ok) {
    throw new Error(added.reason)
  }
  return added.chargeId
}

const setCharge = (
  id: string,
  amount: number,
  from: string,
  userId = 'annika',
) =>
  setRecurringAmount(deps(userId), flat, {
    kind: 'financing_charge',
    chargeId: id,
    amount,
    from,
  })

const charges = async () => (await view()).financingCharges

/** A second flat of Annika's. */
const otherFlat = async () =>
  (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivutie 1 A 2',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 1,
        floorArea: 300,
      },
      now,
      '2025-03-01',
    )
  ).id

describe('Adding a financing charge', () => {
  test('Adding a second financing charge', async () => {
    await chargeId('Putkiremontti', 8600, '2025-03-01')
    expect(await addCharge('Julkisivu', 4200, '2026-01-01')).toEqual({
      ok: true,
      chargeId: expect.any(String) as string,
    })
    expect(logLines.at(-1)).toMatchObject({
      level: 'info',
      event: 'financing_charge.added',
      propertyId: flat,
      from: '2026-01-01',
    })
    expect(JSON.stringify(logLines)).not.toContain('Julkisivu')
    expect(
      (await charges()).map(({ name, periods }) => ({ name, periods })),
    ).toEqual([
      {
        name: 'Putkiremontti',
        periods: [{ validFrom: '2025-03-01', validTo: null, value: 8600 }],
      },
      {
        name: 'Julkisivu',
        periods: [{ validFrom: '2026-01-01', validTo: null, value: 4200 }],
      },
    ])
  })

  test('A name already in use is refused', async () => {
    await chargeId('Putkiremontti', 8600, '2025-03-01')
    expect(await addCharge('putkiremontti', 4200, '2026-01-01')).toEqual({
      ok: false,
      reason: 'financing_charge_name_taken',
    })
    expect(await charges()).toHaveLength(1)
  })

  test("A new charge's date before the flat's ownership is refused", async () => {
    expect(await addCharge('Julkisivu', 4200, '2025-01-01')).toEqual({
      ok: false,
      reason: 'amount_date_before_ownership',
    })
    expect(await charges()).toEqual([])
  })

  test("A member can't add a financing charge", async () => {
    expect(await addCharge('Julkisivu', 4200, '2026-01-01', 'jussi')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await charges()).toEqual([])
  })
})

describe('Renaming a financing charge', () => {
  test('Naming the unnamed charge', async () => {
    // The charge the migration made from the previous financing charge.
    await env.DB.prepare(
      'INSERT INTO financing_charges (id, property_id, name) VALUES (?, ?, NULL)',
    )
      .bind('unnamed', flat)
      .run()
    await env.DB.prepare(
      "INSERT INTO recurring_amounts (id, property_id, kind, financing_charge_id, amount, valid_from) VALUES ('p1', ?, 'financing_charge', 'unnamed', 8600, '2025-03-01')",
    )
      .bind(flat)
      .run()
    const unnamed = (await charges()).at(0)
    if (unnamed === undefined) {
      throw new Error('No charge')
    }
    expect(unnamed.name).toBeNull()
    expect(
      await renameFinancingCharge(deps('annika'), flat, {
        chargeId: unnamed.id,
        name: 'Putkiremontti',
      }),
    ).toEqual({ ok: true })
    expect(logLines.at(-1)).toMatchObject({
      event: 'financing_charge.renamed',
      chargeId: unnamed.id,
    })
    expect(await charges()).toEqual([{ ...unnamed, name: 'Putkiremontti' }])
  })

  test('Changing the case of a name', async () => {
    const id = await chargeId('julkisivu', 4200, '2026-01-01')
    expect(
      await renameFinancingCharge(deps('annika'), flat, {
        chargeId: id,
        name: 'Julkisivu',
      }),
    ).toEqual({ ok: true })
    expect((await charges())[0]?.name).toBe('Julkisivu')
  })

  test("another charge's name is taken", async () => {
    await chargeId('Putkiremontti', 8600, '2025-03-01')
    const id = await chargeId('Julkisivu', 4200, '2026-01-01')
    expect(
      await renameFinancingCharge(deps('annika'), flat, {
        chargeId: id,
        name: 'PUTKIREMONTTI',
      }),
    ).toEqual({ ok: false, reason: 'financing_charge_name_taken' })
  })

  test("Another flat's charge is not found", async () => {
    const other = await otherFlat()
    const added = await addCharge('Muu', 1000, '2025-03-01', 'annika', other)
    expect(
      await renameFinancingCharge(deps('annika'), flat, {
        chargeId: added.ok ? added.chargeId : '',
        name: 'Julkisivu',
      }),
    ).toEqual({ ok: false, reason: 'financing_charge_not_found' })
  })

  test("A member can't rename a financing charge", async () => {
    const id = await chargeId('Julkisivu', 4200, '2026-01-01')
    expect(
      await renameFinancingCharge(deps('jussi'), flat, {
        chargeId: id,
        name: 'Hissi',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
  })
})

describe('Financing charges', () => {
  describe('Setting a charge', () => {
    test('Changing one financing charge leaves the others', async () => {
      const putki = await chargeId('Putkiremontti', 8600, '2025-03-01')
      const julkisivu = await chargeId('Julkisivu', 4200, '2026-01-01')
      expect(await setCharge(julkisivu, 4500, '2027-01-01')).toEqual({
        ok: true,
      })
      expect(logLines.at(-1)).toMatchObject({
        event: 'recurring_amount.set',
        kind: 'financing_charge',
        chargeId: julkisivu,
      })
      const after = await charges()
      expect(after.find((charge) => charge.id === putki)?.periods).toEqual([
        { validFrom: '2025-03-01', validTo: null, value: 8600 },
      ])
      expect(after.find((charge) => charge.id === julkisivu)?.periods).toEqual([
        { validFrom: '2026-01-01', validTo: '2026-12-31', value: 4200 },
        { validFrom: '2027-01-01', validTo: null, value: 4500 },
      ])
    })

    test("Another flat's financing charge is not found", async () => {
      const other = await otherFlat()
      const added = await addCharge('Muu', 1000, '2025-03-01', 'annika', other)
      expect(
        await setCharge(added.ok ? added.chargeId : '', 2000, '2026-01-01'),
      ).toEqual({ ok: false, reason: 'financing_charge_not_found' })
    })
  })

  describe('Undoing the latest charge change', () => {
    test("Undoing a financing charge's only amount removes it", async () => {
      const putki = await chargeId('Putkiremontti', 8600, '2025-03-01')
      const julkisivu = await chargeId('Julkisivu', 4200, '2026-01-01')
      expect(
        await undoRecurringAmount(
          deps('annika'),
          flat,
          'financing_charge',
          julkisivu,
        ),
      ).toEqual({ ok: true })
      expect(logLines.map((line) => line.event)).toEqual([
        'recurring_amount.undone',
        'financing_charge.removed',
      ])
      expect((await charges()).map((charge) => charge.id)).toEqual([putki])
    })
  })
})

describe('Ending a financing charge', () => {
  test('Undoing an ending', async () => {
    const hissi = await chargeId('Hissiremontti', 2400, '2025-03-01')
    await setCharge(hissi, 0, '2026-01-01')
    expect(
      await undoRecurringAmount(
        deps('annika'),
        flat,
        'financing_charge',
        hissi,
      ),
    ).toEqual({ ok: true })
    expect((await charges())[0]?.periods).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 2400 },
    ])
  })
})

describe('A one-off charge for a month', () => {
  const setOneOff = (
    charge: string,
    month: string,
    amount: number,
    note: string | null = null,
    userId = 'annika',
    propertyId = flat,
  ) =>
    setChargeException(deps(userId), propertyId, {
      charge,
      month,
      amount,
      note,
    })
  const exceptions = async () => (await view()).exceptions

  test('A charge-free month', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    expect(
      await setOneOff('maintenance', '2026-03', 0, 'Vastikevapaa kuukausi'),
    ).toEqual({ ok: true })
    expect(logLines).toContainEqual(
      expect.objectContaining({
        event: 'recurring_amount.exception_set',
        propertyId: flat,
        kind: 'maintenance_charge',
        month: '2026-03',
      }),
    )
    expect((await exceptions()).maintenance).toEqual([
      {
        id: expect.any(String) as string,
        month: '2026-03',
        amount: 0,
        note: 'Vastikevapaa kuukausi',
      },
    ])
    // The periods are untouched.
    expect((await view()).amounts.maintenance_charge).toEqual([
      { validFrom: '2026-01-01', validTo: null, value: 21400 },
    ])
  })

  test('A month before the latest change', async () => {
    await set('maintenance_charge', 20500, '2025-03-01')
    await set('maintenance_charge', 21400, '2026-01-01')
    expect(await setOneOff('maintenance', '2025-06', 25000)).toEqual({
      ok: true,
    })
    const seen = await view()
    expect(seen.exceptions.maintenance?.[0]).toMatchObject({
      month: '2025-06',
      amount: 25000,
    })
    expect(seen.amounts.maintenance_charge).toHaveLength(2)
  })

  test('A one-off month of one financing charge', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    const putki = await chargeId('Putkiremontti', 8600, '2026-01-01')
    const julkisivu = await chargeId('Julkisivu', 4200, '2026-01-01')
    expect(await setOneOff(julkisivu, '2026-05', 0)).toEqual({ ok: true })
    expect(logLines).toContainEqual(
      expect.objectContaining({
        event: 'recurring_amount.exception_set',
        kind: 'financing_charge',
        chargeId: julkisivu,
      }),
    )
    const seen = await exceptions()
    expect(seen[julkisivu]).toHaveLength(1)
    expect(seen[putki]).toBeUndefined()
  })

  test('Setting a month again replaces its one-off amount', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    await setOneOff('maintenance', '2026-03', 0, 'Vastikevapaa kuukausi')
    expect(await setOneOff('maintenance', '2026-03', 10700)).toEqual({
      ok: true,
    })
    expect((await exceptions()).maintenance).toEqual([
      {
        id: expect.any(String) as string,
        month: '2026-03',
        amount: 10700,
        note: null,
      },
    ])
  })

  test('A month without an amount is refused', async () => {
    await set('maintenance_charge', 21400, '2025-03-01')
    expect(await setOneOff('maintenance', '2025-02', 0)).toEqual({
      ok: false,
      reason: 'month_exception_no_amount',
    })
    expect(await exceptions()).toEqual({})
    expect(logLines).toEqual([])
  })

  test("The periods' own amount is refused", async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    expect(await setOneOff('maintenance', '2026-03', 21400)).toEqual({
      ok: false,
      reason: 'month_exception_same_amount',
    })
    expect(await exceptions()).toEqual({})
  })

  test("Another flat's financing charge is not found for a one-off month", async () => {
    const otherFlat = (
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
        '2025-03-01',
      )
    ).id
    const added = await addCharge(
      'Julkisivu',
      4200,
      '2026-01-01',
      'annika',
      otherFlat,
    )
    const foreign = added.ok ? added.chargeId : ''
    expect(await setOneOff(foreign, '2026-05', 0)).toEqual({
      ok: false,
      reason: 'financing_charge_not_found',
    })
    expect(await exceptions()).toEqual({})
  })

  test("A member can't set a one-off charge", async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    expect(await setOneOff('maintenance', '2026-03', 0, null, 'jussi')).toEqual(
      { ok: false, reason: 'sharing_owner_only' },
    )
    expect(await exceptions()).toEqual({})
  })

  test('someone without access finds no flat', async () => {
    expect(await setOneOff('maintenance', '2026-03', 0, null, 'liisa')).toEqual(
      { ok: false, reason: 'property_not_found' },
    )
  })
})

describe('Removing a one-off charge', () => {
  const idOf = async () => {
    const seen = await getRecurringAmounts(deps('annika'), flat)
    if (!seen.ok) {
      throw new Error(seen.reason)
    }
    return seen.exceptions.maintenance?.[0]?.id ?? ''
  }

  beforeEach(async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    await setChargeException(deps('annika'), flat, {
      charge: 'maintenance',
      month: '2026-03',
      amount: 0,
      note: null,
    })
  })

  test('Removing a charge-free month', async () => {
    const id = await idOf()
    expect(await removeChargeException(deps('annika'), flat, id)).toEqual({
      ok: true,
    })
    expect(logLines).toContainEqual(
      expect.objectContaining({
        event: 'recurring_amount.exception_removed',
        propertyId: flat,
        kind: 'maintenance_charge',
        month: '2026-03',
      }),
    )
    expect((await view()).exceptions).toEqual({})
  })

  test("Another flat's one-off charge is not found", async () => {
    const id = await idOf()
    const otherFlat = (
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
        '2025-03-01',
      )
    ).id
    expect(await removeChargeException(deps('annika'), otherFlat, id)).toEqual({
      ok: false,
      reason: 'month_exception_not_found',
    })
    expect((await view()).exceptions.maintenance).toHaveLength(1)
  })

  test("A member can't remove a one-off charge", async () => {
    const id = await idOf()
    expect(await removeChargeException(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).exceptions.maintenance).toHaveLength(1)
  })

  test('removing it twice finds nothing the second time', async () => {
    const id = await idOf()
    await removeChargeException(deps('annika'), flat, id)
    expect(await removeChargeException(deps('annika'), flat, id)).toEqual({
      ok: false,
      reason: 'month_exception_not_found',
    })
  })
})

describe("Recording a flat's changes", () => {
  test('the charges, one-off months and financing charges are recorded with no subject', async () => {
    await set('maintenance_charge', 21400, '2026-01-01')
    const added = await addFinancingCharge(deps('annika'), flat, {
      name: 'Julkisivu',
      amount: 4200,
      from: '2026-01-01',
    })
    if (!added.ok) {
      throw new Error(added.reason)
    }
    await setChargeException(deps('annika'), flat, {
      charge: added.chargeId,
      month: '2026-05',
      amount: 0,
      note: null,
    })
    await undoRecurringAmount(
      deps('annika'),
      flat,
      'financing_charge',
      added.chargeId,
    )

    expect(await recordedChanges(flat)).toEqual([
      ['recurring_amount.set', null, 'annika'],
      ['financing_charge.added', null, 'annika'],
      ['recurring_amount.exception_set', null, 'annika'],
      ['recurring_amount.undone', null, 'annika'],
      ['financing_charge.removed', null, 'annika'],
    ])
  })
})
