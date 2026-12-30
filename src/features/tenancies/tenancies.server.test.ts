import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { rentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { documentRepository } from '#/features/documents/document.repository.server'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  cancelTenancyEnding,
  correctTenancyEnding,
  addTenantFee,
  createTenancy,
  endTenancy,
  getNewTenancyOptions,
  getTenancies,
  getTenancy,
  getTenancyPage,
  listTenancyStatuses,
  markContractMade,
  removeTenancy,
  removeTenancyRentException,
  setTenancyOccupants,
  setTenancyRentException,
  setTenancyRent,
  setTenantFee,
  undoTenancyOccupants,
  undoTenantFee,
  undoTenancyRent,
  updateTenancy,
  type TenancyDeps,
} from './tenancies.server'
import {
  tenancyRepository,
  type TenancyFields,
} from './tenancy.repository.server'
import { tenantNamed } from '#/test/tenants'
import { createTenancyInput } from './schemas'

const db = createDb(env.DB)
// 22 November 2026 at noon in Finland, unless a test moves it.
let now = new Date(Date.UTC(2026, 10, 22, 10, 0, 0))
let flat = ''

let capture = createCaptureLogger()

/** The index figures kept, for a test that saves a rent from the suggestion. */
let indexFigures: { month: string; figure: number }[] = []

function deps(userId = 'annika'): TenancyDeps {
  return {
    userId,
    tenancies: tenancyRepository(db),
    depositReturns: depositReturnRepository(db),
    documents: documentRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    amounts: recurringAmountRepository(db),
    sharing: sharingRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    increaseTerms: rentIncreaseTermsRepository(db),
    indexFigures: () => Promise.resolve(indexFigures),
    now: () => now,
  }
}

const aino: TenancyFields = {
  tenants: [
    {
      ...tenantNamed('Aino Koski'),
      phone: '040 123 4567',
      email: 'aino@example.com',
    },
  ],

  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  termEnd: null,
  dueDay: 5,
}

const fixedTerm = (validFrom: string, termEnd: string): TenancyFields => ({
  ...aino,
  tenants: [tenantNamed('Mikko Lehtinen')],

  contractType: 'fixed_term',
  contractMade: '2026-11-20',
  validFrom,
  termEnd,
})

const tenancyRents = async (id: string) =>
  (await tenancyRepository(db).rentsFor([id]))[id] ?? []

async function add(
  fields: TenancyFields,
  rent = 89000,
  userId = 'annika',
  occupants = 1,
) {
  return createTenancy(deps(userId), flat, fields, rent, occupants)
}

async function addId(fields: TenancyFields, rent = 89000) {
  const result = await add(fields, rent)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.tenancyId
}

async function view(userId = 'annika') {
  const result = await getTenancies(deps(userId), flat)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result
}

/** Makes `flat` a flat owned since `since`. */
async function flatOwnedSince(since: string) {
  flat = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 1,
        floorArea: 310,
      },
      now,
      since,
    )
  ).id
}

const pekka: TenancyFields = {
  ...aino,
  tenants: [tenantNamed('Pekka Virtanen')],
  contractMade: '2023-05-15',
  validFrom: '2023-06-01',
}

const tenantNotice = {
  noticeGivenBy: 'tenant' as const,
  noticeDate: '2026-11-22',
  lastDay: '2026-12-31',
}

beforeEach(async () => {
  now = new Date(Date.UTC(2026, 10, 22, 10, 0, 0))
  capture = createCaptureLogger()
  await emptyTables(
    'tenancy_rent_exceptions',
    'rent_payments',
    'tenancies',
    'recurring_amounts',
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

describe('Adding a tenant', () => {
  test('Adding an open-ended tenancy', async () => {
    const id = await addId(aino)
    const seen = await view()
    expect(seen.tenancies).toEqual([
      expect.objectContaining({
        id,
        tenants: aino.tenants,
        contractType: 'open_ended',
        contractMade: '2025-02-12',
        validFrom: '2025-03-01',
        validTo: null,
        dueDay: 5,
      }),
    ])
    expect(seen.tenancies.find((t) => t.id === id)?.rent).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
  })

  test('Adding a fixed-term tenancy', async () => {
    await addId(fixedTerm('2027-01-01', '2027-12-31'))
    expect((await view()).tenancies[0]).toMatchObject({
      contractType: 'fixed_term',
      validFrom: '2027-01-01',
      validTo: '2027-12-31',
      termEnd: '2027-12-31',
    })
  })

  test('Adding an earlier tenancy with its ending', async () => {
    await flatOwnedSince('2022-06-12')
    await addId(aino)
    expect(
      await createTenancy(deps(), flat, pekka, 82000, 1, {
        noticeGivenBy: 'tenant',
        noticeDate: '2025-01-20',
        lastDay: '2025-02-28',
      }),
    ).toMatchObject({ ok: true })
    expect((await view()).tenancies[1]).toMatchObject({
      tenants: [tenantNamed('Pekka Virtanen')],
      validTo: '2025-02-28',
      noticeGivenBy: 'tenant',
      noticeDate: '2025-01-20',
    })
  })

  test('The ending of an earlier tenancy follows the notice rules', async () => {
    await flatOwnedSince('2022-06-12')
    // Made before 2026-10-01 and over a year on the notice date: 6 months.
    expect(
      await createTenancy(deps(), flat, pekka, 82000, 1, {
        noticeGivenBy: 'landlord',
        noticeDate: '2025-01-10',
        lastDay: '2025-02-28',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_end_before_notice_period' })
    expect((await view()).tenancies).toEqual([])
  })

  test("The ending can't be recorded for a tenancy that hasn't started", async () => {
    expect(
      await createTenancy(
        deps(),
        flat,
        fixedTerm('2027-01-01', '2027-12-31'),
        89000,
        1,
        {
          noticeGivenBy: 'agreed',
          noticeDate: '2026-11-20',
          lastDay: '2026-12-31',
        },
      ),
    ).toEqual({ ok: false, reason: 'tenancy_notice_before_start' })
    expect((await view()).tenancies).toEqual([])
  })

  test("A member can't add a tenant", async () => {
    expect(await add(aino, 89000, 'jussi')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).tenancies).toEqual([])
  })
})

const typedAino = {
  firstName: 'Aino',
  lastName: 'Koski',
  phone: '040 123 4567',
  email: 'aino@example.com',
}
const typedMikko = {
  firstName: 'Mikko',
  lastName: 'Lehtinen',
  phone: '',
  email: '',
}

/** Sends a new tenancy as the form does: the schema first, then the server. */
async function send(changes: Record<string, unknown>) {
  const parsed = createTenancyInput.safeParse({
    propertyId: flat,
    tenants: [typedAino],
    contractType: 'open_ended',
    contractState: 'made',
    contractMade: '12.2.2025',
    validFrom: '1.3.2025',
    termEnd: '',
    dueDay: '5',
    rent: '890',
    occupants: '1',
    ...changes,
  })
  if (!parsed.success) {
    return {
      ok: false,
      refused: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        reason: issue.message,
      })),
    }
  }
  const { propertyId, rent, occupants, ...fields } = parsed.data
  return createTenancy(deps(), propertyId, fields, rent, occupants)
}

const storedTenants = async () =>
  (
    await env.DB.prepare('SELECT count(*) AS n FROM tenancy_tenants').first<{
      n: number
    }>()
  )?.n

describe('The tenants of a tenancy', () => {
  test('the tenants are stored in order with their own details', async () => {
    expect(
      await send({
        tenants: [
          typedAino,
          { ...typedMikko, email: 'mikko@example.com' },
          { firstName: ' Sara ', lastName: ' ', phone: '', email: '' },
        ],
      }),
    ).toMatchObject({ ok: true })
    expect((await view()).tenancies[0]?.tenants).toEqual([
      typedAino,
      {
        firstName: 'Mikko',
        lastName: 'Lehtinen',
        phone: null,
        email: 'mikko@example.com',
      },
      { firstName: 'Sara', lastName: null, phone: null, email: null },
    ])
  })

  test('A tenancy without a tenant is refused', async () => {
    expect(await send({ tenants: [] })).toEqual({
      ok: false,
      refused: [{ path: 'tenants', reason: 'tenant_name_required' }],
    })
    expect((await view()).tenancies).toEqual([])
    expect(await storedTenants()).toBe(0)
  })

  test('At most six tenants', async () => {
    const tenants = Array.from({ length: 7 }, () => typedMikko)
    expect(await send({ tenants })).toEqual({
      ok: false,
      refused: [{ path: 'tenants', reason: 'tenants_too_many' }],
    })
    expect((await view()).tenancies).toEqual([])
    expect(await send({ tenants: tenants.slice(1) })).toMatchObject({
      ok: true,
    })
    expect((await view()).tenancies[0]?.tenants).toHaveLength(6)
  })

  test('A refused correction keeps the tenants', async () => {
    await addId(fixedTerm('2025-03-01', '2025-12-31'))
    const started = { ...aino, validFrom: '2026-01-01' }
    const id = await addId(started)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...started,
        tenants: [...aino.tenants, tenantNamed('Mikko Lehtinen')],
        validFrom: '2025-12-15',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_overlaps' })
    expect((await view()).tenancies.find((t) => t.id === id)?.tenants).toEqual(
      aino.tenants,
    )
  })
})

describe('Tenancy dates and details', () => {
  test('Invalid tenant details are refused', async () => {
    expect(
      await send({ tenants: [{ ...typedAino, firstName: ' ' }] }),
    ).toMatchObject({ refused: [{ reason: 'tenant_name_required' }] })
    expect(
      await send({ tenants: [{ ...typedAino, email: 'aino@' }] }),
    ).toMatchObject({ refused: [{ reason: 'email_invalid' }] })
    for (const dueDay of ['0', '32']) {
      expect(await send({ dueDay })).toMatchObject({
        refused: [{ reason: 'tenancy_due_day_invalid' }],
      })
    }
    expect((await view()).tenancies).toEqual([])
  })

  test("A second tenant's details are checked", async () => {
    expect(
      await send({ tenants: [typedAino, { ...typedMikko, firstName: '' }] }),
    ).toEqual({
      ok: false,
      refused: [
        { path: 'tenants.1.firstName', reason: 'tenant_name_required' },
      ],
    })
    expect((await view()).tenancies).toEqual([])
    expect(await storedTenants()).toBe(0)
  })

  test('A tenancy overlapping the previous one is refused', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await add({ ...fixedTerm('2026-12-15', '2027-12-31') })).toEqual({
      ok: false,
      reason: 'tenancy_overlaps',
    })
    expect((await view()).tenancies).toHaveLength(1)
  })

  test('A new tenant can be added during the notice period', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect((await add(fixedTerm('2027-01-01', '2027-12-31'))).ok).toBe(true)
    expect(
      (await view()).tenancies.map((t) => [t.validFrom, t.validTo]),
    ).toEqual([
      ['2027-01-01', '2027-12-31'],
      ['2025-03-01', '2026-12-31'],
    ])
  })

  test("A tenancy can't be added while one runs without an end", async () => {
    await addId(aino)
    expect(await add(fixedTerm('2030-01-01', '2030-12-31'))).toEqual({
      ok: false,
      reason: 'tenancy_overlaps',
    })
  })

  test('An earlier tenancy can be added afterwards', async () => {
    await addId({
      ...aino,
      validFrom: '2025-06-01',
      contractMade: '2025-05-20',
    })
    expect(
      (
        await add({
          ...fixedTerm('2025-03-01', '2025-05-31'),
          contractMade: '2025-02-20',
        })
      ).ok,
    ).toBe(true)
    expect((await view()).tenancies.map((t) => t.validFrom)).toEqual([
      '2025-06-01',
      '2025-03-01',
    ])
  })

  test('An earlier open-ended tenancy without its ending is refused', async () => {
    await flatOwnedSince('2022-06-12')
    await addId(aino)
    expect(await createTenancy(deps(), flat, pekka, 82000, 1)).toEqual({
      ok: false,
      reason: 'tenancy_overlaps',
    })
  })

  test('A tenancy before the ownership is refused', async () => {
    expect(
      await add({
        ...aino,
        validFrom: '2025-02-15',
        contractMade: '2025-02-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_start_before_ownership' })
  })

  test('Contract made in the future is refused', async () => {
    expect(
      await add({
        ...aino,
        validFrom: '2027-01-01',
        contractMade: '2026-11-30',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_contract_made_in_future' })
  })

  test('A contract not made needs no date', async () => {
    const id = await addId({
      ...aino,
      validFrom: '2027-02-01',
      contractMade: null,
    })
    expect((await view()).tenancies.find((t) => t.id === id)).toMatchObject({
      validFrom: '2027-02-01',
      contractMade: null,
    })
  })

  test('A started tenancy can have its contract not made', async () => {
    const id = await addId({
      ...aino,
      validFrom: '2026-11-01',
      contractMade: null,
    })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBeNull()
  })

  test('A fixed term ending before it starts is refused', async () => {
    expect(await add(fixedTerm('2027-01-01', '2026-12-31'))).toEqual({
      ok: false,
      reason: 'tenancy_end_before_start',
    })
  })
})

describe('The rent of a new tenancy', () => {
  test("The rent starts on the tenancy's start day", async () => {
    const id = await addId(fixedTerm('2027-01-15', '2027-12-31'), 91000)
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2027-01-15', validTo: null, value: 91000 },
    ])
  })

  test('An earlier tenancy gets its own rent', async () => {
    await flatOwnedSince('2022-06-12')
    const ainoId = await addId(aino, 89000)
    const result = await createTenancy(deps(), flat, pekka, 82000, 1, {
      noticeGivenBy: 'tenant',
      noticeDate: '2025-01-20',
      lastDay: '2025-02-28',
    })
    if (!result.ok) {
      throw new Error(result.reason)
    }
    expect(await tenancyRents(result.tenancyId)).toEqual([
      { validFrom: '2023-06-01', validTo: null, value: 82000 },
    ])
    expect(await tenancyRents(ainoId)).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
  })
})

describe('Ending a tenancy', () => {
  test('The tenant gives notice', async () => {
    const id = await addId(aino)
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: true,
    })
    expect((await view()).tenancies[0]).toMatchObject({
      validTo: '2026-12-31',
      noticeGivenBy: 'tenant',
      noticeDate: '2026-11-22',
    })
  })

  test("The landlord's notice can't be shorter than the law allows", async () => {
    const id = await addId(aino)
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'landlord',
        noticeDate: '2026-11-22',
        lastDay: '2027-03-31',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_end_before_notice_period' })
    expect((await view()).tenancies[0]?.validTo).toBeNull()
  })

  test("A member can't end a tenancy", async () => {
    const id = await addId(aino)
    expect(await endTenancy(deps('jussi'), flat, id, tenantNotice)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).tenancies[0]?.validTo).toBeNull()
  })
})

describe('ending a tenancy', () => {
  test('a tenancy already ended is refused', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: false,
      reason: 'tenancy_already_ending',
    })
  })

  test("another flat's tenancy is not found", async () => {
    const id = await addId(aino)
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
    expect(await endTenancy(deps(), other, id, tenantNotice)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
  })
})

describe('Ending a fixed-term tenancy early', () => {
  test('Ending a fixed term by agreement', async () => {
    now = new Date(Date.UTC(2027, 4, 20, 10, 0, 0))
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'agreed',
        noticeDate: '2027-05-15',
        lastDay: '2027-06-30',
      }),
    ).toEqual({ ok: true })
    expect((await view()).tenancies[0]?.validTo).toBe('2027-06-30')
  })
})

describe('Removing a tenancy added by mistake', () => {
  test('Removing a tenancy whose tenant withdrew', async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'), 91000)
    expect(await tenancyRents(id)).toHaveLength(1)
    await env.DB.prepare(
      `INSERT INTO rent_increase_terms (id, tenancy_id, review_month, first_year, method, percentage, created_by, created_at, updated_at)
       VALUES ('terms', ?, 1, 2028, 'percentage', 300, 'annika', 0, 0)`,
    )
      .bind(id)
      .run()
    expect(await removeTenancy(deps(), flat, id)).toEqual({ ok: true })
    expect((await view()).tenancies).toEqual([])
    expect(await tenancyRents(id)).toEqual([])
    expect(
      (await env.DB.prepare('SELECT 1 FROM rent_increase_terms').all()).results,
    ).toEqual([])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.removed',
      tenancyId: id,
    })
  })

  /** Pekka's tenancy, entered as history: it ended long ago. */
  async function earlierPekka() {
    await flatOwnedSince('2022-06-12')
    const result = await createTenancy(deps(), flat, pekka, 82000, 2, {
      noticeGivenBy: 'tenant',
      noticeDate: '2025-01-20',
      lastDay: '2025-02-28',
    })
    if (!result.ok) {
      throw new Error(result.reason)
    }
    return result.tenancyId
  }

  test('Removing an earlier tenancy entered wrongly', async () => {
    const id = await earlierPekka()
    await storeFee(id, 'water', 'per_occupant', [2200, '2023-06-01', null])
    expect(await occupantsOf(id)).not.toEqual([])
    expect(await removeTenancy(deps(), flat, id)).toEqual({ ok: true })
    expect((await view()).tenancies).toEqual([])
    expect(await tenancyRents(id)).toEqual([])
    expect(await occupantsOf(id)).toEqual([])
    expect(await feesOf(id)).toEqual([])
  })

  test('Removing the current tenancy added to the wrong flat', async () => {
    const id = await addId({ ...aino, validFrom: '2026-11-01' })
    expect(await removeTenancy(deps(), flat, id)).toEqual({ ok: true })
    expect((await view()).tenancies).toEqual([])
    expect(capture.lines.at(-1)).toMatchObject({ event: 'tenancy.removed' })
  })

  test("A tenancy with rent payments can't be removed", async () => {
    const id = await earlierPekka()
    await paid(id, '2024-01')
    expect(await removeTenancy(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_has_payments',
    })
    expect((await view()).tenancies).toHaveLength(1)
  })

  describe("A tenancy with a deposit return can't be removed", () => {
    async function endedWithReturn(
      rentKept: number,
      damageKept: number,
      payments: { month: string; amount: number }[],
    ) {
      const id = await addId({ ...aino, deposit: 178000 })
      const ended = await endTenancy(deps(), flat, id, tenantNotice)
      if (!ended.ok) {
        throw new Error(ended.reason)
      }
      now = new Date(Date.UTC(2027, 0, 10, 10, 0, 0))
      const returned = await depositReturnRepository(db).record(
        'annika',
        flat,
        id,
        { returnedOn: '2027-01-05', rentKept, damageKept, note: null },
        payments,
        now,
      )
      expect(returned).not.toBeNull()
      return id
    }

    test('a return that kept rent', async () => {
      const id = await endedWithReturn(40000, 0, [
        { month: '2026-12', amount: 40000 },
      ])
      expect(await removeTenancy(deps(), flat, id)).toEqual({
        ok: false,
        reason: 'tenancy_remove_has_deposit_return',
      })
      expect((await view()).tenancies).toHaveLength(1)
      expect(await depositReturnRepository(db).forTenancy(id)).not.toBeNull()
    })

    test('a return that kept only damage', async () => {
      const id = await endedWithReturn(0, 40000, [])
      expect(await removeTenancy(deps(), flat, id)).toEqual({
        ok: false,
        reason: 'tenancy_remove_has_deposit_return',
      })
      expect(await depositReturnRepository(db).forTenancy(id)).not.toBeNull()
    })

    test('the removing write itself keeps the return', async () => {
      const id = await endedWithReturn(0, 40000, [])
      expect(
        await tenancyRepository(db).removeMistaken('annika', flat, id),
      ).toBe(false)
      expect(await depositReturnRepository(db).forTenancy(id)).not.toBeNull()
    })
  })

  test('A payment recorded meanwhile blocks the removal', async () => {
    const id = await earlierPekka()
    const base = deps()
    let checked = false
    // The removal's first payment check misses a payment recorded right after.
    const racing: TenancyDeps = {
      ...base,
      tenancies: {
        ...base.tenancies,
        paymentMonths: async (tenancyId) => {
          if (!checked) {
            checked = true
            await paid(id, '2024-01')
            return []
          }
          return base.tenancies.paymentMonths(tenancyId)
        },
      },
    }
    expect(await removeTenancy(racing, flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_has_payments',
    })
    expect((await view()).tenancies).toHaveLength(1)
  })

  test("A member can't remove a tenancy", async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    expect(await removeTenancy(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await view()).tenancies).toHaveLength(1)
  })
})

describe('Cancelling an ending', () => {
  test("A later tenancy after the original term doesn't prevent cancelling", async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    now = new Date(Date.UTC(2027, 5, 10, 10, 0, 0))
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'agreed',
        noticeDate: '2027-06-10',
        lastDay: '2027-06-30',
      }),
    ).toEqual({ ok: true })
    await addId({
      ...aino,
      contractMade: '2027-06-01',
      validFrom: '2028-02-01',
    })
    now = new Date(Date.UTC(2027, 5, 15, 10, 0, 0))
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({ ok: true })
    expect((await view()).tenancies.find((t) => t.id === id)?.validTo).toBe(
      '2027-12-31',
    )
  })

  test("Cancelling the tenant's notice", async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0))
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({ ok: true })
    expect((await view()).tenancies[0]).toMatchObject({
      validTo: null,
      noticeGivenBy: null,
      noticeDate: null,
    })
  })

  test('Cancelling after the last rent day is refused', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    now = new Date(Date.UTC(2027, 0, 2, 10, 0, 0))
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_already_ended',
    })
  })

  test('Cancelling is refused when a new tenancy follows', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    await addId(fixedTerm('2027-01-01', '2027-12-31'))
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_cancel_later_tenancy',
    })
  })
})

describe('cancelling an ending', () => {
  test('a tenancy that has not been ended is refused', async () => {
    const id = await addId(aino)
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_not_ending',
    })
  })
})

describe('Correcting a tenancy', () => {
  test("Correcting the tenant's phone number", async () => {
    const id = await addId(aino)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        tenants: [{ ...aino.tenants[0], phone: '040 765 4321' }],
      }),
    ).toEqual({ ok: true })
    expect((await view()).tenancies[0]?.tenants[0].phone).toBe('040 765 4321')
  })

  test('A tenant added meanwhile is not lost', async () => {
    const id = await addId(aino)
    const opened = await getTenancy(deps(), flat, id)
    if (!opened.ok) {
      throw new Error(opened.reason)
    }
    const couple = [aino.tenants[0], tenantNamed('Mikko Lehtinen')]
    const later = { ...deps(), now: () => new Date(now.getTime() + 60_000) }
    expect(
      await updateTenancy(
        later,
        flat,
        id,
        { ...aino, tenants: couple },
        opened.version,
      ),
    ).toEqual({ ok: true })
    expect(
      await updateTenancy(
        later,
        flat,
        id,
        { ...aino, dueDay: 10 },
        opened.version,
      ),
    ).toEqual({ ok: false, reason: 'tenancy_changed' })
    const [kept] = (await view()).tenancies
    expect(kept.tenants.map((t) => t.firstName)).toEqual(['Aino', 'Mikko'])
    expect(kept.dueDay).toBe(5)
  })

  test('the correcting write itself keeps a tenant added meanwhile', async () => {
    const id = await addId(aino)
    const repo = tenancyRepository(db)
    const version = await repo.versionOf(id)
    const couple = [aino.tenants[0], tenantNamed('Mikko Lehtinen')]
    const unchanged = { validTo: null, expectedValidTo: null }
    await repo.update(
      'annika',
      flat,
      id,
      { ...aino, tenants: couple },
      unchanged,
      new Date(now.getTime() + 60_000),
    )
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, dueDay: 10 },
        { ...unchanged, expectedVersion: version },
        new Date(now.getTime() + 120_000),
      ),
    ).toBe(false)
    expect((await repo.get(id))?.tenants).toHaveLength(2)
  })

  test('Undoing a contract marked made by mistake', async () => {
    const id = await addId({ ...aino, validFrom: '2026-12-01' })
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2026-12-01',
        contractMade: null,
      }),
    ).toEqual({ ok: true })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBeNull()
    // And back: the date is stored again.
    await updateTenancy(deps(), flat, id, {
      ...aino,
      validFrom: '2026-12-01',
      contractMade: '2026-11-20',
    })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBe('2026-11-20')
  })

  test("A correction can't make tenancies overlap", async () => {
    await addId({
      ...fixedTerm('2025-03-01', '2025-05-31'),
      contractMade: '2025-02-20',
    })
    const later = {
      ...aino,
      validFrom: '2025-06-01',
      contractMade: '2025-05-20',
    }
    const id = await addId(later)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...later,
        validFrom: '2025-05-15',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_overlaps' })
    expect((await view()).tenancies.find((t) => t.id === id)?.validFrom).toBe(
      '2025-06-01',
    )
  })

  test('A correction must fit a recorded ending', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    const refused = { ok: false, reason: 'tenancy_correction_conflicts_ending' }
    // A fixed term can't have the tenant's notice, nor end after its term.
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        contractType: 'fixed_term',
        termEnd: '2026-11-30',
      }),
    ).toEqual(refused)
    // The notice can't come before the corrected start.
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        contractMade: '2026-11-23',
        validFrom: '2026-11-23',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_contract_made_in_future' })
    now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0))
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        contractMade: '2026-11-23',
        validFrom: '2026-11-23',
      }),
    ).toEqual(refused)
    expect((await view()).tenancies[0]).toMatchObject({
      contractType: 'open_ended',
      validFrom: '2025-03-01',
      validTo: '2026-12-31',
    })
  })

  test("A member can't correct a tenancy", async () => {
    const id = await addId(aino)
    expect(
      await updateTenancy(deps('jussi'), flat, id, {
        ...aino,
        tenants: [{ ...aino.tenants[0], phone: '040 765 4321' }],
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
  })
})

describe('correcting a tenancy', () => {
  test('a correction keeps a recorded ending', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    await updateTenancy(deps(), flat, id, {
      ...aino,
      tenants: [tenantNamed('Aino Kivi')],
    })
    expect((await view()).tenancies[0]).toMatchObject({
      tenants: [tenantNamed('Aino Kivi')],
      validTo: '2026-12-31',
      noticeGivenBy: 'tenant',
    })
  })

  test("a landlord's notice must keep its period after a correction", async () => {
    // A contract made after 2026-10-01, under two years: 3 months.
    const renewed = { ...aino, contractMade: '2026-10-15' }
    const id = await addId(renewed)
    await endTenancy(deps(), flat, id, {
      noticeGivenBy: 'landlord',
      noticeDate: '2026-11-22',
      lastDay: '2027-02-28',
    })
    // Made before 2026-10-01 and over a year: 6 months, so it no longer fits.
    expect(
      await updateTenancy(deps(), flat, id, {
        ...renewed,
        contractMade: '2025-02-12',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_correction_conflicts_ending' })
    expect(
      await updateTenancy(deps(), flat, id, {
        ...renewed,
        tenants: [tenantNamed('Aino Kivi')],
      }),
    ).toEqual({ ok: true })
  })
})

describe('reading tenancies', () => {
  test('members see the tenancies, users without access do not', async () => {
    await addId(aino)
    expect((await view('jussi')).tenancies).toHaveLength(1)
    expect(await getTenancies(deps('liisa'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test("the new tenant options carry the tenancies' rents and the ownership start", async () => {
    const id = await addId(aino, 89000)
    const options = await getNewTenancyOptions(deps(), flat)
    expect(options).toMatchObject({
      ok: true,
      ownershipStart: '2025-03-01',
      today: '2026-11-22',
      tenancies: [
        {
          id,
          rent: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
        },
      ],
    })
  })

  test("one tenancy comes with the flat's others", async () => {
    const first = await addId({
      ...fixedTerm('2025-03-01', '2025-05-31'),
      contractMade: '2025-02-20',
    })
    const second = await addId({
      ...aino,
      validFrom: '2025-06-01',
      contractMade: '2025-05-20',
    })
    const result = await getTenancy(deps(), flat, second)
    expect(result.ok && result.others.map((t) => t.id)).toEqual([first])
    expect(await getTenancy(deps(), flat, 'missing')).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
  })
})

describe('The page of another tenancy', () => {
  test('An owner and a member read the tenancy with its leases', async () => {
    const first = await addId({
      ...fixedTerm('2025-03-01', '2026-05-31'),
      contractMade: '2025-02-20',
    })
    const second = await addId({
      ...aino,
      validFrom: '2026-06-01',
      contractMade: '2026-05-20',
    })
    for (const user of ['annika', 'jussi']) {
      const page = await getTenancyPage(deps(user), flat, first)
      expect(page).toMatchObject({
        ok: true,
        isCurrent: false,
        leases: [],
        tenancy: { id: first },
        rents: [{ value: 89000 }],
      })
      expect(page.ok && page.others.map((t) => t.id)).toEqual([second])
    }
    expect(await getTenancyPage(deps(), flat, second)).toMatchObject({
      ok: true,
      isCurrent: true,
    })
  })

  test('A user without access and another flat are not found', async () => {
    const id = await addId(aino)
    expect(await getTenancyPage(deps('liisa'), flat, id)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    await flatOwnedSince('2025-03-01')
    expect(await getTenancyPage(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
  })
})

describe("Marking a tenancy's contract made", () => {
  // Today is 2026-11-22; Sara's tenancy is a coming one.
  const sara: TenancyFields = {
    ...aino,
    tenants: [tenantNamed('Sara Niemi')],
    contractMade: null,
    validFrom: '2027-02-01',
  }

  test('Marking the contract made', async () => {
    const id = await addId(sara)
    expect(await markContractMade(deps(), flat, id, '2026-11-20')).toEqual({
      ok: true,
    })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBe('2026-11-20')
  })

  test("The contract can't be marked made in the future", async () => {
    const id = await addId(sara)
    expect(await markContractMade(deps(), flat, id, '2026-11-23')).toEqual({
      ok: false,
      reason: 'tenancy_contract_made_in_future',
    })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBeNull()
  })

  test("A contract already made can't be marked again", async () => {
    const id = await addId(sara)
    await markContractMade(deps(), flat, id, '2026-11-20')
    expect(await markContractMade(deps(), flat, id, '2026-11-21')).toEqual({
      ok: false,
      reason: 'tenancy_contract_already_made',
    })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBe('2026-11-20')
  })

  test('The contract made date must fit a recorded ending', async () => {
    const running = { ...aino, contractMade: null }
    const id = await addId(running)
    // Not made counts as made from 2026-10-01 on, under two years: 3 months.
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'landlord',
        noticeDate: '2026-11-22',
        lastDay: '2027-02-28',
      }),
    ).toEqual({ ok: true })
    // Made before 2026-10-01 and over a year: 6 months.
    expect(await markContractMade(deps(), flat, id, '2025-02-12')).toEqual({
      ok: false,
      reason: 'tenancy_correction_conflicts_ending',
    })
    expect((await view()).tenancies[0].contractMade).toBeNull()
    expect(await markContractMade(deps(), flat, id, '2026-11-20')).toEqual({
      ok: true,
    })
    // Already made says so, also with a date that wouldn't fit.
    expect(await markContractMade(deps(), flat, id, '2025-02-12')).toEqual({
      ok: false,
      reason: 'tenancy_contract_already_made',
    })
  })

  test("A member can't mark a contract made", async () => {
    const id = await addId(sara)
    expect(
      await markContractMade(deps('jussi'), flat, id, '2026-11-20'),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(
      (await view()).tenancies.find((t) => t.id === id)?.contractMade,
    ).toBeNull()
  })

  test("another flat's tenancy is not found", async () => {
    const id = await addId(sara)
    expect(
      await markContractMade(deps(), flat, 'no-such-tenancy', '2026-11-20'),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
    expect(id).not.toBe('')
  })

  test('Marking is logged', async () => {
    const id = await addId(sara)
    capture.lines.length = 0
    await markContractMade(deps(), flat, id, '2026-11-20')
    expect(capture.lines.map((line) => line.event)).toEqual([
      'tenancy.contract_made',
    ])
    expect(capture.lines[0]).toMatchObject({ propertyId: flat, tenancyId: id })
    const text = JSON.stringify(capture.lines)
    expect(text).not.toContain('2026-11-20')
    expect(text).not.toContain('Sara')
  })
})

describe('tenancy logging', () => {
  test("each change is logged with ids and never the tenant's details", async () => {
    const id = await addId(aino)
    await updateTenancy(deps(), flat, id, {
      ...aino,
      tenants: [{ ...aino.tenants[0], phone: '040 765 4321' }],
    })
    await endTenancy(deps(), flat, id, tenantNotice)
    await cancelTenancyEnding(deps(), flat, id)
    expect(capture.lines.map((line) => line.event)).toEqual([
      'tenancy.created',
      'tenancy.updated',
      'tenancy.ended',
      'tenancy.ending_cancelled',
    ])
    expect(capture.lines[2]).toMatchObject({
      tenancyId: id,
      noticeGivenBy: 'tenant',
    })
    const text = JSON.stringify(capture.lines)
    for (const secret of [
      'Aino',
      'Koski',
      '040 123 4567',
      '040 765 4321',
      'aino@example.com',
    ]) {
      expect(text).not.toContain(secret)
    }
  })
})

describe('tenancy statuses on the flats list', () => {
  test('each flat of the user gets its status', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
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
    expect(await listTenancyStatuses(deps())).toEqual({
      [flat]: {
        kind: 'notice_given',
        tenants: [
          expect.objectContaining({ firstName: 'Aino', lastName: 'Koski' }),
        ],
        on: '2026-12-31',
        contractPending: false,
      },
      [other]: { kind: 'vacant', nextStart: null, contractPending: false },
    })
    expect(await listTenancyStatuses(deps('liisa'))).toEqual({})
  })
})

describe('Listing flats', () => {
  const sara: TenancyFields = {
    ...aino,
    tenants: [tenantNamed('Sara Niemi')],
    contractMade: null,
    validFrom: '2027-02-01',
  }

  test('The card shows a contract not made', async () => {
    await addId(sara)
    expect((await listTenancyStatuses(deps()))[flat]).toEqual({
      kind: 'vacant',
      nextStart: '2027-02-01',
      contractPending: true,
    })
  })

  test("A next tenancy's contract not made isn't on a let flat's card", async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    await addId(sara)
    expect((await listTenancyStatuses(deps()))[flat]).toMatchObject({
      tenants: [
        expect.objectContaining({ firstName: 'Aino', lastName: 'Koski' }),
      ],
      contractPending: false,
    })
  })

  test("a running tenancy's contract not made is on its card", async () => {
    await addId({ ...sara, validFrom: '2026-11-01' })
    expect((await listTenancyStatuses(deps()))[flat]).toEqual({
      kind: 'let',
      tenants: [
        expect.objectContaining({ firstName: 'Sara', lastName: 'Niemi' }),
      ],
      contractPending: true,
    })
  })
})

/** Records a payment for `month`, paid before today (rent in advance). */
async function paid(tenancyId: string, month: string) {
  const id = await rentPaymentRepository(db).record(
    'annika',
    flat,
    { tenancyId, month, amount: 89000, paidOn: '2026-11-20' },
    now,
  )
  if (id === null) {
    throw new Error(`no payment for ${month}`)
  }
}

describe('Payments stay inside their tenancy', () => {
  test('Ending before a paid month is refused', async () => {
    const id = await addId(aino)
    await paid(id, '2027-01')
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: false,
      reason: 'tenancy_has_payments_outside',
    })
    expect((await view()).tenancies[0]?.validTo).toBe(null)
  })

  test('ending in the paid month is allowed', async () => {
    const id = await addId(aino)
    await paid(id, '2026-12')
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: true,
    })
  })

  test('Correcting the start past a paid month is refused', async () => {
    const id = await addId(aino)
    await paid(id, '2025-03')
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2025-04-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_payments_outside' })
    expect((await view()).tenancies[0]?.validFrom).toBe('2025-03-01')
  })

  test('Moving the start within the paid month is allowed', async () => {
    const id = await addId(aino)
    await paid(id, '2025-03')
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2025-03-15',
      }),
    ).toEqual({ ok: true })
    expect((await view()).tenancies[0]?.validFrom).toBe('2025-03-15')
  })

  test('correcting a fixed term to end before a paid month is refused', async () => {
    const id = await addId(fixedTerm('2026-01-01', '2026-12-31'))
    await paid(id, '2026-12')
    expect(
      await updateTenancy(deps(), flat, id, {
        ...fixedTerm('2026-01-01', '2026-11-30'),
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_payments_outside' })
  })

  test('Removing a tenancy with payments is refused', async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    await paid(id, '2027-01')
    expect(await removeTenancy(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'tenancy_has_payments',
    })
    expect((await view()).tenancies).toHaveLength(1)
  })

  test('the writes themselves keep payments inside', async () => {
    const repo = tenancyRepository(db)
    const id = await addId(aino)
    await paid(id, '2027-01')
    expect(await repo.end('annika', flat, id, tenantNotice, now)).toBe(false)
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, validFrom: '2027-02-01' },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(false)
  })

  test('the removing write itself keeps a tenancy with payments', async () => {
    const repo = tenancyRepository(db)
    const later = await addId(fixedTerm('2027-06-01', '2027-12-31'))
    await paid(later, '2027-06')
    expect(await repo.removeMistaken('annika', flat, later)).toBe(false)
  })

  /** Deps whose first payment check misses a payment recorded right after. */
  function racing(tenancyId: string, month: string): TenancyDeps {
    const base = deps()
    let checked = false
    return {
      ...base,
      tenancies: {
        ...base.tenancies,
        paymentMonths: async (id) => {
          if (!checked) {
            checked = true
            await paid(tenancyId, month)
            return []
          }
          return base.tenancies.paymentMonths(id)
        },
      },
    }
  }

  test('a payment recorded during an ending is named as the reason', async () => {
    const id = await addId(aino)
    expect(
      await endTenancy(racing(id, '2027-01'), flat, id, tenantNotice),
    ).toEqual({ ok: false, reason: 'tenancy_has_payments_outside' })
  })

  test('a payment recorded during a correction is named as the reason', async () => {
    const id = await addId(aino)
    expect(
      await updateTenancy(racing(id, '2025-03'), flat, id, {
        ...aino,
        validFrom: '2025-04-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_payments_outside' })
  })
})

describe('Rent changes stay inside their tenancy', () => {
  async function ainoWithChange(changeFrom: string) {
    const id = await addId(aino, 89000)
    await tenancyRepository(db).setRent({
      actorId: 'annika',
      propertyId: flat,
      tenancyId: id,
      amount: 92000,
      from: changeFrom,
      latestStart: '2025-03-01',
    })
    return id
  }

  test('Ending before a rent change is refused', async () => {
    const id = await ainoWithChange('2027-03-01')
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2027-01-31',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_rent_after_end' })
    expect((await view()).tenancies[0]?.validTo).toBeNull()
    expect(await tenancyRents(id)).toHaveLength(2)
  })

  test('Ending after the latest rent change is allowed', async () => {
    const id = await ainoWithChange('2026-03-01')
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: true,
    })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-01', validTo: '2026-02-28', value: 89000 },
      { validFrom: '2026-03-01', validTo: null, value: 92000 },
    ])
  })

  test('Moving the start moves the first rent', async () => {
    const id = await addId(aino, 89000)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2025-03-15',
      }),
    ).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-15', validTo: null, value: 89000 },
    ])
  })

  test('A start after a rent change is refused', async () => {
    const id = await ainoWithChange('2026-03-01')
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2026-04-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_start_after_rent_change' })
    expect((await view()).tenancies[0]?.validFrom).toBe('2025-03-01')
    expect((await tenancyRents(id))[0]?.validFrom).toBe('2025-03-01')
  })

  test("a fixed term's end before a rent change is refused", async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'), 91000)
    await tenancyRepository(db).setRent({
      actorId: 'annika',
      propertyId: flat,
      tenancyId: id,
      amount: 93000,
      from: '2027-06-01',
      latestStart: '2027-01-01',
    })
    expect(
      await updateTenancy(
        deps(),
        flat,
        id,
        fixedTerm('2027-01-01', '2027-05-31'),
      ),
    ).toEqual({ ok: false, reason: 'tenancy_has_rent_after_end' })
  })

  describe('with one-off rents', () => {
    let id = ''
    const oneOff = (month: string) =>
      setTenancyRentException(deps(), flat, id, {
        month,
        amount: 0,
        note: null,
      })

    test('Ending before a one-off month is refused', async () => {
      id = await addId(aino, 89000)
      await oneOff('2027-02')
      expect(
        await endTenancy(deps(), flat, id, {
          noticeGivenBy: 'tenant',
          noticeDate: '2026-11-22',
          lastDay: '2027-01-31',
        }),
      ).toEqual({ ok: false, reason: 'tenancy_rent_exception_outside' })
      expect((await view()).tenancies[0]?.validTo).toBeNull()
      expect(await rentExceptions(id)).toHaveLength(1)
    })

    test('A last rent day inside a one-off month is allowed', async () => {
      id = await addId(aino, 89000)
      await oneOff('2027-01')
      expect(
        await endTenancy(deps(), flat, id, {
          noticeGivenBy: 'tenant',
          noticeDate: '2026-11-22',
          lastDay: '2027-01-14',
        }),
      ).toEqual({ ok: true })
      expect(await rentExceptions(id)).toHaveLength(1)
    })

    test('A start after a one-off month is refused', async () => {
      id = await addId(aino, 89000)
      await oneOff('2025-03')
      expect(
        await updateTenancy(deps(), flat, id, {
          ...aino,
          validFrom: '2025-04-01',
        }),
      ).toEqual({ ok: false, reason: 'tenancy_rent_exception_outside' })
      expect((await view()).tenancies[0]?.validFrom).toBe('2025-03-01')
    })

    test('correcting the end of a fixed term before a one-off month is refused', async () => {
      const term = await addId(fixedTerm('2027-01-01', '2027-12-31'), 90000)
      await setTenancyRentException(deps(), flat, term, {
        month: '2027-11',
        amount: 0,
        note: null,
      })
      expect(
        await updateTenancy(
          deps(),
          flat,
          term,
          fixedTerm('2027-01-01', '2027-10-31'),
        ),
      ).toEqual({ ok: false, reason: 'tenancy_rent_exception_outside' })
    })

    test('Removing a tenancy removes its one-off rents', async () => {
      const future = await addId(fixedTerm('2027-03-01', '2027-12-31'), 90000)
      await setTenancyRentException(deps(), flat, future, {
        month: '2027-05',
        amount: 0,
        note: null,
      })
      expect(await removeTenancy(deps(), flat, future)).toEqual({ ok: true })
      expect(await rentExceptions(future)).toEqual([])
    })
  })
})

/** A tenant fee through the server functions, with its amount periods. */
async function storeFee(
  tenancyId: string,
  kind: 'water' | 'parking' | 'sauna' | 'other',
  basis: 'fixed' | 'per_occupant',
  first: [number, string, string | null],
  ...later: [number, string, string | null][]
): Promise<string> {
  const added = await addTenantFee(deps(), flat, tenancyId, {
    kind,
    basis,
    description: kind === 'other' ? 'Pyykkitupa' : null,
    amount: first[0],
    from: first[1],
  })
  if (!added.ok) {
    throw new Error(added.reason)
  }
  for (const [amount, from] of later) {
    const set = await setTenantFee(deps(), flat, tenancyId, added.feeId, {
      amount,
      from,
    })
    if (!set.ok) {
      throw new Error(set.reason)
    }
  }
  return added.feeId
}

async function storeOccupants(
  tenancyId: string,
  persons: number,
  from: string,
  to: string | null,
) {
  await env.DB.prepare(
    'INSERT INTO tenancy_occupants (id, tenancy_id, persons, valid_from, valid_to) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), tenancyId, persons, from, to)
    .run()
}

const occupantsOf = async (id: string) =>
  (await tenancyRepository(db).occupantsFor([id]))[id] ?? []

const feesOf = async (id: string) =>
  (await tenancyRepository(db).feesFor([id]))[id] ?? []

describe('Occupants and fees of a new tenancy', () => {
  test('The occupants of a new tenancy', async () => {
    const result = await add(
      fixedTerm('2027-01-15', '2027-12-31'),
      89000,
      'annika',
      2,
    )
    if (!result.ok) {
      throw new Error(result.reason)
    }
    expect(await occupantsOf(result.tenancyId)).toEqual([
      { validFrom: '2027-01-15', validTo: null, value: 2 },
    ])
  })

  test('an earlier tenancy gets its occupants from its own start', async () => {
    await flatOwnedSince('2022-06-12')
    await addId(aino)
    const result = await createTenancy(deps(), flat, pekka, 82000, 3, {
      noticeGivenBy: 'tenant',
      noticeDate: '2025-01-20',
      lastDay: '2025-02-28',
    })
    if (!result.ok) {
      throw new Error(result.reason)
    }
    expect(await occupantsOf(result.tenancyId)).toEqual([
      { validFrom: '2023-06-01', validTo: null, value: 3 },
    ])
  })

  test('Correcting the tenants keeps the occupants', async () => {
    const id = await addId(aino)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        tenants: [...aino.tenants, tenantNamed('Mikko Lehtinen')],
      }),
    ).toEqual({ ok: true })
    expect((await view()).tenancies[0]?.tenants).toHaveLength(2)
    expect(await occupantsOf(id)).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 1 },
    ])
  })

  test('a refused tenancy stores no occupants', async () => {
    await addId(aino)
    expect((await add(fixedTerm('2026-01-01', '2026-12-31'))).ok).toBe(false)
    const row = await env.DB.prepare(
      'SELECT count(*) AS n FROM tenancy_occupants',
    ).first<{ n: number }>()
    expect(row?.n).toBe(1)
  })
})

describe('copying the previous fees', () => {
  describe('Occupants and fees of a new tenancy', () => {
    async function ainoEnding() {
      const id = await addId(aino)
      const water = await storeFee(id, 'water', 'per_occupant', [
        2200,
        '2025-03-01',
        null,
      ])
      const parking = await storeFee(id, 'parking', 'fixed', [
        1500,
        '2025-03-01',
        null,
      ])
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2026-12-31',
      })
      return { id, water, parking }
    }

    const mikko = fixedTerm('2027-01-01', '2027-12-31')

    test("The previous tenancy's fees are offered unchecked", async () => {
      const { water, parking } = await ainoEnding()
      const options = await getNewTenancyOptions(deps(), flat)
      expect(
        options.ok &&
          options.tenancies
            .flatMap((t) => t.fees)
            .map((f) => f.id)
            .sort(),
      ).toEqual([water, parking].sort())
    })

    test('A checked fee is copied to the new tenancy', async () => {
      const { water } = await ainoEnding()
      const result = await createTenancy(
        deps(),
        flat,
        mikko,
        89000,
        1,
        undefined,
        [water],
      )
      if (!result.ok) {
        throw new Error(result.reason)
      }
      expect(await feesOf(result.tenancyId)).toEqual([
        expect.objectContaining({
          kind: 'water',
          basis: 'per_occupant',
          amounts: [{ validFrom: '2027-01-01', validTo: null, value: 2200 }],
        }),
      ])
    })

    test('an unchecked fee is not copied and the previous tenancy keeps its own', async () => {
      const { id } = await ainoEnding()
      const result = await createTenancy(deps(), flat, mikko, 89000, 1)
      if (!result.ok) {
        throw new Error(result.reason)
      }
      expect(await feesOf(result.tenancyId)).toEqual([])
      expect(await feesOf(id)).toHaveLength(2)
    })

    test("a fee that isn't offered is refused and nothing is stored", async () => {
      await ainoEnding()
      expect(
        await createTenancy(deps(), flat, mikko, 89000, 1, undefined, ['nope']),
      ).toEqual({ ok: false, reason: 'tenant_fee_not_found' })
      expect((await view()).tenancies).toHaveLength(1)
    })

    test('a fee ended before the last day is not offered', async () => {
      const id = await addId(aino)
      const parking = await storeFee(
        id,
        'parking',
        'fixed',
        [1500, '2025-03-01', null],
        [0, '2026-06-01', null],
      )
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2026-12-31',
      })
      expect(
        await createTenancy(deps(), flat, mikko, 89000, 1, undefined, [
          parking,
        ]),
      ).toEqual({ ok: false, reason: 'tenant_fee_not_found' })
    })
  })
})

describe('Occupants and fees stay inside their tenancy', () => {
  test('Ending before a fee change is refused', async () => {
    const id = await addId(aino)
    await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2026-02-01', '2027-02-28'],
      [2000, '2027-03-01', null],
    )
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2027-01-31',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_changes_after_end' })
    expect((await view()).tenancies[0]?.validTo).toBeNull()
    expect(await feesOf(id)).toHaveLength(1)
  })

  test("A fee ended after the last day doesn't block ending", async () => {
    const id = await addId(aino)
    await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2026-02-01', null],
      [0, '2027-01-01', null],
    )
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: true,
    })
    expect((await view()).tenancies[0]?.validTo).toBe('2026-12-31')
    expect((await feesOf(id))[0]?.amounts).toEqual([
      { validFrom: '2026-02-01', validTo: '2026-12-31', value: 1500 },
      { validFrom: '2027-01-01', validTo: null, value: 0 },
    ])
  })

  test('Ending before an occupants change is refused', async () => {
    const id = await addId(aino)
    await env.DB.prepare(
      'UPDATE tenancy_occupants SET valid_to = ? WHERE tenancy_id = ?',
    )
      .bind('2027-02-28', id)
      .run()
    await storeOccupants(id, 2, '2027-03-01', null)
    expect(
      await endTenancy(deps(), flat, id, {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2027-01-31',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_has_changes_after_end' })
    expect(await occupantsOf(id)).toHaveLength(2)
  })

  test('Ending after the latest changes is allowed', async () => {
    const id = await addId(aino)
    await storeFee(id, 'parking', 'fixed', [1500, '2026-02-01', null])
    expect(await endTenancy(deps(), flat, id, tenantNotice)).toEqual({
      ok: true,
    })
  })

  test("a fixed term's end before a fee change is refused", async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    await storeFee(id, 'parking', 'fixed', [1500, '2027-06-01', null])
    expect(
      await updateTenancy(
        deps(),
        flat,
        id,
        fixedTerm('2027-01-01', '2027-05-31'),
      ),
    ).toEqual({ ok: false, reason: 'tenancy_has_changes_after_end' })
  })

  test('Moving the start moves the first occupants and fees', async () => {
    const id = await addId(aino)
    await storeFee(id, 'water', 'per_occupant', [2200, '2025-03-01', null])
    await storeFee(id, 'parking', 'fixed', [1500, '2026-02-01', null])
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2025-03-15',
      }),
    ).toEqual({ ok: true })
    expect(await occupantsOf(id)).toEqual([
      { validFrom: '2025-03-15', validTo: null, value: 1 },
    ])
    const fees = await feesOf(id)
    expect(fees.find((f) => f.kind === 'water')?.amounts[0]?.validFrom).toBe(
      '2025-03-15',
    )
    expect(fees.find((f) => f.kind === 'parking')?.amounts[0]?.validFrom).toBe(
      '2026-02-01',
    )
  })

  test('A start after an occupants change is refused', async () => {
    const id = await addId(aino)
    await env.DB.prepare(
      'UPDATE tenancy_occupants SET valid_to = ? WHERE tenancy_id = ?',
    )
      .bind('2026-08-31', id)
      .run()
    await storeOccupants(id, 2, '2026-09-01', null)
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2026-10-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_start_after_change' })
    expect((await view()).tenancies[0]?.validFrom).toBe('2025-03-01')
    expect((await occupantsOf(id))[0]?.validFrom).toBe('2025-03-01')
  })

  test('a start after a fee change is refused', async () => {
    const id = await addId(aino)
    await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2025-03-01', '2026-08-31'],
      [2000, '2026-09-01', null],
    )
    expect(
      await updateTenancy(deps(), flat, id, {
        ...aino,
        validFrom: '2026-10-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_start_after_change' })
  })

  test('Removing a tenancy removes its fees', async () => {
    const id = await addId(fixedTerm('2027-01-01', '2027-12-31'))
    await storeFee(id, 'parking', 'fixed', [1500, '2027-01-01', null])
    expect(await removeTenancy(deps(), flat, id)).toEqual({ ok: true })
    expect(await feesOf(id)).toEqual([])
    expect(await occupantsOf(id)).toEqual([])
    const rows = await env.DB.prepare(
      'SELECT (SELECT count(*) FROM tenant_fee_amounts) AS amounts',
    ).first<{ amounts: number }>()
    expect(rows?.amounts).toBe(0)
  })
})

describe('Changing the occupants', () => {
  test('A second occupant moves in', async () => {
    const id = await addId(aino)
    expect(
      await setTenancyOccupants(deps(), flat, id, {
        persons: 2,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: true })
    expect(await occupantsOf(id)).toEqual([
      { validFrom: '2025-03-01', validTo: '2026-11-30', value: 1 },
      { validFrom: '2026-12-01', validTo: null, value: 2 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.occupants_changed',
      propertyId: flat,
      tenancyId: id,
    })
  })

  test("Correcting the occupants on the tenancy's start", async () => {
    const id = await addId(aino)
    expect(
      await setTenancyOccupants(deps(), flat, id, {
        persons: 2,
        from: '2025-03-01',
      }),
    ).toEqual({ ok: true })
    expect(await occupantsOf(id)).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 2 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.occupants_corrected',
    })
  })

  test('Undoing an occupants change', async () => {
    const id = await addId(aino)
    await setTenancyOccupants(deps(), flat, id, {
      persons: 2,
      from: '2026-12-01',
    })
    expect(await undoTenancyOccupants(deps(), flat, id)).toEqual({ ok: true })
    expect(await occupantsOf(id)).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 1 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.occupants_change_undone',
    })
  })

  test("The only occupants period can't be undone", async () => {
    const id = await addId(aino)
    expect(await undoTenancyOccupants(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'occupants_nothing_to_undo',
    })
    expect(await occupantsOf(id)).toHaveLength(1)
  })

  test("A member can't change the occupants", async () => {
    const id = await addId(aino)
    expect(
      await setTenancyOccupants(deps('jussi'), flat, id, {
        persons: 2,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await undoTenancyOccupants(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await occupantsOf(id)).toHaveLength(1)
  })

  test('the date rules and the number are checked', async () => {
    const id = await addId(aino)
    await setTenancyOccupants(deps(), flat, id, {
      persons: 2,
      from: '2026-12-01',
    })
    const set = (persons: number, from: string) =>
      setTenancyOccupants(deps(), flat, id, { persons, from })
    expect(await set(3, '2026-12-15')).toMatchObject({
      reason: 'amount_date_not_month_start',
    })
    expect(await set(3, '2025-01-01')).toMatchObject({
      reason: 'rent_date_before_tenancy',
    })
    expect(await set(3, '2026-11-01')).toMatchObject({
      reason: 'amount_date_too_early',
    })
    expect(await set(0, '2027-01-01')).toMatchObject({
      reason: 'occupants_invalid',
    })
    expect(await set(21, '2027-01-01')).toMatchObject({
      reason: 'occupants_invalid',
    })
    expect(await occupantsOf(id)).toHaveLength(2)
  })

  test("another flat's tenancy is not found", async () => {
    const id = await addId(aino)
    await flatOwnedSince('2022-06-12')
    expect(
      await setTenancyOccupants(deps(), flat, id, {
        persons: 2,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
  })
})

describe('Adding a tenant fee', () => {
  const parking = {
    kind: 'parking',
    basis: 'fixed',
    description: null,
    amount: 1500,
    from: '2026-12-01',
  } as const

  test('Adding a parking fee', async () => {
    const id = await addId(aino)
    const result = await addTenantFee(deps(), flat, id, parking)
    expect(result.ok).toBe(true)
    expect(await feesOf(id)).toEqual([
      expect.objectContaining({
        kind: 'parking',
        basis: 'fixed',
        amounts: [{ validFrom: '2026-12-01', validTo: null, value: 1500 }],
      }),
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.fee_added',
      propertyId: flat,
      tenancyId: id,
    })
    expect(JSON.stringify(capture.lines.at(-1))).not.toMatch(
      /(?<![\w-])1500(?![\w-])/,
    )
  })

  test('Other fee with a description', async () => {
    const id = await addId(aino)
    expect(
      await addTenantFee(deps(), flat, id, {
        kind: 'other',
        basis: 'fixed',
        description: ' Pyykkitupa ',
        amount: 1000,
        from: '2026-12-01',
      }),
    ).toMatchObject({ ok: true })
    expect((await feesOf(id))[0]?.description).toBe('Pyykkitupa')
    const refused = await addTenantFee(deps(), flat, id, {
      kind: 'other',
      basis: 'fixed',
      description: '  ',
      amount: 1000,
      from: '2026-12-01',
    })
    expect(refused).toEqual({ ok: false, reason: 'description_required' })
    expect(await feesOf(id)).toHaveLength(1)
  })

  test('the description is stored only for the kind other', async () => {
    const id = await addId(aino)
    await addTenantFee(deps(), flat, id, {
      ...parking,
      description: 'ignored',
    })
    expect((await feesOf(id))[0]?.description).toBeNull()
  })

  test('A fee before the tenancy is refused', async () => {
    const id = await addId(aino)
    expect(
      await addTenantFee(deps(), flat, id, { ...parking, from: '2025-01-01' }),
    ).toEqual({ ok: false, reason: 'rent_date_before_tenancy' })
    expect(await feesOf(id)).toEqual([])
  })

  test('an amount out of range is refused', async () => {
    const id = await addId(aino)
    expect(
      await addTenantFee(deps(), flat, id, { ...parking, amount: 10_000_000 }),
    ).toEqual({ ok: false, reason: 'amount_invalid' })
  })

  test("A member can't add a tenant fee", async () => {
    const id = await addId(aino)
    expect(await addTenantFee(deps('jussi'), flat, id, parking)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await feesOf(id)).toEqual([])
  })
})

describe('Changing a tenant fee', () => {
  async function withParking() {
    const id = await addId(fixedTerm('2026-01-01', '2027-01-31'))
    const fee = await storeFee(id, 'parking', 'fixed', [
      1500,
      '2026-02-01',
      null,
    ])
    return { id, fee }
  }

  test('The tenant gives up the parking space', async () => {
    const { id, fee } = await withParking()
    expect(
      await setTenantFee(deps(), flat, id, fee, {
        amount: 0,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: true })
    expect((await feesOf(id))[0]?.amounts).toEqual([
      { validFrom: '2026-02-01', validTo: '2026-11-30', value: 1500 },
      { validFrom: '2026-12-01', validTo: null, value: 0 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.fee_amount_set',
      feeId: fee,
    })
  })

  test("the latest period's start corrects it", async () => {
    const { id, fee } = await withParking()
    await setTenantFee(deps(), flat, id, fee, {
      amount: 1800,
      from: '2026-02-01',
    })
    expect((await feesOf(id))[0]?.amounts).toEqual([
      { validFrom: '2026-02-01', validTo: null, value: 1800 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.fee_amount_corrected',
    })
  })

  test('A fee date after the tenancy is refused', async () => {
    const { id, fee } = await withParking()
    expect(
      await setTenantFee(deps(), flat, id, fee, {
        amount: 2000,
        from: '2027-02-01',
      }),
    ).toEqual({ ok: false, reason: 'rent_date_after_tenancy' })
  })

  test('a date before the latest period is refused', async () => {
    const { id, fee } = await withParking()
    expect(
      await setTenantFee(deps(), flat, id, fee, {
        amount: 2000,
        from: '2026-01-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_too_early' })
  })

  test("Another tenancy's fee is not found", async () => {
    const { id, fee } = await withParking()
    const other = await addId(fixedTerm('2027-06-01', '2027-12-31'))
    expect(
      await setTenantFee(deps(), flat, other, fee, {
        amount: 2000,
        from: '2027-06-01',
      }),
    ).toEqual({ ok: false, reason: 'tenant_fee_not_found' })
    await flatOwnedSince('2022-06-12')
    expect(
      await setTenantFee(deps(), flat, id, fee, {
        amount: 2000,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: false, reason: 'tenant_fee_not_found' })
    expect((await feesOf(id))[0]?.amounts).toEqual([
      { validFrom: '2026-02-01', validTo: null, value: 1500 },
    ])
  })

  test("A member can't change a tenant fee", async () => {
    const { id, fee } = await withParking()
    expect(
      await setTenantFee(deps('jussi'), flat, id, fee, {
        amount: 2000,
        from: '2026-12-01',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await feesOf(id))[0]?.amounts).toHaveLength(1)
  })
})

describe('Undoing a tenant fee change', () => {
  test("Undoing a fee's ending", async () => {
    const id = await addId(aino)
    const fee = await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2026-02-01', null],
      [0, '2027-01-01', null],
    )
    expect(await undoTenantFee(deps(), flat, id, fee)).toEqual({ ok: true })
    expect((await feesOf(id))[0]?.amounts).toEqual([
      { validFrom: '2026-02-01', validTo: null, value: 1500 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.fee_change_undone',
    })
  })

  test("Undoing a fee's only amount removes it", async () => {
    const id = await addId(aino)
    await storeFee(id, 'parking', 'fixed', [1500, '2026-02-01', null])
    const sauna = await storeFee(id, 'sauna', 'fixed', [
      1000,
      '2026-12-01',
      null,
    ])
    expect(await undoTenantFee(deps(), flat, id, sauna)).toEqual({ ok: true })
    expect((await feesOf(id)).map((f) => f.kind)).toEqual(['parking'])
    expect(capture.lines.at(-1)).toMatchObject({ event: 'tenancy.fee_removed' })
  })

  test("A member can't undo a tenant fee change", async () => {
    const id = await addId(aino)
    const fee = await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2026-02-01', null],
      [0, '2027-01-01', null],
    )
    expect(await undoTenantFee(deps('jussi'), flat, id, fee)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await feesOf(id))[0]?.amounts).toHaveLength(2)
  })

  test("another tenancy's fee is not found", async () => {
    const id = await addId(fixedTerm('2027-06-01', '2027-12-31'))
    expect(await undoTenantFee(deps(), flat, id, 'nope')).toEqual({
      ok: false,
      reason: 'tenant_fee_not_found',
    })
    const fee = await storeFee(id, 'parking', 'fixed', [
      1500,
      '2027-06-01',
      null,
    ])
    await flatOwnedSince('2022-06-12')
    expect(await undoTenantFee(deps(), flat, id, fee)).toEqual({
      ok: false,
      reason: 'tenant_fee_not_found',
    })
    expect(await feesOf(id)).toHaveLength(1)
  })
})

describe("Changing a tenancy's rent", () => {
  test('Raising the rent from March', async () => {
    const id = await addId(aino, 89000)
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 92000,
        from: '2027-03-01',
      }),
    ).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-01', validTo: '2027-02-28', value: 89000 },
      { validFrom: '2027-03-01', validTo: null, value: 92000 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_changed',
      propertyId: flat,
      tenancyId: id,
    })
    expect(JSON.stringify(capture.lines.at(-1))).not.toMatch(
      /(?<![\w-])92000(?![\w-])/,
    )
  })

  test("Correcting the first rent on the tenancy's start", async () => {
    const id = await addId(fixedTerm('2026-11-15', '2027-11-14'), 90000)
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 95000,
        from: '2026-11-15',
      }),
    ).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2026-11-15', validTo: null, value: 95000 },
    ])
    expect(capture.lines.at(-1)?.event).toBe('tenancy.rent_corrected')
  })

  test('A mid-month date other than the start is refused', async () => {
    const id = await addId(aino)
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 92000,
        from: '2027-03-15',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_not_month_start' })
  })

  test('A date before the tenancy is refused', async () => {
    const id = await addId(aino)
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 92000,
        from: '2025-01-01',
      }),
    ).toEqual({ ok: false, reason: 'rent_date_before_tenancy' })
  })

  test('A date after the tenancy is refused', async () => {
    const id = await addId(fixedTerm('2026-02-01', '2027-01-31'))
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 92000,
        from: '2027-02-01',
      }),
    ).toEqual({ ok: false, reason: 'rent_date_after_tenancy' })
    expect(await tenancyRents(id)).toHaveLength(1)
  })

  test('A rent date before the latest change is refused', async () => {
    const id = await addId(aino)
    await setTenancyRent(deps(), flat, id, {
      amount: 89000,
      from: '2026-03-01',
    })
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 92000,
        from: '2025-06-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_too_early' })
  })

  test('Filling the first months of a migrated tenancy', async () => {
    const id = await addId(aino, 89000)
    // As the migration leaves it: the flat's rent was set after the start.
    await env.DB.prepare(
      "UPDATE tenancy_rents SET valid_from = '2026-01-01' WHERE tenancy_id = ?",
    )
      .bind(id)
      .run()
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 85000,
        from: '2025-03-01',
      }),
    ).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-01', validTo: '2025-12-31', value: 85000 },
      { validFrom: '2026-01-01', validTo: null, value: 89000 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_changed',
      tenancyId: id,
    })
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 86000,
        from: '2025-06-01',
      }),
    ).toEqual({ ok: false, reason: 'amount_date_too_early' })
  })

  test('Correcting an earlier rent period', async () => {
    const id = await addId(aino, 85000)
    await setTenancyRent(deps(), flat, id, {
      amount: 89000,
      from: '2026-01-01',
    })
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 80000,
        from: '2025-03-01',
      }),
    ).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-01', validTo: '2025-12-31', value: 80000 },
      { validFrom: '2026-01-01', validTo: null, value: 89000 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_corrected',
      tenancyId: id,
    })
  })

  test("Another flat's tenancy is not found", async () => {
    const id = await addId(aino)
    const second = (
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress: 'Koivupolku 7 A 4',
          postcode: '33100',
          city: 'Tampere',
          roomCount: 1,
          floorArea: 310,
        },
        now,
        '2025-03-01',
      )
    ).id
    expect(
      await setTenancyRent(deps(), second, id, {
        amount: 92000,
        from: '2027-03-01',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
    expect(await tenancyRents(id)).toHaveLength(1)
  })

  test("A member can't change the rent", async () => {
    const id = await addId(aino)
    expect(
      await setTenancyRent(deps('jussi'), flat, id, {
        amount: 92000,
        from: '2027-03-01',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await tenancyRents(id)).toHaveLength(1)
  })
})

describe("Undoing a tenancy's rent change", () => {
  async function withIncrease() {
    const id = await addId(aino, 89000)
    await setTenancyRent(deps(), flat, id, {
      amount: 92000,
      from: '2027-03-01',
    })
    return id
  }

  test('Undoing a rent increase', async () => {
    const id = await withIncrease()
    expect(await undoTenancyRent(deps(), flat, id)).toEqual({ ok: true })
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_change_undone',
      tenancyId: id,
    })
  })

  test("The first rent can't be undone", async () => {
    const id = await addId(aino)
    expect(await undoTenancyRent(deps(), flat, id)).toEqual({
      ok: false,
      reason: 'amount_nothing_to_undo',
    })
    expect(await tenancyRents(id)).toHaveLength(1)
  })

  test("A member can't undo a rent change", async () => {
    const id = await withIncrease()
    expect(await undoTenancyRent(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await tenancyRents(id)).toHaveLength(2)
  })
})

const rentExceptions = async (id: string) =>
  (await tenancyRepository(db).rentExceptionsFor([id]))[id] ?? []

/** A flat of another owner, for what isn't the flat's. */
async function foreignTenancy() {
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
  const created = await createTenancy(deps(), otherFlat, aino, 89000, 1)
  if (!created.ok) {
    throw new Error(created.reason)
  }
  return { otherFlat, tenancyId: created.tenancyId }
}

describe('A one-off rent for a month', () => {
  const setOneOff = (
    id: string,
    month: string,
    amount: number,
    note: string | null = null,
    userId = 'annika',
  ) => setTenancyRentException(deps(userId), flat, id, { month, amount, note })

  test('A discount for one month', async () => {
    const id = await addId({ ...aino, validFrom: '2026-03-01' }, 89000)
    expect(await setOneOff(id, '2026-12', 60000, 'Remontti')).toEqual({
      ok: true,
    })
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_exception_set',
      propertyId: flat,
      tenancyId: id,
      month: '2026-12',
    })
    expect(JSON.stringify(capture.lines.at(-1))).not.toMatch(/Remontti|60000/)
    expect(await rentExceptions(id)).toEqual([
      {
        id: expect.any(String) as string,
        month: '2026-12',
        amount: 60000,
        note: 'Remontti',
      },
    ])
    // The rent periods are untouched.
    expect(await tenancyRents(id)).toEqual([
      { validFrom: '2026-03-01', validTo: null, value: 89000 },
    ])
  })

  test('A one-off rent before the latest rent change', async () => {
    const id = await addId(aino, 85000)
    await setTenancyRent(deps(), flat, id, {
      amount: 89000,
      from: '2026-03-01',
    })
    expect(await setOneOff(id, '2025-07', 0)).toEqual({ ok: true })
    expect((await rentExceptions(id))[0]).toMatchObject({
      month: '2025-07',
      amount: 0,
    })
    expect(await tenancyRents(id)).toHaveLength(2)
  })

  test("Setting a month's rent again replaces it", async () => {
    const id = await addId(aino, 89000)
    await setOneOff(id, '2026-12', 60000, 'Remontti')
    expect(await setOneOff(id, '2026-12', 70000)).toEqual({ ok: true })
    expect(await rentExceptions(id)).toEqual([
      {
        id: expect.any(String) as string,
        month: '2026-12',
        amount: 70000,
        note: null,
      },
    ])
  })

  test('A month outside the tenancy is refused', async () => {
    const id = await addId(aino, 89000)
    expect(await setOneOff(id, '2025-02', 0)).toEqual({
      ok: false,
      reason: 'month_exception_no_amount',
    })
    expect(await rentExceptions(id)).toEqual([])
  })

  test('a month after the tenancy ended is refused', async () => {
    const id = await addId(aino, 89000)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await setOneOff(id, '2027-02', 0)).toEqual({
      ok: false,
      reason: 'month_exception_no_amount',
    })
    // The last month, run on some of its days, is allowed.
    expect(await setOneOff(id, '2026-12', 0)).toEqual({ ok: true })
  })

  test('A month without a rent is refused', async () => {
    const id = await addId(aino, 89000)
    // The tenancy's only rent period starts later than its start month.
    await env.DB.prepare(
      'UPDATE tenancy_rents SET valid_from = ? WHERE tenancy_id = ?',
    )
      .bind('2026-01-01', id)
      .run()
    expect(await setOneOff(id, '2025-06', 0)).toEqual({
      ok: false,
      reason: 'month_exception_no_amount',
    })
    expect(await rentExceptions(id)).toEqual([])
  })

  test("The rent periods' own amount is refused", async () => {
    const id = await addId({ ...aino, validFrom: '2026-03-01' }, 89000)
    expect(await setOneOff(id, '2026-12', 89000)).toEqual({
      ok: false,
      reason: 'month_exception_same_amount',
    })
    expect(await rentExceptions(id)).toEqual([])
  })

  test("Another flat's tenancy is not found for a one-off rent", async () => {
    const { tenancyId } = await foreignTenancy()
    expect(await setOneOff(tenancyId, '2026-12', 0)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
    expect(await rentExceptions(tenancyId)).toEqual([])
  })

  test("A member can't set a one-off rent", async () => {
    const id = await addId(aino, 89000)
    expect(await setOneOff(id, '2026-12', 0, null, 'jussi')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await rentExceptions(id)).toEqual([])
  })
})

describe('Removing a one-off rent', () => {
  let id = ''
  const idOf = async () => (await rentExceptions(id))[0]?.id ?? ''

  beforeEach(async () => {
    id = await addId({ ...aino, validFrom: '2026-03-01' }, 89000)
    await setTenancyRentException(deps(), flat, id, {
      month: '2026-12',
      amount: 60000,
      note: null,
    })
  })

  test('Removing a discount', async () => {
    expect(
      await removeTenancyRentException(deps(), flat, id, await idOf()),
    ).toEqual({ ok: true })
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'tenancy.rent_exception_removed',
      propertyId: flat,
      tenancyId: id,
      month: '2026-12',
    })
    expect(await rentExceptions(id)).toEqual([])
  })

  test("Another flat's one-off rent is not found", async () => {
    const { otherFlat, tenancyId } = await foreignTenancy()
    const exceptionId = await idOf()
    expect(
      await removeTenancyRentException(
        deps(),
        otherFlat,
        tenancyId,
        exceptionId,
      ),
    ).toEqual({ ok: false, reason: 'month_exception_not_found' })
    // Nor through the other flat's tenancy with this flat's id.
    expect(
      await removeTenancyRentException(deps(), flat, tenancyId, exceptionId),
    ).toEqual({ ok: false, reason: 'month_exception_not_found' })
    expect(await rentExceptions(id)).toHaveLength(1)
  })

  test("A member can't remove a one-off rent", async () => {
    expect(
      await removeTenancyRentException(deps('jussi'), flat, id, await idOf()),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await rentExceptions(id)).toHaveLength(1)
  })
})

describe("Recording a flat's changes", () => {
  test('A corrected ending is recorded', async () => {
    const id = await addId(aino)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(
      await correctTenancyEnding(deps(), flat, id, {
        ...tenantNotice,
        lastDay: '2026-12-15',
      }),
    ).toEqual({ ok: true })
    expect((await recordedChanges(flat)).at(-1)).toEqual([
      'tenancy.ending_corrected',
      id,
      'annika',
    ])
    const line = capture.lines.find(
      (l) => l.event === 'tenancy.ending_corrected',
    )
    expect(line).toMatchObject({ tenancyId: id })
    expect(JSON.stringify(line)).not.toContain('2026-12-15')
  })

  test('Marking a contract made is recorded', async () => {
    const id = await addId({ ...aino, contractMade: null })
    expect(await markContractMade(deps(), flat, id, '2026-11-20')).toEqual({
      ok: true,
    })
    expect((await recordedChanges(flat)).at(-1)).toEqual([
      'tenancy.contract_made',
      id,
      'annika',
    ])
    const line = capture.lines.find((l) => l.event === 'tenancy.contract_made')
    expect(JSON.stringify(line)).not.toContain('2026-11-20')
  })

  test('a tenant added, its rent changed and its ending are recorded with the tenancy as subject', async () => {
    const id = await addId(aino)
    await setTenancyRent(deps(), flat, id, {
      amount: 91000,
      from: '2026-12-01',
    })
    await endTenancy(deps(), flat, id, tenantNotice)
    await cancelTenancyEnding(deps(), flat, id)

    expect(await recordedChanges(flat)).toEqual([
      ['tenancy.created', id, 'annika'],
      ['tenancy.rent_changed', id, 'annika'],
      ['tenancy.ended', id, 'annika'],
      ['tenancy.ending_cancelled', id, 'annika'],
    ])
  })

  test("the heaviest saves stay within D1's 50 queries an invocation with the record", async () => {
    // Every statement the app prepares counts, in a batch or not.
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
    const counted: TenancyDeps = {
      ...deps(),
      tenancies: tenancyRepository(countedDb),
      depositReturns: depositReturnRepository(countedDb),
      documents: documentRepository(countedDb),
      properties: propertyRepository(countedDb),
      ownership: ownershipRepository(countedDb),
      amounts: recurringAmountRepository(countedDb),
      sharing: sharingRepository(countedDb),
      changes: changeRepository(countedDb),
      notify: ignoreChangeNotifications,
    }
    const id = await addId(aino)
    const measured: Record<string, number> = {}
    const measure = async (name: string, run: () => Promise<unknown>) => {
      queries = 0
      await run()
      measured[name] = queries
    }

    await measure('end', () => endTenancy(counted, flat, id, tenantNotice))
    await measure('cancel the ending', () =>
      cancelTenancyEnding(counted, flat, id),
    )
    await endTenancy(counted, flat, id, tenantNotice)
    await measure('create', () =>
      createTenancy(
        counted,
        flat,
        fixedTerm('2027-01-01', '2027-12-31'),
        91000,
        2,
      ),
    )

    expect(Object.keys(measured)).toHaveLength(3)
    for (const count of Object.values(measured)) {
      expect(count).toBeLessThanOrEqual(49)
    }
    // Every save recorded its change: the tenant, the ending, its
    // cancelling, the ending again and the new tenant.
    expect(await recordedChanges(flat)).toHaveLength(5)
  })
})

describe('Correcting an ending', () => {
  /** Aino's tenancy, ended on 31.12.2026 with the tenant's notice. */
  async function endedAino(fields: Partial<TenancyFields> = {}) {
    const id = await addId({ ...aino, ...fields })
    const ended = await endTenancy(deps(), flat, id, tenantNotice)
    if (!ended.ok) {
      throw new Error(ended.reason)
    }
    return id
  }
  const lastDayOf = async (id: string) =>
    (await view()).tenancies.find((t) => t.id === id)?.validTo
  const correct = (lastDay: string, userId = 'annika', id = '') =>
    correctTenancyEnding(deps(userId), flat, id, {
      ...tenantNotice,
      lastDay,
    })

  test("A corrected ending can't overlap the next tenancy", async () => {
    const id = await endedAino()
    await addId({
      ...fixedTerm('2027-01-15', '2027-12-31'),
      contractMade: '2026-11-20',
    })
    now = new Date(Date.UTC(2027, 0, 10, 10, 0, 0))
    expect(await correct('2027-01-15', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_overlaps',
    })
    expect(await correct('2027-01-14', 'annika', id)).toEqual({ ok: true })
    expect(await lastDayOf(id)).toBe('2027-01-14')
  })

  test("A correction follows the landlord's notice period", async () => {
    const id = await addId(aino)
    const landlord = {
      noticeGivenBy: 'landlord' as const,
      noticeDate: '2026-11-22',
    }
    expect(
      await endTenancy(deps(), flat, id, {
        ...landlord,
        lastDay: '2027-05-31',
      }),
    ).toEqual({ ok: true })
    expect(
      await correctTenancyEnding(deps(), flat, id, {
        ...landlord,
        lastDay: '2027-04-30',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_end_before_notice_period' })
    expect(await lastDayOf(id)).toBe('2027-05-31')
  })

  test('A month with payments stays inside a corrected ending', async () => {
    const id = await addId(aino)
    await paid(id, '2026-12')
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await correct('2026-11-30', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_has_payments_outside',
    })
    expect(await lastDayOf(id)).toBe('2026-12-31')
  })

  test('A fee change stays inside a corrected ending', async () => {
    const id = await addId(aino)
    await storeFee(
      id,
      'parking',
      'fixed',
      [1500, '2026-02-01', null],
      [2000, '2026-12-01', null],
    )
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await correct('2026-11-30', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_has_changes_after_end',
    })
    expect(await lastDayOf(id)).toBe('2026-12-31')
  })

  test('A corrected ending stays before the deposit return', async () => {
    const id = await endedAino({ deposit: 178000 })
    now = new Date(Date.UTC(2027, 0, 10, 10, 0, 0))
    const returned = await depositReturnRepository(db).record(
      'annika',
      flat,
      id,
      { returnedOn: '2027-01-05', rentKept: 0, damageKept: 0, note: null },
      [],
      now,
    )
    expect(returned).not.toBeNull()
    expect(await correct('2027-01-06', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_has_deposit_return',
    })
    expect(await correct('2027-01-05', 'annika', id)).toEqual({ ok: true })
  })

  test('A tenancy without an ending has nothing to correct', async () => {
    const id = await addId(aino)
    expect(await correct('2026-12-31', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_not_ending',
    })
    expect(await lastDayOf(id)).toBeNull()
  })

  test("A member can't correct an ending", async () => {
    const id = await endedAino()
    expect(await correct('2026-12-15', 'jussi', id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await lastDayOf(id)).toBe('2026-12-31')
  })

  test('who gave notice and when are corrected with the last day kept', async () => {
    const id = await endedAino()
    expect(
      await correctTenancyEnding(deps(), flat, id, {
        noticeGivenBy: 'agreed',
        noticeDate: '2026-11-20',
        lastDay: '2026-12-31',
      }),
    ).toEqual({ ok: true })
    expect((await view()).tenancies[0]).toMatchObject({
      validTo: '2026-12-31',
      noticeGivenBy: 'agreed',
      noticeDate: '2026-11-20',
    })
  })

  test('a last day moved past today makes the tenancy run again', async () => {
    const id = await endedAino()
    now = new Date(Date.UTC(2027, 0, 10, 10, 0, 0))
    expect(await correct('2027-01-31', 'annika', id)).toEqual({ ok: true })
    expect(await cancelTenancyEnding(deps(), flat, id)).toEqual({ ok: true })
  })

  test('an ending changed meanwhile is not called an overlap', async () => {
    const id = await endedAino()
    const tenancies = tenancyRepository(db)
    let reads = 0
    // The first read sees the ending as it was before another save
    // corrected it.
    const stale = {
      ...tenancies,
      forProperty: async (propertyId: string) => {
        const read = await tenancies.forProperty(propertyId)
        reads += 1
        if (reads === 1) {
          await tenancies.correctEnding(
            'annika',
            flat,
            id,
            { ...tenantNotice, lastDay: '2026-12-20' },
            { validFrom: aino.validFrom, validTo: '2026-12-31' },
            now,
          )
        }
        return read
      },
    }
    expect(
      await correctTenancyEnding({ ...deps(), tenancies: stale }, flat, id, {
        ...tenantNotice,
        lastDay: '2026-12-15',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
    expect(await lastDayOf(id)).toBe('2026-12-20')
  })

  test("another flat's tenancy is not found", async () => {
    const id = await endedAino()
    await flatOwnedSince('2025-03-01')
    expect(await correct('2026-12-15', 'annika', id)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
  })
})

describe('correctEnding', () => {
  const ending = {
    noticeGivenBy: 'tenant' as const,
    noticeDate: '2026-11-22',
    lastDay: '2026-12-15',
  }
  const correctIn = (id: string, expectedValidTo: string, userId = 'annika') =>
    tenancyRepository(db).correctEnding(
      userId,
      flat,
      id,
      ending,
      { validFrom: aino.validFrom, validTo: expectedValidTo },
      now,
    )

  test('writes only an ending still as it was read', async () => {
    const id = await addId(aino)
    expect(await correctIn(id, '2026-12-31')).toBe(false)
    await endTenancy(deps(), flat, id, tenantNotice)
    expect(await correctIn(id, '2027-01-31')).toBe(false)
    expect(await correctIn(id, '2026-12-31', 'jussi')).toBe(false)
    expect(await correctIn(id, '2026-12-31')).toBe(true)
    expect((await view()).tenancies[0]?.validTo).toBe('2026-12-15')
  })

  test('refuses an overlap and payments outside the new last day', async () => {
    const id = await addId(aino)
    await paid(id, '2026-12')
    await endTenancy(deps(), flat, id, {
      ...tenantNotice,
      lastDay: '2026-12-31',
    })
    expect(
      await tenancyRepository(db).correctEnding(
        'annika',
        flat,
        id,
        { ...ending, lastDay: '2026-11-30' },
        { validFrom: aino.validFrom, validTo: '2026-12-31' },
        now,
      ),
    ).toBe(false)
    await addId({
      ...fixedTerm('2027-01-15', '2027-12-31'),
      contractMade: '2026-11-20',
    })
    expect(
      await tenancyRepository(db).correctEnding(
        'annika',
        flat,
        id,
        { ...ending, lastDay: '2027-01-20' },
        { validFrom: aino.validFrom, validTo: '2026-12-31' },
        now,
      ),
    ).toBe(false)
    expect((await view()).tenancies.find((t) => t.id === id)?.validTo).toBe(
      '2026-12-31',
    )
  })
})

describe('Pointing to the charges after adding a tenant', () => {
  test('A flat without charges has never had one', async () => {
    await addId(aino)
    expect((await view()).neverHadCharges).toBe(true)
  })

  test('A flat with a maintenance charge has had one', async () => {
    await addId(aino)
    await recurringAmountRepository(db).setAmount({
      propertyId: flat,
      actorId: 'annika',
      kind: 'maintenance_charge',
      amount: 21400,
      from: '2026-01-01',
      latestStart: null,
    })
    expect((await view()).neverHadCharges).toBe(false)
  })

  test('A flat with a financing charge alone has had one', async () => {
    await addId(aino)
    await recurringAmountRepository(db).addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: crypto.randomUUID(),
      name: 'Putkiremontti',
      amount: 8600,
      from: '2025-03-01',
    })
    expect((await view()).neverHadCharges).toBe(false)
  })
})

describe('The index figure an increase used', () => {
  const kept = [
    { month: '2026-10-01', figure: 2412 },
    { month: '2026-11-01', figure: 2409 },
  ]

  beforeEach(() => {
    indexFigures = kept
  })

  test('A raise from the suggestion stores its figure', async () => {
    const id = await addId(aino, 90000)
    expect(
      await setTenancyRent(deps(), flat, id, {
        amount: 95000,
        from: '2027-01-01',
        indexMonth: '2026-11',
      }),
    ).toEqual({ ok: true })
    expect((await tenancyRents(id)).at(-1)).toMatchObject({
      validFrom: '2027-01-01',
      value: 95000,
      indexMonth: '2026-11-01',
      indexFigure: 2409,
    })
  })

  test('A correction stores no figure', async () => {
    const id = await addId({ ...aino, validFrom: '2026-03-01' }, 85000)
    await setTenancyRent(deps(), flat, id, {
      amount: 90000,
      from: '2026-03-01',
      indexMonth: '2026-11',
    })
    const latest = (await tenancyRents(id)).at(-1)
    expect(latest).toMatchObject({ validFrom: '2026-03-01', value: 90000 })
    expect(latest?.indexFigure).toBeUndefined()
  })

  test('A correction keeps the figure already stored', async () => {
    const id = await addId(aino, 90000)
    await setTenancyRent(deps(), flat, id, {
      amount: 95000,
      from: '2027-01-01',
      indexMonth: '2026-11',
    })
    await setTenancyRent(deps(), flat, id, {
      amount: 94000,
      from: '2027-01-01',
      indexMonth: '2026-10',
    })
    expect((await tenancyRents(id)).at(-1)).toMatchObject({
      validFrom: '2027-01-01',
      value: 94000,
      indexMonth: '2026-11-01',
      indexFigure: 2409,
    })
  })

  test('a rent saved without the suggestion stores none', async () => {
    const id = await addId(aino, 90000)
    await setTenancyRent(deps(), flat, id, {
      amount: 95000,
      from: '2027-01-01',
    })
    expect((await tenancyRents(id)).at(-1)?.indexMonth).toBeUndefined()
  })

  test('a month that is not kept stores none', async () => {
    const id = await addId(aino, 90000)
    await setTenancyRent(deps(), flat, id, {
      amount: 95000,
      from: '2027-01-01',
      indexMonth: '2030-01',
    })
    expect((await tenancyRents(id)).at(-1)?.indexMonth).toBeUndefined()
  })

  test('Undoing removes the figure', async () => {
    const id = await addId(aino, 90000)
    await setTenancyRent(deps(), flat, id, {
      amount: 95000,
      from: '2027-01-01',
      indexMonth: '2026-11',
    })
    expect(await undoTenancyRent(deps(), flat, id)).toEqual({ ok: true })
    const rents = await tenancyRents(id)
    expect(rents).toHaveLength(1)
    expect(rents[0]?.indexMonth).toBeUndefined()
    const { results } = await env.DB.prepare(
      'SELECT index_month FROM tenancy_rents WHERE tenancy_id = ? AND index_month IS NOT NULL',
    )
      .bind(id)
      .all()
    expect(results).toEqual([])
  })
})
