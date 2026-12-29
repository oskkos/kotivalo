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
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { addUsageChargeInput, setUsageChargeExceptionInput } from './schemas'
import { usageChargeRepository } from './usage-charge.repository.server'
import {
  addUsageCharge,
  getUsageCharges,
  removeUsageChargeException,
  setUsageCharge,
  setUsageChargeException,
  undoUsageCharge,
  type UsageChargeDeps,
} from './usage-charges.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 24, 10, 0, 0))
let capture = createCaptureLogger()
let flat = ''
let other = ''

function deps(userId = 'annika'): UsageChargeDeps {
  return {
    userId,
    charges: usageChargeRepository(db),
    tenancies: tenancyRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const details = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
}

beforeEach(async () => {
  capture = createCaptureLogger()
  await emptyTables(
    'usage_charge_exceptions',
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
  await addTestUser('jussi')
  await addTestUser('stranger')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create('annika', details, now, '2025-03-01')
  ).id
  other = (
    await propertyRepository(db).create('annika', details, now, '2025-03-01')
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', ?)",
  )
    .bind(flat, now.getTime())
    .run()
})

const water = {
  kind: 'water',
  basis: 'per_occupant',
  description: null,
  amount: 2200,
  from: '2026-01-01',
} as const

async function chargesOf(propertyId = flat) {
  return usageChargeRepository(db).forProperty(propertyId)
}

async function addWater() {
  const result = await addUsageCharge(deps(), flat, water)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.chargeId
}

describe('Usage charges are recorded as monthly periods', () => {
  test('Other needs a description', async () => {
    expect(
      await addUsageCharge(deps(), flat, {
        ...water,
        kind: 'other',
        basis: 'fixed',
        description: '  ',
      }),
    ).toEqual({ ok: false, reason: 'description_required' })
    expect(await chargesOf()).toEqual([])
  })

  test('Two parking spaces are two usage charges', async () => {
    const parking = { ...water, kind: 'parking', basis: 'fixed' } as const
    await addUsageCharge(deps(), flat, { ...parking, amount: 1500 })
    await addUsageCharge(deps(), flat, { ...parking, amount: 2500 })
    expect((await chargesOf()).map((c) => c.periods[0]?.value).sort()).toEqual([
      1500, 2500,
    ])
  })

  test("A usage charge's date that isn't the first of a month is refused", async () => {
    expect(
      await addUsageCharge(deps(), flat, { ...water, from: '2026-01-15' }),
    ).toEqual({ ok: false, reason: 'amount_date_not_month_start' })
    expect(
      addUsageChargeInput.safeParse({
        propertyId: flat,
        kind: 'water',
        basis: 'per_occupant',
        description: '',
        amount: '22',
        from: '15.1.2026',
      }).error?.issues[0]?.message,
    ).toBe('amount_date_not_month_start')
    expect(await chargesOf()).toEqual([])
  })

  test('An invalid usage charge amount is refused', () => {
    for (const amount of ['-5', '100000', '12,345']) {
      expect(
        addUsageChargeInput.safeParse({
          propertyId: flat,
          kind: 'water',
          basis: 'per_occupant',
          description: '',
          amount,
          from: '1.1.2026',
        }).error?.issues[0]?.message,
      ).toBe('amount_invalid')
    }
  })
})

describe('The usage charges page', () => {
  test('gives everyone with access the charges and the tenancies with their occupants', async () => {
    await addWater()
    const view = await getUsageCharges(deps('jussi'), flat)
    expect(view).toMatchObject({
      ok: true,
      role: 'member',
      today: '2026-11-24',
      ownershipStart: '2025-03-01',
      tenancies: [],
    })
    expect(view.ok && view.charges).toHaveLength(1)
  })

  test("Another user can't open the usage charges page", async () => {
    expect(await getUsageCharges(deps('stranger'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('Adding a usage charge', () => {
  test('Adding the water charge per occupant', async () => {
    const id = await addWater()
    expect(await chargesOf()).toEqual([
      expect.objectContaining({
        id,
        kind: 'water',
        basis: 'per_occupant',
        periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
      }),
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.added',
      propertyId: flat,
      usageChargeId: id,
    })
    expect(JSON.stringify(capture.lines.at(-1))).not.toMatch(
      /(?<![\w-])2200(?![\w-])/,
    )
  })

  test('Other with a description', async () => {
    await addUsageCharge(deps(), flat, {
      ...water,
      kind: 'other',
      basis: 'fixed',
      description: ' Pyykkitupa ',
      amount: 1000,
    })
    expect((await chargesOf())[0]?.description).toBe('Pyykkitupa')
  })

  test("A usage charge's date before the flat's ownership is refused", async () => {
    expect(
      await addUsageCharge(deps(), flat, { ...water, from: '2025-01-01' }),
    ).toEqual({ ok: false, reason: 'amount_date_before_ownership' })
    expect(await chargesOf()).toEqual([])
  })

  test("A member can't add a usage charge", async () => {
    expect(await addUsageCharge(deps('jussi'), flat, water)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await chargesOf()).toEqual([])
  })
})

describe('Changing a usage charge', () => {
  test('Raising the water charge from next year', async () => {
    const id = await addWater()
    expect(
      await setUsageCharge(deps(), flat, id, {
        amount: 2400,
        from: '2027-01-01',
      }),
    ).toEqual({ ok: true })
    expect((await chargesOf())[0]?.periods).toEqual([
      { validFrom: '2026-01-01', validTo: '2026-12-31', value: 2200 },
      { validFrom: '2027-01-01', validTo: null, value: 2400 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.amount_set',
    })
  })

  test('Ending a parking space', async () => {
    const added = await addUsageCharge(deps(), flat, {
      ...water,
      kind: 'parking',
      basis: 'fixed',
      amount: 1500,
      from: '2026-02-01',
    })
    const id = added.ok ? added.chargeId : ''
    await setUsageCharge(deps(), flat, id, { amount: 0, from: '2027-03-01' })
    expect((await chargesOf())[0]?.periods.at(-1)).toEqual({
      validFrom: '2027-03-01',
      validTo: null,
      value: 0,
    })
  })

  test('An amount on the latest start corrects it', async () => {
    const id = await addWater()
    await setUsageCharge(deps(), flat, id, { amount: 2400, from: '2027-01-01' })
    await setUsageCharge(deps(), flat, id, { amount: 2500, from: '2027-01-01' })
    expect((await chargesOf())[0]?.periods.at(-1)).toEqual({
      validFrom: '2027-01-01',
      validTo: null,
      value: 2500,
    })
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.amount_corrected',
    })
  })

  test('A usage charge date before the latest change is refused', async () => {
    const id = await addWater()
    expect(
      await setUsageCharge(deps(), flat, id, {
        amount: 2400,
        from: '2025-06-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_too_early' })
  })

  test("Another flat's usage charge is not found", async () => {
    const id = await addWater()
    expect(
      await setUsageCharge(deps(), other, id, {
        amount: 2400,
        from: '2027-01-01',
      }),
    ).toEqual({ ok: false, reason: 'usage_charge_not_found' })
  })

  test("A member can't change a usage charge", async () => {
    const id = await addWater()
    expect(
      await setUsageCharge(deps('jussi'), flat, id, {
        amount: 2400,
        from: '2027-01-01',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await chargesOf())[0]?.periods).toHaveLength(1)
  })
})

describe('Undoing the latest usage charge change', () => {
  test('Undoing a usage charge increase', async () => {
    const id = await addWater()
    await setUsageCharge(deps(), flat, id, { amount: 2400, from: '2027-01-01' })
    expect(await undoUsageCharge(deps(), flat, id)).toEqual({ ok: true })
    expect((await chargesOf())[0]?.periods).toEqual([
      { validFrom: '2026-01-01', validTo: null, value: 2200 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.change_undone',
    })
  })

  test('Undoing the only amount removes the usage charge', async () => {
    const kept = await addWater()
    const sauna = await addUsageCharge(deps(), flat, {
      ...water,
      kind: 'sauna',
      basis: 'fixed',
      amount: 1200,
    })
    expect(
      await undoUsageCharge(deps(), flat, sauna.ok ? sauna.chargeId : ''),
    ).toEqual({ ok: true })
    expect((await chargesOf()).map((c) => c.id)).toEqual([kept])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.removed',
    })
  })

  test('Undoing the only amount removes the one-off months', async () => {
    const id = await addWater()
    await setUsageChargeException(deps(), flat, oneOff(id, '2026-03', 0))
    expect(await undoUsageCharge(deps(), flat, id)).toEqual({ ok: true })
    expect(await chargesOf()).toEqual([])
    const left = await env.DB.prepare(
      'SELECT count(*) AS n FROM usage_charge_exceptions',
    ).first<{ n: number }>()
    expect(left?.n).toBe(0)
  })

  test("A member can't undo a usage charge change", async () => {
    const id = await addWater()
    expect(await undoUsageCharge(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await chargesOf()).toHaveLength(1)
  })
})

/** Two occupants from 2025-03-01 in `flat`. */
async function addTenancyOfTwo() {
  await tenancyRepository(db).createWithRent(
    'annika',
    flat,
    {
      tenants: [tenantNamed('Aino Koski')],

      contractType: 'open_ended',
      contractMade: '2025-02-01',
      validFrom: '2025-03-01',
      termEnd: null,
      dueDay: 5,
    },
    89000,
    now,
    undefined,
    2,
  )
}

const oneOff = (
  usageChargeId: string,
  month: string,
  amount: number,
  note: string | null = null,
) => ({ usageChargeId, month, amount, note })

describe('A one-off usage charge for a month', () => {
  test('A credited water month', async () => {
    await addTenancyOfTwo()
    const id = await addWater()
    const before = (await chargesOf())[0]?.periods
    expect(
      await setUsageChargeException(
        deps(),
        flat,
        oneOff(id, '2026-03', 1000, 'Hyvitys'),
      ),
    ).toEqual({ ok: true })
    const charge = (await chargesOf())[0]
    expect(charge.periods).toEqual(before)
    expect(charge.exceptions).toEqual([
      expect.objectContaining({
        month: '2026-03',
        amount: 1000,
        note: 'Hyvitys',
      }),
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.exception_set',
      usageChargeId: id,
      month: '2026-03',
    })
    expect(JSON.stringify(capture.lines.at(-1))).not.toContain('Hyvitys')
  })

  test('A one-off usage charge before the latest change', async () => {
    const added = await addUsageCharge(deps(), flat, {
      ...water,
      kind: 'parking',
      basis: 'fixed',
      amount: 1500,
      from: '2025-03-01',
    })
    const id = added.ok ? added.chargeId : ''
    await setUsageCharge(deps(), flat, id, { amount: 1800, from: '2026-01-01' })
    const periods = (await chargesOf())[0]?.periods
    expect(
      await setUsageChargeException(deps(), flat, oneOff(id, '2025-06', 3000)),
    ).toEqual({ ok: true })
    const charge = (await chargesOf())[0]
    expect(charge.periods).toEqual(periods)
    expect(charge.exceptions.map((e) => [e.month, e.amount])).toEqual([
      ['2025-06', 3000],
    ])
  })

  test("Setting a usage charge's month again replaces it", async () => {
    const id = await addWater()
    await setUsageChargeException(
      deps(),
      flat,
      oneOff(id, '2026-03', 1000, 'Hyvitys'),
    )
    expect(
      await setUsageChargeException(deps(), flat, oneOff(id, '2026-03', 0)),
    ).toEqual({ ok: true })
    expect(
      (await chargesOf())[0]?.exceptions.map((e) => [
        e.month,
        e.amount,
        e.note,
      ]),
    ).toEqual([['2026-03', 0, null]])
  })

  test('A usage charge month without an amount is refused', async () => {
    const id = await addWater()
    expect(
      await setUsageChargeException(deps(), flat, oneOff(id, '2025-12', 1000)),
    ).toEqual({ ok: false, reason: 'month_exception_no_amount' })
    expect((await chargesOf())[0]?.exceptions).toEqual([])
  })

  test('The computed amount is refused as a one-off', async () => {
    await addTenancyOfTwo()
    const id = await addWater()
    expect(
      await setUsageChargeException(deps(), flat, oneOff(id, '2026-03', 4400)),
    ).toEqual({ ok: false, reason: 'month_exception_same_amount' })
    expect((await chargesOf())[0]?.exceptions).toEqual([])
  })

  test('A one-off usage charge note that is too long is refused', () => {
    const input = (note: string) =>
      setUsageChargeExceptionInput.safeParse({
        propertyId: flat,
        usageChargeId: 'x',
        month: '2026-03',
        amount: '10',
        note,
      })
    expect(input('x'.repeat(201)).error?.issues[0]?.message).toBe(
      'month_exception_note_too_long',
    )
    expect(input('x'.repeat(200)).success).toBe(true)
  })

  test("Another flat's usage charge is not found for a one-off month", async () => {
    const id = await addWater()
    expect(
      await setUsageChargeException(deps(), other, oneOff(id, '2026-03', 1000)),
    ).toEqual({ ok: false, reason: 'usage_charge_not_found' })
    expect((await chargesOf())[0]?.exceptions).toEqual([])
  })

  test("A member can't set a one-off usage charge", async () => {
    const id = await addWater()
    expect(
      await setUsageChargeException(
        deps('jussi'),
        flat,
        oneOff(id, '2026-03', 1000),
      ),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await chargesOf())[0]?.exceptions).toEqual([])
  })
})

describe('Removing a one-off usage charge', () => {
  let id = ''
  let exceptionId = ''

  beforeEach(async () => {
    id = await addWater()
    await setUsageChargeException(deps(), flat, oneOff(id, '2026-03', 0))
    exceptionId = (await chargesOf())[0]?.exceptions[0]?.id ?? ''
  })

  test('Removing a one-off usage charge applies the computed amount again', async () => {
    expect(await removeUsageChargeException(deps(), flat, exceptionId)).toEqual(
      { ok: true },
    )
    expect((await chargesOf())[0]?.exceptions).toEqual([])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'usage_charge.exception_removed',
      usageChargeId: id,
      month: '2026-03',
    })
  })

  test("Another flat's one-off usage charge is not found", async () => {
    expect(
      await removeUsageChargeException(deps(), other, exceptionId),
    ).toEqual({ ok: false, reason: 'month_exception_not_found' })
    expect((await chargesOf())[0]?.exceptions).toHaveLength(1)
  })

  test("A member can't remove a one-off usage charge", async () => {
    expect(
      await removeUsageChargeException(deps('jussi'), flat, exceptionId),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await chargesOf())[0]?.exceptions).toHaveLength(1)
  })
})

describe("Recording a flat's changes", () => {
  test('A one-off usage charge is recorded', async () => {
    const id = await addWater()
    await setUsageChargeException(
      deps(),
      flat,
      oneOff(id, '2026-03', 1000, 'Hyvitys'),
    )
    const exceptionId = (await chargesOf())[0]?.exceptions[0]?.id ?? ''
    await removeUsageChargeException(deps(), flat, exceptionId)
    expect(await recordedChanges(flat)).toEqual([
      ['usage_charge.added', id, 'annika'],
      ['usage_charge.exception_set', id, 'annika'],
      ['usage_charge.exception_removed', id, 'annika'],
    ])
    const rows = await env.DB.prepare(
      'SELECT kind FROM property_changes WHERE kind LIKE ?',
    )
      .bind('usage_charge.exception%')
      .all()
    expect(JSON.stringify(rows.results)).not.toMatch(/Hyvitys|1000/)
  })

  test('each branch of an amount change and an undo is recorded with the usage charge as subject', async () => {
    const id = await addWater()
    await setUsageCharge(deps(), flat, id, { amount: 2400, from: '2027-01-01' })
    await setUsageCharge(deps(), flat, id, { amount: 2500, from: '2027-01-01' })
    await undoUsageCharge(deps(), flat, id)
    await undoUsageCharge(deps(), flat, id)

    expect(await recordedChanges(flat)).toEqual([
      ['usage_charge.added', id, 'annika'],
      ['usage_charge.amount_set', id, 'annika'],
      ['usage_charge.amount_corrected', id, 'annika'],
      ['usage_charge.change_undone', id, 'annika'],
      ['usage_charge.removed', id, 'annika'],
    ])
  })
})
