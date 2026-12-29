import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  getRentInvoiceCard,
  getRentInvoiceData,
  setRentAccount,
  type RentInvoiceDeps,
} from './rent-invoices.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 10, 10, 0, 0))
let capture = createCaptureLogger()
let bases: string[] = []
let flat = ''
let rantatie = ''
let ainoId = ''
let pekkaId = ''

function deps(userId = 'annika'): RentInvoiceDeps {
  return {
    userId,
    tenancies: tenancyRepository(db),
    sharing: sharingRepository(db),
    properties: propertyRepository(db),
    plans: planRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
    randomBase: () => bases.shift() ?? '99999999',
  }
}

const ACCOUNT = { iban: 'FI2112345600000785', holder: 'Annika Laine' }

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended',
  contractMade: '2026-01-10',
  validFrom: '2026-02-01',
  termEnd: null,
  dueDay: 5,
}
const pekka: TenancyFields = {
  ...aino,
  tenants: [tenantNamed('Pekka Virtanen')],
  contractMade: '2024-01-10',
  validFrom: '2024-02-01',
}

const address = (streetAddress: string, postcode: string, city: string) => ({
  streetAddress,
  postcode,
  city,
  roomCount: 2 as const,
  floorArea: 485,
})

async function addMember(
  userId: string,
  propertyId: string,
  recording: boolean,
) {
  await env.DB.prepare(
    'INSERT INTO property_access (property_id, user_id, role, recording_granted_at, created_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(
      propertyId,
      userId,
      'member',
      recording ? now.getTime() : null,
      now.getTime(),
    )
    .run()
}

async function addTenancy(
  propertyId: string,
  fields: TenancyFields,
  rent: number,
  occupants = 1,
  actorId = 'annika',
) {
  const result = await tenancyRepository(db).createWithRent(
    actorId,
    propertyId,
    fields,
    rent,
    now,
    undefined,
    occupants,
  )
  if (result.outcome !== 'created') {
    throw new Error('the tenancy was not made')
  }
  return result.id
}

async function changes() {
  const { results } = await env.DB.prepare(
    'SELECT property_id, actor_id, kind, subject_id FROM property_changes',
  ).all<{
    property_id: string
    actor_id: string
    kind: string
    subject_id: string
  }>()
  return results
}

beforeEach(async () => {
  capture = createCaptureLogger()
  bases = []
  await emptyTables(
    'property_changes',
    'rent_payments',
    'tenancies',
    'recurring_amounts',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  for (const name of ['annika', 'jussi', 'matti', 'pekka']) {
    await addTestUser(name)
  }
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create(
      'annika',
      address('Kuusikuja 3 B 12', '00100', 'Helsinki'),
      now,
      '2024-01-01',
    )
  ).id
  rantatie = (
    await propertyRepository(db).create(
      'pekka',
      address('Rantatie 15 C 21', '33100', 'Tampere'),
      now,
      '2024-01-01',
    )
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'owner', ?)",
  )
    .bind(flat, now.getTime())
    .run()
  await addMember('matti', flat, false)
  pekkaId = await addTenancy(flat, pekka, 85000)
  await tenancyRepository(db).end(
    'annika',
    flat,
    pekkaId,
    {
      noticeGivenBy: 'tenant',
      noticeDate: '2026-01-05',
      lastDay: '2026-01-31',
    },
    now,
  )
  ainoId = await addTenancy(flat, aino, 89000, 2)
})

describe("Setting a tenancy's rent account", () => {
  test('Setting the account', async () => {
    bases = ['48203915']
    expect(await setRentAccount(deps(), flat, ainoId, ACCOUNT)).toEqual({
      ok: true,
    })
    expect(await tenancyRepository(db).rentAccount(ainoId)).toEqual({
      ...ACCOUNT,
      reference: '482039152',
    })
    const line = capture.lines.find(
      (l) => l.event === 'tenancy.rent_account_set',
    )
    expect(line).toMatchObject({ tenancyId: ainoId })
    const text = JSON.stringify(capture.lines)
    expect(text).not.toContain('FI2112345600000785')
    expect(text).not.toContain('Annika Laine')
    expect(text).not.toContain('482039152')
  })

  test("A member can't set the account", async () => {
    for (const userId of ['matti']) {
      expect(await setRentAccount(deps(userId), flat, ainoId, ACCOUNT)).toEqual(
        {
          ok: false,
          reason: 'sharing_owner_only',
        },
      )
    }
    await addMember('pekka', flat, true)
    expect(await setRentAccount(deps('pekka'), flat, ainoId, ACCOUNT)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await tenancyRepository(db).rentAccount(ainoId)).toBeNull()
  })

  test("Changing the account keeps the other tenancy's", async () => {
    bases = ['48203915', '12345678']
    await setRentAccount(deps(), flat, pekkaId, ACCOUNT)
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    await setRentAccount(deps(), flat, ainoId, {
      iban: 'FI4950009420028730',
      holder: 'Jussi Virtanen',
    })
    expect(await tenancyRepository(db).rentAccount(pekkaId)).toMatchObject(
      ACCOUNT,
    )
  })

  test('a tenancy of another flat is not found', async () => {
    expect(await setRentAccount(deps(), flat, 'nope', ACCOUNT)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
    expect(await setRentAccount(deps(), 'nope', ainoId, ACCOUNT)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe("A tenancy's reference number", () => {
  test('A reference in use is drawn again', async () => {
    bases = ['48203915', '48203915', '12345678']
    await setRentAccount(deps(), flat, pekkaId, ACCOUNT)
    expect(await setRentAccount(deps(), flat, ainoId, ACCOUNT)).toEqual({
      ok: true,
    })
    expect((await tenancyRepository(db).rentAccount(ainoId))?.reference).toBe(
      '123456780',
    )
  })

  test('The reference stays when the account changes', async () => {
    bases = ['48203915', '12345678']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    await setRentAccount(deps(), flat, ainoId, {
      iban: 'FI4950009420028730',
      holder: 'Annika Laine',
    })
    expect(await tenancyRepository(db).rentAccount(ainoId)).toMatchObject({
      iban: 'FI4950009420028730',
      reference: '482039152',
    })
  })

  test('many collisions in a row are a failure, not a loop', async () => {
    bases = Array.from({ length: 6 }, () => '48203915')
    await setRentAccount(deps(), flat, pekkaId, ACCOUNT)
    await expect(
      setRentAccount(deps(), flat, ainoId, ACCOUNT),
    ).rejects.toThrow()
  })
})

describe('Rent invoices come with Kotivalo Plus', () => {
  test('The server refuses a flat without Plus', async () => {
    const tenancyId = await addTenancy(
      rantatie,
      { ...aino, tenants: [tenantNamed('Liisa Niemi')] },
      70000,
      1,
      'pekka',
    )
    const refused = { ok: false, reason: 'rent_invoice_no_plus' }
    expect(
      await setRentAccount(deps('pekka'), rantatie, tenancyId, ACCOUNT),
    ).toEqual(refused)
    expect(
      await getRentInvoiceData(deps('pekka'), rantatie, tenancyId),
    ).toEqual(refused)
    expect(await tenancyRepository(db).rentAccount(tenancyId)).toBeNull()
  })

  test("A co-owner's Plus opens the card", async () => {
    const card = await getRentInvoiceCard(deps('jussi'), flat)
    expect(card).toMatchObject({
      ok: true,
      card: { covered: true, canEdit: true, canDownload: true },
    })
  })

  test('The account returns with Plus', async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    await removePlus('annika')
    expect(await getRentInvoiceCard(deps(), flat)).toEqual({
      ok: true,
      card: {
        tenancyId: ainoId,
        covered: false,
        canEdit: false,
        canDownload: false,
        account: null,
        latest: null,
      },
    })
    await grantPlus('annika')
    expect(await getRentInvoiceCard(deps(), flat)).toMatchObject({
      card: {
        covered: true,
        account: { reference: '482039152' },
      },
    })
  })
})

describe('The rent invoice card on the tenancy page', () => {
  test("The card without an account starts from the flat's latest account", async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, pekkaId, ACCOUNT)
    const card = await getRentInvoiceCard(deps(), flat)
    expect(card).toMatchObject({
      card: { tenancyId: ainoId, account: null, latest: ACCOUNT },
    })
  })

  test('A member without recording rights only sees', async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    expect(await getRentInvoiceCard(deps('matti'), flat)).toMatchObject({
      card: {
        canEdit: false,
        canDownload: false,
        account: { reference: '482039152' },
        latest: null,
      },
    })
  })

  test("A member with recording rights downloads but doesn't edit", async () => {
    await addMember('pekka', flat, true)
    expect(await getRentInvoiceCard(deps('pekka'), flat)).toMatchObject({
      card: { canEdit: false, canDownload: true },
    })
  })

  test('A vacant flat has no card', async () => {
    await tenancyRepository(db).end(
      'annika',
      flat,
      ainoId,
      {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-12-01',
        lastDay: '2026-12-31',
      },
      now,
    )
    expect(await getRentInvoiceCard(deps(), flat)).toEqual({
      ok: true,
      card: null,
    })
  })

  test('a user without access is refused', async () => {
    expect(await getRentInvoiceCard(deps('pekka'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('Downloading a rent invoice', () => {
  test('the data has the months with their parts and due dates', async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    const data = await getRentInvoiceData(deps(), flat, ainoId)
    if (!data.ok) {
      throw new Error(data.reason)
    }
    expect(data).toMatchObject({
      today: '2027-01-10',
      tenants: [{ firstName: 'Aino', lastName: 'Koski' }],
      address: {
        streetAddress: 'Kuusikuja 3 B 12',
        postcode: '00100',
        city: 'Helsinki',
      },
      payee: ACCOUNT,
      reference: '482039152',
    })
    // From the start, February 2026, to twelve months after January 2027.
    expect(data.months[0]).toMatchObject({
      month: '2026-02',
      dueDate: '2026-02-05',
      total: 89000,
      parts: [
        {
          type: 'rent',
          perMonth: 89000,
          oneOff: false,
          days: null,
          amount: 89000,
        },
      ],
    })
    expect(data.months.at(-1)?.month).toBe('2028-01')
    expect(data.months).toHaveLength(24)
  })

  test('The parts carry the price and the days of the first month', async () => {
    const otherFlat = (
      await propertyRepository(db).create(
        'annika',
        address('Rantatie 3', '33100', 'Tampere'),
        now,
        '2024-01-01',
      )
    ).id
    const sari = await addTenancy(
      otherFlat,
      {
        ...aino,
        tenants: [tenantNamed('Sari Mäki')],
        contractMade: '2027-01-20',
        validFrom: '2027-02-16',
      },
      90000,
    )
    bases = ['48203915']
    await setRentAccount(deps(), otherFlat, sari, ACCOUNT)
    const data = await getRentInvoiceData(deps(), otherFlat, sari)
    if (!data.ok) {
      throw new Error(data.reason)
    }
    // 13 of the 28 days of February 2027: 90000 × 13 ÷ 28 = 41786.
    expect(data.months[0]).toMatchObject({
      month: '2027-02',
      dueDate: '2027-02-16',
      total: 41786,
      parts: [
        {
          type: 'rent',
          perMonth: 90000,
          oneOff: false,
          days: { runs: 13, of: 28 },
          amount: 41786,
        },
      ],
    })
    expect(data.months[1]?.parts[0]).toMatchObject({
      perMonth: 90000,
      days: null,
      amount: 90000,
    })
  })

  test('The months end with a fixed term', async () => {
    const otherFlat = (
      await propertyRepository(db).create(
        'annika',
        address('Rantatie 3', '33100', 'Tampere'),
        now,
        '2024-01-01',
      )
    ).id
    const mikko = await addTenancy(
      otherFlat,
      {
        ...aino,
        tenants: [tenantNamed('Mikko Lehtinen')],
        contractType: 'fixed_term',
        contractMade: '2026-08-20',
        validFrom: '2026-09-01',
        termEnd: '2027-05-31',
      },
      75000,
    )
    bases = ['48203915']
    await setRentAccount(deps(), otherFlat, mikko, ACCOUNT)
    const data = await getRentInvoiceData(deps(), otherFlat, mikko)
    if (!data.ok) {
      throw new Error(data.reason)
    }
    expect([data.months[0]?.month, data.months.at(-1)?.month]).toEqual([
      '2026-09',
      '2027-05',
    ])
  })

  test('a member without recording rights is refused the data', async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    expect(await getRentInvoiceData(deps('matti'), flat, ainoId)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
  })

  test('a tenancy without an account has no data', async () => {
    expect(await getRentInvoiceData(deps(), flat, ainoId)).toEqual({
      ok: false,
      reason: 'rent_account_missing',
    })
  })
})

describe("Recording a flat's changes", () => {
  test('Setting a rent account is recorded', async () => {
    bases = ['48203915']
    await setRentAccount(deps(), flat, ainoId, ACCOUNT)
    const [change] = await changes()
    expect(change).toEqual({
      property_id: flat,
      actor_id: 'annika',
      kind: 'tenancy.rent_account_set',
      subject_id: ainoId,
    })
    expect(JSON.stringify(await changes())).not.toContain('FI21')
  })
})
