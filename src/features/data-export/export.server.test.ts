import { env } from 'cloudflare:workers'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { userRepository } from '#/features/authentication/user.repository.server'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import type { ProviderSubscription } from '#/server/billing/billing'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { exportFiles } from './export-files'
import { buildingInfoRepository } from '#/features/building-info/building-info.repository.server'
import { loadExportData, type ExportDeps } from './export.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 30 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 30, 10, 0, 0))

function deps(userId = 'annika', database = db): ExportDeps {
  return {
    userId,
    users: userRepository(database),
    pushSubscriptions: pushSubscriptionRepository(database),
    changes: changeRepository(database),
    plans: planRepository(database),
    subscriptions: billingRepository(database),
    properties: propertyRepository(database),
    ownership: ownershipRepository(database),
    tenancies: tenancyRepository(database),
    increaseTerms: rentIncreaseTermsRepository(database),
    payments: rentPaymentRepository(database),
    depositReturns: depositReturnRepository(database),
    transactions: transactionRepository(database),
    amounts: recurringAmountRepository(database),
    usageCharges: usageChargeRepository(database),
    documents: documentRepository(database),
    buildingInfo: buildingInfoRepository(database),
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

  contractType: 'fixed_term',
  contractMade: '2025-03-15',
  validFrom: '2025-03-15',
  termEnd: '2026-12-14',
  dueDay: 5,
}

const insurance = (date: string) => ({
  type: 'expense' as const,
  category: 'insurance' as const,
  amount: 18600,
  date,
  note: null,
  improvementDeduction: null,
})

const pdf = (name: string) => ({
  key: `receipts/${name}`,
  contentType: 'application/pdf',
  size: 100,
  filename: name,
})

const addAccess = (propertyId: string, userId: string, role = 'member') =>
  env.DB.prepare(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(propertyId, userId, role, now.getTime())
    .run()

let kuusikuja = ''
let koivupolku = ''
let mantytie = ''
let rantatie = ''

beforeEach(async () => {
  await emptyTables(
    'push_subscriptions',
    'building_contacts',
    'building_notes',
    'property_documents',
    'deposit_returns',
    'plus_billing',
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
  for (const id of ['annika', 'jussi', 'pekka', 'solo']) {
    await addTestUser(id)
    await grantPlus(id)
  }
  for (const [id, name] of [
    ['annika', 'Annika'],
    ['jussi', 'Jussi'],
    ['pekka', 'Pekka'],
  ]) {
    await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
      .bind(name, id)
      .run()
  }
  const properties = propertyRepository(db)
  kuusikuja = (
    await properties.create(
      'annika',
      details('Kuusikuja 3 B 12'),
      now,
      '2025-03-01',
    )
  ).id
  await addAccess(kuusikuja, 'jussi')
  await ownershipRepository(db).change({
    propertyId: kuusikuja,
    actorId: 'annika',
    currentStart: '2025-03-01',
    from: '2025-03-01',
    reason: 'sale',
    split: [
      { userId: 'annika', share: 5000 },
      { userId: 'jussi', share: 5000 },
    ],
    removeAccess: [],
  })
  koivupolku = (
    await properties.create(
      'annika',
      details('Koivupolku 7 A 4'),
      now,
      '2025-03-01',
    )
  ).id
  await properties.setArchived('annika', koivupolku, now)
  rantatie = (
    await properties.create(
      'pekka',
      details('Rantatie 15 C 21'),
      now,
      '2025-03-01',
    )
  ).id
  // Mäntytie: Annika's until 2025-06-30, then Jussi's, with Annika's access gone.
  mantytie = (
    await properties.create(
      'annika',
      details('Mäntytie 2 C 31'),
      now,
      '2024-01-01',
    )
  ).id
  await ownershipRepository(db).change({
    propertyId: mantytie,
    actorId: 'annika',
    currentStart: '2024-01-01',
    from: '2025-07-01',
    reason: 'sale',
    split: [
      { userId: 'annika', share: 0 },
      { userId: 'jussi', share: 10000 },
    ],
    removeAccess: ['annika'],
  })
})

describe('What is new in the data export', () => {
  test('The seen entry in the export', async () => {
    const none = await loadExportData(deps())
    expect(none.account.whatsNewSeen).toBeNull()

    await userRepository(db).setWhatsNewSeen('annika', 'rent-increase', now)
    const data = await loadExportData(deps())

    expect(data.account.whatsNewSeen).toBe('rent-increase')
    const account = exportFiles(data, 'fi')[0]
    const [heading = '', row = ''] = account.text.split('\r\n')
    const column = heading.split(';').indexOf('Viimeksi nähty uutuus')
    expect(row.split(';')[column]).toBe('rent-increase')
  })
})

describe('What the data export contains', () => {
  test("A tenancy's rent account and reference are included", async () => {
    const created = await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      aino,
      89000,
      now,
    )
    const id = created.outcome === 'created' ? created.id : ''
    await tenancyRepository(db).setRentAccount({
      actorId: 'annika',
      propertyId: kuusikuja,
      tenancyId: id,
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
      candidate: '482039152',
      now,
    })

    const sheets = exportFiles(await loadExportData(deps()), 'fi')
    const rows = (
      sheets.find((s) => s.name === 'vuokrasuhteet.csv')?.text ?? ''
    )
      .split('\r\n')
      .filter(Boolean)

    expect(rows[1]).toContain(';FI2112345600000785;Annika Laine;482039152')
  })

  test('A rent account without Plus is left out', async () => {
    const created = await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      aino,
      89000,
      now,
    )
    const id = created.outcome === 'created' ? created.id : ''
    await tenancyRepository(db).setRentAccount({
      actorId: 'annika',
      propertyId: kuusikuja,
      tenancyId: id,
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
      candidate: '482039152',
      now,
    })
    for (const user of ['annika', 'jussi', 'pekka', 'solo']) {
      await removePlus(user)
    }

    const data = await loadExportData(deps())

    expect(data.tenancies).toEqual([
      expect.objectContaining({
        id,
        rentAccountIban: null,
        rentAccountHolder: null,
        reference: null,
      }),
    ])
    expect(JSON.stringify(exportFiles(data, 'fi'))).not.toContain(
      'FI2112345600000785',
    )
  })

  test('A rent account is left out only on the flats no Plus covers', async () => {
    const accountOn = async (propertyId: string, iban: string) => {
      const created = await tenancyRepository(db).createWithRent(
        'annika',
        propertyId,
        aino,
        89000,
        now,
      )
      const id = created.outcome === 'created' ? created.id : ''
      await tenancyRepository(db).setRentAccount({
        actorId: 'annika',
        propertyId,
        tenancyId: id,
        iban,
        holder: 'Annika Laine',
        candidate: '482039152',
        now,
      })
      return id
    }
    const shared = await accountOn(kuusikuja, 'FI2112345600000785')
    const own = await accountOn(koivupolku, 'FI5880001670000412')
    // Kuusikuja stays covered by its co-owner Jussi's Plus; Koivupolku is
    // Annika's alone.
    await removePlus('annika')

    const data = await loadExportData(deps())

    expect(data.tenancies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: shared,
          rentAccountIban: 'FI2112345600000785',
        }),
        expect.objectContaining({
          id: own,
          rentAccountIban: null,
          rentAccountHolder: null,
          reference: null,
        }),
      ]),
    )
    const files = JSON.stringify(exportFiles(data, 'fi'))
    expect(files).toContain('FI2112345600000785')
    expect(files).not.toContain('FI5880001670000412')
  })

  test('Devices with push reminders are listed', async () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/annika-phone-secret'
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES ('s1', 'annika', ?, 'browser-public-key', 'browser-auth', ?)",
    )
      .bind(endpoint, Date.parse('2027-01-10T08:00:00Z'))
      .run()

    const sheets = exportFiles(await loadExportData(deps()), 'fi')
    const devices = sheets.find((s) => s.name === 'ilmoituslaitteet.csv')

    expect(devices?.text.split('\r\n').filter(Boolean).slice(1)).toEqual([
      '2027-01-10;fcm.googleapis.com',
    ])
    const all = JSON.stringify(sheets)
    expect(all).not.toContain('annika-phone-secret')
    expect(all).not.toContain('browser-public-key')
    expect(all).not.toContain('browser-auth')
  })

  test("The user's own changes are listed", async () => {
    const changes = changeRepository(db)
    await changes.record({
      propertyId: kuusikuja,
      actorId: 'annika',
      kind: 'transaction.created',
      subjectId: null,
      at: new Date('2027-01-15T12:30:00Z'),
    })
    await changes.record({
      propertyId: kuusikuja,
      actorId: 'jussi',
      kind: 'rent_payment.recorded',
      subjectId: null,
      at: new Date('2027-01-15T13:00:00Z'),
    })

    const sheets = exportFiles(await loadExportData(deps()), 'fi')
    const sheet = sheets.find((s) => s.name === 'muutokset.csv')

    expect(sheet?.text.split('\r\n').filter(Boolean).slice(1)).toEqual([
      '2027-01-15 14:30;Kuusikuja 3 B 12;Kirjaus lisätty',
    ])
    expect(JSON.stringify(sheets)).not.toContain('Vuokranmaksu')
  })

  test('The accepted terms are in the account file', async () => {
    await userRepository(db).acceptTerms(
      'annika',
      1,
      new Date('2027-01-15T10:00:00Z'),
    )

    const data = await loadExportData(deps())
    const account = exportFiles(data, 'fi')[0]

    expect(data.account).toMatchObject({
      termsVersion: 1,
      termsAcceptedAt: '2027-01-15T10:00:00.000Z',
    })
    expect(account.name).toBe('tili.csv')
    const [heading = '', row = ''] = account.text.split('\r\n')
    expect(heading).toContain(
      'Hyväksytyt käyttöehdot (versio);Käyttöehdot hyväksytty',
    )
    expect(row).toContain(';1;2027-01-15;')
  })

  test('An archived flat is included', async () => {
    const data = await loadExportData(deps())
    const flat = data.flats.find((f) => f.id === koivupolku)
    expect(flat).toMatchObject({
      streetAddress: 'Koivupolku 7 A 4',
      role: 'owner',
      archived: true,
    })
    expect(data.flats.find((f) => f.id === kuusikuja)).toMatchObject({
      role: 'owner',
      archived: false,
    })
  })

  test('A member has the flat with the role member', async () => {
    await addAccess(kuusikuja, 'pekka')
    const data = await loadExportData(deps('pekka'))
    expect(data.flats.find((f) => f.id === kuusikuja)?.role).toBe('member')
  })

  test("Another user's flat is not included", async () => {
    const data = await loadExportData(deps())
    expect(JSON.stringify(data)).not.toContain('Rantatie')
    expect(data.flats.map((f) => f.id)).not.toContain(rantatie)
  })

  test('Co-owners appear by name only', async () => {
    const data = await loadExportData(deps())
    expect(
      data.ownership
        .filter((o) => o.propertyId === kuusikuja)
        .map((o) => [o.owner, o.share, o.validFrom]),
    ).toEqual([
      ['Annika', 5000, '2025-03-01'],
      ['Jussi', 5000, '2025-03-01'],
    ])
    const emails = JSON.stringify(data).match(/[\w.-]+@[\w.-]+/g)
    expect(emails).toEqual(['annika@example.com'])
  })

  test("A former owner's flat gives only their own periods", async () => {
    const data = await loadExportData(deps())
    const flat = data.flats.find((f) => f.id === mantytie)
    expect(flat).toEqual({
      id: mantytie,
      streetAddress: 'Mäntytie 2 C 31',
      postcode: '33100',
      city: 'Tampere',
      roomCount: null,
      floorArea: null,
      housingCompanyName: null,
      businessId: null,
      apartmentNumber: null,
      role: 'former',
      archived: false,
    })
    expect(data.ownership.filter((o) => o.propertyId === mantytie)).toEqual([
      expect.objectContaining({
        owner: 'Annika',
        share: 10000,
        validFrom: '2024-01-01',
        validTo: '2025-06-30',
      }),
    ])
  })

  test('A former flat has nothing else in the export', async () => {
    await seedMantytieData()
    const data = await loadExportData(deps())
    const rows = [
      data.tenancies,
      data.entries,
      data.documents,
      data.rentPayments,
      data.charges,
    ]
    for (const list of rows) {
      expect(
        list.some((row) => 'propertyId' in row && row.propertyId === mantytie),
      ).toBe(false)
    }
  })

  test('One-off usage charges are included', async () => {
    const charges = usageChargeRepository(db)
    const water = await charges.add({
      actorId: 'annika',
      propertyId: kuusikuja,
      kind: 'water',
      basis: 'per_occupant',
      description: null,
      amount: 2200,
      from: '2026-01-01',
    })
    await charges.setException({
      actorId: 'annika',
      propertyId: kuusikuja,
      chargeId: water ?? '',
      month: '2026-03',
      amount: 1000,
      note: 'Hyvitys',
    })
    const data = await loadExportData(deps())
    expect(data.monthExceptions).toEqual([
      {
        propertyId: kuusikuja,
        kind: 'usage_charge',
        tenancyId: null,
        name: null,
        usageKind: 'water',
        month: '2026-03',
        amount: 1000,
        note: 'Hyvitys',
      },
    ])
    const sheet = exportFiles(data, 'fi').find(
      (s) => s.name === 'poikkeavat-kuukaudet.csv',
    )
    expect(sheet?.text).toContain(';Vesimaksu;2026-03;10,00;Hyvitys')
  })

  test('a one-off month of one of two same-named usage charges names its start', async () => {
    const charges = usageChargeRepository(db)
    const add = (from: string) =>
      charges.add({
        actorId: 'annika',
        propertyId: kuusikuja,
        kind: 'water',
        basis: 'fixed',
        description: null,
        amount: 2200,
        from,
      })
    await add('2025-01-01')
    const second = await add('2026-01-01')
    await charges.setException({
      actorId: 'annika',
      propertyId: kuusikuja,
      chargeId: second ?? '',
      month: '2026-03',
      amount: 1000,
      note: null,
    })
    const data = await loadExportData(deps())
    expect(data.monthExceptions).toMatchObject([
      { kind: 'usage_charge', usageSince: '2026-01-01' },
    ])
    const sheet = exportFiles(data, 'fi').find(
      (s) => s.name === 'poikkeavat-kuukaudet.csv',
    )
    expect(sheet?.text).toContain(';Vesimaksu (2026-01-01);2026-03;10,00;')
  })

  test("An improvement's deduction choice is included", async () => {
    const entries = transactionRepository(db)
    await entries.create(
      'annika',
      kuusikuja,
      {
        ...insurance('2026-03-12'),
        category: 'improvement',
        improvementDeduction: 'acquisition_cost',
        amount: 840000,
      },
      null,
      now,
    )
    await entries.create(
      'annika',
      kuusikuja,
      insurance('2026-02-01'),
      null,
      now,
    )
    const sheet = exportFiles(await loadExportData(deps()), 'fi').find(
      (s) => s.name === 'kirjaukset.csv',
    )
    const lines = sheet?.text.split('\r\n') ?? []
    expect(lines.find((l) => l.includes('Perusparannus'))).toContain(
      ';Perusparannus;Hankintamenoon;8400,00;',
    )
    expect(lines.find((l) => l.includes('Vakuutus'))).toContain(
      ';Vakuutus;;186,00;',
    )
  })

  test('All years of entries', async () => {
    const entries = transactionRepository(db)
    await entries.create(
      'annika',
      kuusikuja,
      insurance('2026-01-01'),
      pdf('b.pdf'),
      now,
    )
    await entries.create(
      'annika',
      kuusikuja,
      insurance('2024-12-31'),
      null,
      now,
    )
    const data = await loadExportData(deps())
    expect(
      data.entries.map((e) => [e.date, e.receipt?.filename ?? null]),
    ).toEqual([
      ['2024-12-31', null],
      ['2026-01-01', 'b.pdf'],
    ])
  })

  test('Every table of a flat is read', async () => {
    const created = await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      aino,
      89000,
      now,
    )
    const tenancy = created.outcome === 'created' ? created.id : ''
    await recurringAmountRepository(db).setAmount({
      propertyId: kuusikuja,
      actorId: 'annika',
      kind: 'maintenance_charge',
      amount: 20000,
      from: '2025-03-01',
      latestStart: null,
    })
    await usageChargeRepository(db).add({
      actorId: 'annika',
      propertyId: kuusikuja,
      kind: 'water',
      basis: 'fixed',
      description: null,
      amount: 2000,
      from: '2025-03-01',
    })
    await rentPaymentRepository(db).record(
      'annika',
      kuusikuja,
      {
        tenancyId: tenancy,
        month: '2025-04',
        amount: 89000,
        paidOn: '2025-04-04',
      },
      now,
    )
    await documentRepository(db).add(
      'annika',
      kuusikuja,
      {
        kind: 'lease',
        category: null,
        name: 'Vuokrasopimus',
        date: '2025-03-15',
        tenancyId: tenancy,
      },
      {
        key: 'attachments/1',
        contentType: 'application/pdf',
        size: 10,
        filename: 'sopimus.pdf',
      },
      now,
    )
    await tenancyRepository(db).setRentException({
      actorId: 'annika',
      propertyId: kuusikuja,
      tenancyId: tenancy,
      month: '2026-12',
      amount: 60000,
      note: 'Remontti',
    })
    await recurringAmountRepository(db).setException({
      propertyId: kuusikuja,
      actorId: 'annika',
      kind: 'maintenance_charge',
      month: '2026-03',
      amount: 0,
      note: null,
    })
    const data = await loadExportData(deps())
    expect(data.monthExceptions).toEqual([
      {
        propertyId: kuusikuja,
        kind: 'rent',
        tenancyId: tenancy,
        name: null,
        month: '2026-12',
        amount: 60000,
        note: 'Remontti',
      },
      {
        propertyId: kuusikuja,
        kind: 'maintenance',
        tenancyId: null,
        name: null,
        month: '2026-03',
        amount: 0,
        note: null,
      },
    ])
    expect(data.tenancies).toHaveLength(1)
    expect(data.tenancies[0]).toMatchObject({
      tenants: [
        expect.objectContaining({ firstName: 'Aino', lastName: 'Koski' }),
      ],
      propertyId: kuusikuja,
    })
    expect(data.rents).toEqual([
      expect.objectContaining({
        tenancyId: tenancy,
        validFrom: '2025-03-15',
        value: 89000,
      }),
    ])
    expect(data.occupants).toEqual([
      expect.objectContaining({ tenancyId: tenancy, value: 1 }),
    ])
    expect(data.rentPayments).toEqual([
      expect.objectContaining({ month: '2025-04', amount: 89000 }),
    ])
    expect(data.charges).toEqual([
      expect.objectContaining({
        kind: 'maintenance',
        amount: 20000,
        validFrom: '2025-03-01',
      }),
    ])
    expect(data.usageCharges).toEqual([
      expect.objectContaining({ kind: 'water', amount: 2000 }),
    ])
    expect(data.documents).toEqual([
      expect.objectContaining({
        kind: 'lease',
        tenancyId: tenancy,
        filename: 'sopimus.pdf',
      }),
    ])
  })

  test("The building's contacts and notes are included", async () => {
    const info = buildingInfoRepository(db)
    const details = {
      kind: 'maintenance' as const,
      name: 'Tampereen Talohuolto',
      phone: null,
      onCallPhone: '0400 123 456',
      email: null,
      websiteUrl: null,
      faultReportUrl: null,
    }
    await info.add(kuusikuja, details, 10, now)
    await info.saveNotes(
      kuusikuja,
      {
        sauna: 'Vuoro lauantaisin klo 18',
        laundry: null,
        waste: null,
        parking: null,
        other: null,
      },
      now,
    )
    const data = await loadExportData(deps())
    expect(data.buildingContacts).toEqual([
      { propertyId: kuusikuja, ...details },
    ])
    expect(data.buildingNotes).toEqual([
      {
        propertyId: kuusikuja,
        heading: 'sauna',
        text: 'Vuoro lauantaisin klo 18',
      },
    ])
  })

  test("A former flat's building info is not included", async () => {
    const info = buildingInfoRepository(db)
    await info.add(
      mantytie,
      {
        kind: 'other',
        name: 'Kerhohuone',
        phone: null,
        onCallPhone: null,
        email: null,
        websiteUrl: null,
        faultReportUrl: null,
      },
      10,
      now,
    )
    await info.saveNotes(
      mantytie,
      { sauna: 'x', laundry: null, waste: null, parking: null, other: null },
      now,
    )
    const data = await loadExportData(deps())
    expect(data.buildingContacts).toEqual([])
    expect(data.buildingNotes).toEqual([])
  })

  test('A user without flats', async () => {
    const data = await loadExportData(deps('solo'))
    expect(data.flats).toEqual([])
    expect(data.account).toMatchObject({
      email: 'solo@example.com',
      locale: 'fi',
    })
    for (const key of [
      'ownership',
      'tenancies',
      'entries',
      'documents',
      'buildingContacts',
      'buildingNotes',
      'charges',
    ] as const) {
      expect(data[key]).toEqual([])
    }
  })

  test('The account holds the details and the day it was created', async () => {
    const data = await loadExportData(deps())
    expect(data.account).toEqual({
      name: 'Annika',
      email: 'annika@example.com',
      locale: 'fi',
      colorScheme: 'system',
      createdAt: '2026-11-19T00:00:00.000Z',
      termsVersion: null,
      termsAcceptedAt: null,
      whatsNewSeen: null,
      plusSince: '2026-11-19T00:00:00.000Z',
      plusEndsAt: null,
      subscription: null,
    })
    expect(data.exportedAt).toBe(now.toISOString())
  })

  test('the number of queries does not grow with the flats', async () => {
    // Each flat has a tenancy, so a read per tenancy would show too.
    const properties = propertyRepository(db)
    const tenancies = tenancyRepository(db)
    const solo = await properties.create(
      'solo',
      details('Kuusikuja 1'),
      now,
      '2025-01-01',
    )
    expect(await tenancies.create('solo', solo.id, aino, now)).not.toBeNull()
    for (const address of ['Kuusikuja 2', 'Kuusikuja 4', 'Kuusikuja 6']) {
      const flat = await properties.create(
        'jussi',
        details(address),
        now,
        '2025-01-01',
      )
      expect(await tenancies.create('jussi', flat.id, aino, now)).not.toBeNull()
    }
    const one = countingDb()
    const many = countingDb()
    const soloData = await loadExportData(deps('solo', one.db))
    const jussiData = await loadExportData(deps('jussi', many.db))
    expect(soloData.flats).toHaveLength(1)
    expect(jussiData.flats.length).toBeGreaterThan(3)
    expect(many.counter.queries).toBe(one.counter.queries)
  })

  test('Every tenant is in the data export', async () => {
    const id = await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      {
        ...aino,
        tenants: [{ ...aino.tenants[0], phone: '040 123 4567', email: null }],
      },
      89000,
      now,
    )
    if (id.outcome !== 'created') {
      throw new Error('expected a tenancy')
    }
    await env.DB.prepare(
      "INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name, email) VALUES ('second', ?, 1, 'Mikko', 'Lehtinen', 'mikko@example.com')",
    )
      .bind(id.id)
      .run()

    const sheets = exportFiles(await loadExportData(deps()), 'fi')
    const text = (name: string) =>
      (sheets.find((s) => s.name === name)?.text ?? '').replace('\ufeff', '')
    const rows = text('vuokralaiset.csv')
      .split('\r\n')
      .filter(Boolean)
      .map((row) => row.split(';'))
    expect(rows.slice(1)).toEqual([
      ['Kuusikuja 3 B 12', '2025-03-15', 'Aino', 'Koski', '040 123 4567', ''],
      [
        'Kuusikuja 3 B 12',
        '2025-03-15',
        'Mikko',
        'Lehtinen',
        '',
        'mikko@example.com',
      ],
    ])
    expect(text('vuokrasuhteet.csv')).toContain('Aino Koski ja Mikko Lehtinen')
  })
})

/** Data on the former flat that must stay out of Annika's export. */
async function seedMantytieData() {
  await tenancyRepository(db).create('jussi', mantytie, aino, now)
  await transactionRepository(db).create(
    'jussi',
    mantytie,
    insurance('2025-08-01'),
    null,
    now,
  )
  await documentRepository(db).add(
    'jussi',
    mantytie,
    {
      kind: 'other',
      category: null,
      name: 'Muu',
      date: '2025-08-01',
      tenancyId: null,
    },
    {
      key: 'attachments/2',
      contentType: 'application/pdf',
      size: 10,
      filename: 'x.pdf',
    },
    now,
  )
}

describe('The subscription in the data export', () => {
  const bought: ProviderSubscription = {
    id: 'sub_secret',
    status: 'active',
    interval: 'year',
    amount: 4900,
    startedAt: new Date('2027-01-10T12:00:00Z'),
    periodEnd: new Date('2028-01-10T12:00:00Z'),
    endsAt: null,
  }
  async function buy(changes: Partial<ProviderSubscription> = {}) {
    const subscriptions = billingRepository(db)
    await removePlus('annika')
    await subscriptions.storeCustomer('annika', 'cus_secret')
    await subscriptions.sync(
      'annika',
      { subscription: { ...bought, ...changes }, startedAt: bought.startedAt },
      bought.startedAt,
    )
  }
  const accountRow = async (user = 'annika') => {
    const files = exportFiles(await loadExportData(deps(user)), 'fi')
    return {
      row: files
        .find((file) => file.name === 'tili.csv')
        ?.text.trim()
        .split('\r\n')
        .at(-1),
      all: JSON.stringify(files),
    }
  }

  test('A paid subscription is in the account file', async () => {
    await buy()

    const { row, all } = await accountRow()

    expect(row).toMatch(
      /;Kyllä;2027-01-10;;Vuosi;49,00;2027-01-10;2028-01-10;$/,
    )
    expect(all).not.toMatch(/cus_secret|sub_secret/)
  })

  test('an ended subscription has its end and no renewal', async () => {
    await buy({ endsAt: new Date('2027-06-01T12:00:00Z') })

    expect((await accountRow()).row).toMatch(/;49,00;2027-01-10;;2027-06-01$/)
  })

  test('a withdrawn purchase ends on the day of the withdrawal', async () => {
    await buy({
      status: 'canceled',
      endsAt: new Date('2027-01-12T12:00:00Z'),
    })

    expect((await accountRow()).row).toMatch(/;49,00;2027-01-10;;2027-01-12$/)
  })

  test("A free user's account file", async () => {
    await removePlus('jussi')

    expect((await accountRow('jussi')).row).toMatch(/;Ei;;;;;;;$/)
  })
})

describe('Plus granted for a limited time', () => {
  test('The data export has the end of the grant', async () => {
    await grantPlus('annika', new Date('2027-02-10T12:00:00Z'))

    const account = exportFiles(await loadExportData(deps()), 'fi').find(
      (file) => file.name === 'tili.csv',
    )

    const [headings = [], values = []] = (account?.text ?? '')
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(';'))
    const value = (heading: string) => values[headings.indexOf(heading)]
    expect(value('Kotivalo Plus')).toBe('Kyllä')
    expect(value('Plus päättyy')).toBe('2027-02-10')
  })
})

describe('A contract not made in the data export', () => {
  test('A contract not made has no date in the export', async () => {
    await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      aino,
      89000,
      now,
    )
    await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      {
        ...aino,
        tenants: [tenantNamed('Sara Niemi')],
        contractType: 'open_ended',
        contractMade: null,
        validFrom: '2027-02-01',
        termEnd: null,
      },
      78000,
      now,
    )

    const sheets = exportFiles(await loadExportData(deps()), 'fi')
    const rows = (
      sheets.find((s) => s.name === 'vuokrasuhteet.csv')?.text ?? ''
    )
      .split('\r\n')
      .filter(Boolean)
      .map((row) => row.split(';'))
    // The fourth column is Sopimus tehty.
    expect(rows.find((row) => row[1] === 'Sara Niemi')?.[3]).toBe('')
    expect(rows.find((row) => row[1] === 'Aino Koski')?.[3]).toBe('2025-03-15')
  })
})

describe('Rent increase terms in the data export', () => {
  const rows = async (file: string) =>
    (
      exportFiles(await loadExportData(deps()), 'fi').find(
        (s) => s.name === file,
      )?.text ?? ''
    )
      .split('\r\n')
      .filter(Boolean)

  async function addAino(fields: TenancyFields = aino) {
    const created = await tenancyRepository(db).createWithRent(
      'annika',
      kuusikuja,
      fields,
      90000,
      now,
    )
    return created.outcome === 'created' ? created.id : ''
  }

  test('Index terms in the export', async () => {
    const id = await addAino()
    await rentIncreaseTermsRepository(db).upsert(
      'annika',
      kuusikuja,
      id,
      {
        reviewMonth: 1,
        firstYear: 2028,
        method: 'index',
        percentage: null,
        referenceMonth: '2023-12-01',
        referenceFigure: 2316,
        referenceRent: 90000,
      },
      now,
    )
    const lines = await rows('vuokrasuhteet.csv')
    expect(lines[0]).toContain('Tarkistuskuukausi')
    expect(lines[1]).toContain(';1;2028;Indeksi;;2023-12;2316;900,00')
  })

  test('A tenancy without terms in the export', async () => {
    await addAino()
    const lines = await rows('vuokrasuhteet.csv')
    expect(lines[1]?.endsWith(';;;;;;;')).toBe(true)
  })

  test("A rent's index figure in the export", async () => {
    const id = await addAino()
    await tenancyRepository(db).setRent({
      actorId: 'annika',
      propertyId: kuusikuja,
      tenancyId: id,
      amount: 95000,
      from: '2026-12-01',
      latestStart: aino.validFrom,
      index: { month: '2026-11-01', figure: 2409 },
    })
    const lines = await rows('vuokrat.csv')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toMatch(/;;$/)
    expect(lines[2]).toContain(';2026-11;2409')
  })
})
