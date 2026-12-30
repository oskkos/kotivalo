// Every recording write refused on a read-only flat, through the features'
// own server logic (openspec: plus, "What a read-only flat allows"). A new
// recording write gets a row in `writes`.
import { changeRepository } from '#/features/change-history/change.repository.server'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { userRepository } from '#/features/authentication/user.repository.server'
import { loadExportData } from '#/features/data-export/export.server'
import { documentResponse } from '#/features/documents/document-response.server'
import { getTransaction } from '#/features/transactions/transactions.server'
import { receiptResponse } from '#/features/transactions/receipt-response.server'
import { updateProperty } from '#/features/properties/properties.server'
import { loadYearSummary } from '#/features/year-summary/year-summary.server'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import {
  deleteDepositReturn,
  recordDepositReturn,
  updateDepositReturn,
} from '#/features/deposits/deposits.server'
import { readingRepository } from '#/features/charge-invoice-reading/reading.repository.server'
import { buildingInfoRepository } from '#/features/building-info/building-info.repository.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import {
  addDocument,
  deleteDocument,
  updateDocument,
} from '#/features/documents/documents.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import {
  addFinancingCharge,
  removeChargeException,
  renameFinancingCharge,
  setChargeException,
  setFinancingTreatment,
  setRecurringAmount,
  undoFinancingTreatment,
  undoRecurringAmount,
} from '#/features/recurring-amounts/recurring-amounts.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  deleteRentPayment,
  markYearPaid,
  recordRentPayment,
} from '#/features/rent-payments/rent-payments.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import {
  addTenantFee,
  cancelTenancyEnding,
  createTenancy,
  endTenancy,
  markContractMade,
  removeTenancy,
  removeTenancyRentException,
  setTenancyOccupants,
  setTenancyRent,
  setTenancyRentException,
  setTenantFee,
  undoTenancyOccupants,
  undoTenancyRent,
  undoTenantFee,
  updateTenancy,
} from '#/features/tenancies/tenancies.server'
import { rentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  type Upload,
} from '#/features/transactions/transactions.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import {
  addUsageCharge,
  setUsageCharge,
  undoUsageCharge,
} from '#/features/usage-charges/usage-charges.server'
import { createDb } from '#/server/platform/db.server'
import { createSeal } from '#/server/platform/seal.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 15 January 2027 at noon in Finland.
const now = new Date(Date.UTC(2027, 0, 15, 10, 0, 0))
let lines: LogLine[] = []

/** Every dependency the recording features take, as one object. */
function deps(userId = 'annika') {
  const capture = createCaptureLogger()
  lines = capture.lines
  return {
    userId,
    transactions: transactionRepository(db),
    documents: documentRepository(db),
    buildingInfo: buildingInfoRepository(db),
    readings: readingRepository(db),
    seal: createSeal('a secret of at least some length'),
    pushSubscriptions: pushSubscriptionRepository(db),
    payments: rentPaymentRepository(db),
    deposits: depositReturnRepository(db),
    depositReturns: depositReturnRepository(db),
    amounts: recurringAmountRepository(db),
    charges: usageChargeRepository(db),
    usageCharges: usageChargeRepository(db),
    users: userRepository(db),
    collation: 'fi-FI',
    tenancies: tenancyRepository(db),
    increaseTerms: rentIncreaseTermsRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    storage: createR2Storage(env.FILES),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    indexFigures: () => Promise.resolve([]),
    now: () => now,
  }
}

const jpeg = (): Upload => {
  const bytes = new Uint8Array(1000)
  bytes.set([0xff, 0xd8, 0xff, 0xe0])
  return { bytes, filename: 'kuitti.jpg' }
}

const pdf = (): Upload => {
  const bytes = new Uint8Array(1000)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  bytes[999] = 0x0a
  return { bytes, filename: 'tilinpaatos.pdf' }
}

const repair = {
  type: 'expense' as const,
  category: 'annual_repair' as const,
  improvementDeduction: null,
  amount: 14550,
  date: '2026-11-12',
  note: null,
}

const statement = {
  kind: 'housing_company' as const,
  category: 'financial_statement' as const,
  name: 'Tilinpäätös 2025',
  date: '2026-04-28',
  tenancyId: null,
}

const fullReturn = {
  returnedOn: '2027-01-15',
  deductions: false,
  rentKept: 0,
  damageKept: 0,
  note: null,
}

/** The tables a recording write can change. */
const RECORDED_TABLES = [
  'transactions',
  'receipts',
  'property_documents',
  'rent_payments',
  'deposit_returns',
  'tenancies',
  'tenancy_rents',
  'tenancy_rent_exceptions',
  'tenancy_occupants',
  'tenancy_tenants',
  'tenant_fees',
  'tenant_fee_amounts',
  'recurring_amounts',
  'recurring_amount_exceptions',
  'financing_charges',
  'financing_treatments',
  'usage_charges',
  'usage_charge_amounts',
  'usage_charge_exceptions',
]

async function snapshot() {
  const rows: Record<string, unknown[]> = {}
  for (const table of RECORDED_TABLES) {
    rows[table] = (
      await env.DB.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()
    ).results
  }
  return rows
}

let tenant = {
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended' as const,
  contractMade: '2025-02-12',
  termEnd: null as string | null,
  dueDay: 5,
  deposit: 178000 as number | null,
}
let koivupolku = ''
let tenancy = ''
let ended = ''
let entry = ''
let document = ''
let payment = ''

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    ...[...RECORDED_TABLES].reverse(),
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  // Two flats added with Plus, each kept active; without Plus, Annika has to
  // choose, so both are read-only for her.
  await grantPlus('annika')
  const add = async (streetAddress: string) =>
    (
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress,
          postcode: '33100',
          city: 'Tampere',
          roomCount: 2,
          floorArea: 485,
        },
        now,
        '2025-03-01',
      )
    ).id
  koivupolku = await add('Koivupolku 7 A 4')
  await add('Kuusikuja 3 B 12')
  tenant = {
    tenants: [tenantNamed('Aino Koski')],

    contractType: 'open_ended' as const,
    contractMade: '2025-02-12',
    termEnd: null,
    dueDay: 5,
    deposit: 178000,
  }
  const created = async (validFrom: string, ending?: object) => {
    const result = await tenancyRepository(db).createWithRent(
      'annika',
      koivupolku,
      { ...tenant, validFrom },
      89000,
      now,
      ending as never,
    )
    if (result.outcome !== 'created') {
      throw new Error('the tenancy was not created')
    }
    return result.id
  }
  ended = await created('2025-03-01', {
    noticeGivenBy: 'tenant',
    noticeDate: '2025-11-20',
    lastDay: '2025-12-31',
  })
  tenancy = await created('2026-01-01')
  const plus = deps()
  const logged = await createTransaction(plus, koivupolku, repair, jpeg())
  const added = await addDocument(plus, koivupolku, statement, pdf())
  const paid = await recordRentPayment(plus, koivupolku, {
    tenancyId: tenancy,
    month: '2027-01',
    amount: 89000,
    paidOn: '2027-01-05',
  })
  if (!logged.ok || !added.ok || !paid.ok) {
    throw new Error('the flat was not filled in')
  }
  entry = logged.transactionId
  document = added.documentId
  payment = paid.paymentId
  await removePlus('annika')
})

/** Each recording write, as a function of the flat's ids. */
const writes: [string, () => Promise<{ ok: boolean }>][] = [
  ['a new entry', () => createTransaction(deps(), koivupolku, repair, null)],
  [
    'a new entry with a receipt',
    () => createTransaction(deps(), koivupolku, repair, jpeg()),
  ],
  [
    'an edited entry',
    () =>
      updateTransaction(
        deps(),
        koivupolku,
        entry,
        { ...repair, amount: 1 },
        {
          action: 'keep',
        },
      ),
  ],
  [
    'a replaced receipt',
    () =>
      updateTransaction(deps(), koivupolku, entry, repair, {
        action: 'replace',
        upload: jpeg(),
      }),
  ],
  [
    'a removed receipt',
    () =>
      updateTransaction(deps(), koivupolku, entry, repair, {
        action: 'remove',
      }),
  ],
  ['a deleted entry', () => deleteTransaction(deps(), koivupolku, entry)],
  ['a document', () => addDocument(deps(), koivupolku, statement, pdf())],
  [
    'an edited document',
    () =>
      updateDocument(deps(), koivupolku, document, {
        ...statement,
        name: 'Uusi',
      }),
  ],
  ['a deleted document', () => deleteDocument(deps(), koivupolku, document)],
  [
    'a rent payment',
    () =>
      recordRentPayment(deps(), koivupolku, {
        tenancyId: tenancy,
        month: '2027-01',
        amount: 100,
        paidOn: '2027-01-10',
      }),
  ],
  [
    'a deleted rent payment',
    () => deleteRentPayment(deps(), koivupolku, payment),
  ],
  [
    "a year's rent marked as paid",
    () =>
      markYearPaid(deps(), koivupolku, {
        year: 2026,
        months: [{ tenancyId: tenancy, month: '2026-02', amount: 89000 }],
      }),
  ],
  [
    'a deposit return',
    () => recordDepositReturn(deps(), koivupolku, ended, fullReturn),
  ],
  [
    'a corrected deposit return',
    () => updateDepositReturn(deps(), koivupolku, ended, fullReturn),
  ],
  [
    'a deleted deposit return',
    () => deleteDepositReturn(deps(), koivupolku, ended),
  ],
  [
    'a new tenant',
    () =>
      createTenancy(
        deps(),
        koivupolku,
        { ...tenant, validFrom: '2027-06-01' },
        90000,
        1,
      ),
  ],
  [
    "a corrected tenant's details",
    () =>
      updateTenancy(deps(), koivupolku, tenancy, {
        ...tenant,
        tenants: [tenantNamed('Aino Virta')],
        validFrom: '2026-01-01',
      }),
  ],
  [
    'an ending',
    () =>
      endTenancy(deps(), koivupolku, tenancy, {
        noticeGivenBy: 'tenant',
        noticeDate: '2027-01-10',
        lastDay: '2027-03-31',
      }),
  ],
  ['a cancelled ending', () => cancelTenancyEnding(deps(), koivupolku, ended)],
  [
    'a contract marked made',
    () => markContractMade(deps(), koivupolku, tenancy, '2027-01-10'),
  ],
  ['a removed tenancy', () => removeTenancy(deps(), koivupolku, tenancy)],
  [
    'a rent change',
    () =>
      setTenancyRent(deps(), koivupolku, tenancy, {
        amount: 92000,
        from: '2027-02-01',
      }),
  ],
  ['an undone rent', () => undoTenancyRent(deps(), koivupolku, tenancy)],
  [
    'a one-off rent',
    () =>
      setTenancyRentException(deps(), koivupolku, tenancy, {
        month: '2027-02',
        amount: 50000,
        note: null,
      }),
  ],
  [
    'a removed one-off rent',
    () => removeTenancyRentException(deps(), koivupolku, tenancy, 'missing'),
  ],
  [
    'an occupants change',
    () =>
      setTenancyOccupants(deps(), koivupolku, tenancy, {
        persons: 2,
        from: '2027-02-01',
      }),
  ],
  ['undone occupants', () => undoTenancyOccupants(deps(), koivupolku, tenancy)],
  [
    'a tenant fee',
    () =>
      addTenantFee(deps(), koivupolku, tenancy, {
        kind: 'parking',
        basis: 'fixed',
        description: null,
        amount: 2000,
        from: '2027-02-01',
      }),
  ],
  [
    "a tenant fee's change",
    () =>
      setTenantFee(deps(), koivupolku, tenancy, 'missing', {
        amount: 2500,
        from: '2027-03-01',
      }),
  ],
  [
    'an undone tenant fee',
    () => undoTenantFee(deps(), koivupolku, tenancy, 'missing'),
  ],
  [
    'a charge change',
    () =>
      setRecurringAmount(deps(), koivupolku, {
        kind: 'maintenance_charge',
        amount: 20000,
        from: '2027-02-01',
      }),
  ],
  [
    'an undone charge',
    () => undoRecurringAmount(deps(), koivupolku, 'maintenance_charge'),
  ],
  [
    'a financing charge',
    () =>
      addFinancingCharge(deps(), koivupolku, {
        name: 'Julkisivuremontti',
        amount: 5000,
        from: '2027-02-01',
      }),
  ],
  [
    'a renamed financing charge',
    () =>
      renameFinancingCharge(deps(), koivupolku, {
        chargeId: 'missing',
        name: 'Putkiremontti',
      }),
  ],
  [
    'a financing charge treatment',
    () =>
      setFinancingTreatment(deps(), koivupolku, {
        treatment: 'income_recognised',
        from: '2027-01-01',
      }),
  ],
  ['an undone treatment', () => undoFinancingTreatment(deps(), koivupolku)],
  [
    'a one-off charge',
    () =>
      setChargeException(deps(), koivupolku, {
        charge: 'maintenance',
        month: '2027-02',
        amount: 10000,
        note: null,
      }),
  ],
  [
    'a removed one-off charge',
    () => removeChargeException(deps(), koivupolku, 'missing'),
  ],
  [
    'a usage charge',
    () =>
      addUsageCharge(deps(), koivupolku, {
        kind: 'water',
        basis: 'per_occupant',
        description: null,
        amount: 2000,
        from: '2027-02-01',
      }),
  ],
  [
    "a usage charge's change",
    () =>
      setUsageCharge(deps(), koivupolku, 'missing', {
        amount: 2500,
        from: '2027-03-01',
      }),
  ],
  [
    'an undone usage charge',
    () => undoUsageCharge(deps(), koivupolku, 'missing'),
  ],
]

describe('What a read-only flat allows', () => {
  test('Each kind of recording is refused', async () => {
    const before = await snapshot()
    const answers = []
    const refusalsLogged = []
    for (const [name, write] of writes) {
      answers.push([name, await write()])
      refusalsLogged.push([
        name,
        lines.some(
          (line) =>
            line.event === 'plus.read_only_refused' &&
            line.propertyId === koivupolku,
        ),
      ])
    }

    expect(answers).toEqual(
      writes.map(([name]) => [name, { ok: false, reason: 'flat_read_only' }]),
    )
    expect(refusalsLogged).toEqual(writes.map(([name]) => [name, true]))
    expect(await snapshot()).toEqual(before)
  })
  test("A read-only flat's data stays readable", async () => {
    const reader = deps()
    const read = await getTransaction(reader, koivupolku, entry)
    expect(read.ok).toBe(true)
    const receiptId = read.ok ? (read.entry.receipt?.id ?? '') : ''
    expect(
      (await receiptResponse(reader, receiptId, { download: true })).status,
    ).toBe(200)
    expect(
      (await documentResponse(reader, document, { download: true })).status,
    ).toBe(200)
    const summary = await loadYearSummary(reader, 2026)
    expect(JSON.stringify(summary)).toContain(koivupolku)
    const exported = await loadExportData({
      ...reader,
      plans: planRepository(db),
      subscriptions: billingRepository(db),
    })
    expect(JSON.stringify(exported)).toContain(document)
  })

  test('Ownership can be changed on a read-only flat', async () => {
    await addTestUser('jussi')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', 0)",
    )
      .bind(koivupolku)
      .run()

    expect(
      await ownershipRepository(db).change({
        propertyId: koivupolku,
        actorId: 'annika',
        currentStart: '2025-03-01',
        from: '2026-12-01',
        reason: 'sale',
        split: [
          { userId: 'annika', share: 0 },
          { userId: 'jussi', share: 10000 },
        ],
        removeAccess: [],
      }),
    ).toBe(true)
  })

  test("A read-only flat's details can be edited", async () => {
    expect(
      await updateProperty(deps(), koivupolku, {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 490,
      }),
    ).toEqual({ ok: true, id: koivupolku })
  })

  test('An archived flat is read-only on the free tier', async () => {
    // One flat left, archived: nothing counts, and nothing covers it.
    await env.DB.prepare('DELETE FROM properties WHERE id != ?')
      .bind(koivupolku)
      .run()
    await propertyRepository(db).setArchived('annika', koivupolku, now)

    expect(await createTransaction(deps(), koivupolku, repair, null)).toEqual({
      ok: false,
      reason: 'flat_read_only',
    })
  })

  test('An archived flat stays open with Plus', async () => {
    await grantPlus('annika')
    await propertyRepository(db).setArchived('annika', koivupolku, now)

    expect((await createTransaction(deps(), koivupolku, repair, null)).ok).toBe(
      true,
    )
  })
})

describe('Recording on a flat shared with a member', () => {
  /** Adds a member to Koivupolku, with or without the right to record. */
  async function addMember(userId: string, recording: boolean) {
    await addTestUser(userId)
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at, recording_granted_at) VALUES (?, ?, 'member', 0, ?)",
    )
      .bind(koivupolku, userId, recording ? 1 : null)
      .run()
  }

  test('A member without the right is refused', async () => {
    await grantPlus('annika')
    await addMember('liisa', false)
    const before = await snapshot()

    expect(
      await createTransaction(deps('liisa'), koivupolku, repair, null),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await snapshot()).toEqual(before)
  })

  test('A member with the right records when the owner has Plus', async () => {
    await grantPlus('annika')
    await addMember('jussi', true)

    expect(
      (await createTransaction(deps('jussi'), koivupolku, repair, null)).ok,
    ).toBe(true)
  })

  test("A member with the right is refused when the owners can't record", async () => {
    await addMember('jussi', true)
    const before = await snapshot()

    expect(
      await createTransaction(deps('jussi'), koivupolku, repair, null),
    ).toEqual({ ok: false, reason: 'flat_read_only' })
    expect(await snapshot()).toEqual(before)
  })

  test("A member's own Plus doesn't open a flat read-only for its owners", async () => {
    await addMember('jussi', true)
    await grantPlus('jussi')

    expect(
      await createTransaction(deps('jussi'), koivupolku, repair, null),
    ).toEqual({ ok: false, reason: 'flat_read_only' })
  })
})

/**
 * Whether a repository write changed anything, from its answer: `true`, an
 * id, `applied` or a created tenancy.
 */
function changed(answer: unknown): boolean {
  if (typeof answer === 'boolean') {
    return answer
  }
  if (typeof answer === 'string') {
    return true
  }
  if (answer !== null && typeof answer === 'object') {
    if ('applied' in answer) {
      return answer.applied === true
    }
    if ('outcome' in answer) {
      return answer.outcome === 'created'
    }
    if ('result' in answer) {
      return answer.result === 'applied'
    }
  }
  return false
}

const repos = {
  tenancies: tenancyRepository(db),
  amounts: recurringAmountRepository(db),
  usage: usageChargeRepository(db),
  deposits: depositReturnRepository(db),
}

/**
 * With Plus, one row of each kind that a write can change or remove; then
 * Plus ends, and both flats are read-only again. Kuusikuja gets an ended
 * fixed-term tenancy with nothing after it and one that hasn't started, with
 * its contract not made.
 */
async function readOnlyRows() {
  const { tenancies, amounts, usage, deposits } = repos
  await grantPlus('annika')
  const returnId =
    (await deposits.record(
      'annika',
      koivupolku,
      ended,
      { returnedOn: '2026-01-10', rentKept: 0, damageKept: 0, note: null },
      [],
      now,
    )) ?? ''
  await tenancies.setRent({
    actorId: 'annika',
    propertyId: koivupolku,
    tenancyId: tenancy,
    amount: 92000,
    from: '2026-06-01',
    latestStart: '2026-01-01',
  })
  await tenancies.setRentException({
    actorId: 'annika',
    propertyId: koivupolku,
    tenancyId: tenancy,
    month: '2026-03',
    amount: 50000,
    note: null,
  })
  await tenancies.setOccupants({
    actorId: 'annika',
    propertyId: koivupolku,
    tenancyId: tenancy,
    persons: 2,
    from: '2026-06-01',
    latestStart: '2026-01-01',
  })
  const feeId =
    (await tenancies.addFee({
      actorId: 'annika',
      propertyId: koivupolku,
      tenancyId: tenancy,
      kind: 'parking',
      basis: 'fixed',
      description: null,
      amount: 2000,
      from: '2026-01-01',
    })) ?? ''
  await amounts.setAmount({
    propertyId: koivupolku,
    actorId: 'annika',
    kind: 'maintenance_charge',
    amount: 20000,
    from: '2026-01-01',
    latestStart: null,
  })
  const financingId = crypto.randomUUID()
  await amounts.addFinancingCharge({
    propertyId: koivupolku,
    actorId: 'annika',
    chargeId: financingId,
    name: 'Julkisivuremontti',
    amount: 5000,
    from: '2026-01-01',
  })
  await amounts.setTreatment({
    propertyId: koivupolku,
    actorId: 'annika',
    treatment: 'income_recognised',
    from: '2026-01-01',
    latestStart: null,
  })
  await amounts.setException({
    propertyId: koivupolku,
    actorId: 'annika',
    kind: 'maintenance_charge',
    month: '2026-03',
    amount: 10000,
    note: null,
  })
  const usageId =
    (await usage.add({
      actorId: 'annika',
      propertyId: koivupolku,
      kind: 'water',
      basis: 'fixed',
      description: null,
      amount: 2000,
      from: '2026-01-01',
    })) ?? ''
  await usage.setException({
    actorId: 'annika',
    propertyId: koivupolku,
    chargeId: usageId,
    month: '2026-03',
    amount: 1000,
    note: null,
  })
  const usageExceptionId =
    (await usage.forProperty(koivupolku))[0]?.exceptions[0]?.id ?? ''
  const rentExceptionId =
    (await tenancies.rentExceptionsFor([tenancy]))[tenancy]?.[0]?.id ?? ''
  const chargeExceptionId =
    (await amounts.forProperty(koivupolku)).exceptions.maintenance?.[0]?.id ??
    ''
  const kuusikuja =
    (
      await env.DB.prepare(
        "SELECT id FROM properties WHERE street_address = 'Kuusikuja 3 B 12'",
      ).first<{ id: string }>()
    )?.id ?? ''
  const tenancyOn = async (
    validFrom: string,
    fields: {
      contractType?: 'open_ended' | 'fixed_term'
      termEnd?: string
      contractMade?: null
    },
    ending?: { noticeGivenBy: 'tenant'; noticeDate: string; lastDay: string },
  ) => {
    const result = await tenancies.createWithRent(
      'annika',
      kuusikuja,
      { ...tenant, ...fields, validFrom },
      80000,
      now,
      ending,
    )
    return result.outcome === 'created' ? result.id : ''
  }
  const fixedTerm = await tenancyOn(
    '2025-03-01',
    { contractType: 'fixed_term', termEnd: '2026-02-28' },
    {
      noticeGivenBy: 'tenant',
      noticeDate: '2025-10-20',
      lastDay: '2025-12-31',
    },
  )
  // Its contract isn't made, so that marking it would change it.
  const future = await tenancyOn('2027-06-01', { contractMade: null })
  await removePlus('annika')
  return {
    returnId,
    feeId,
    financingId,
    usageId,
    rentExceptionId,
    chargeExceptionId,
    usageExceptionId,
    kuusikuja,
    fixedTerm,
    future,
  }
}

type Rows = Awaited<ReturnType<typeof readOnlyRows>>

/** Each recording write of a repository, by its method. */
const repositoryWrites: [string, (rows: Rows) => Promise<unknown>][] = [
  [
    'transactions.create',
    () =>
      transactionRepository(db).create('annika', koivupolku, repair, null, now),
  ],
  [
    'transactions.update',
    () =>
      transactionRepository(db).update(
        'annika',
        koivupolku,
        entry,
        { ...repair, amount: 1 },
        { kind: 'remove' },
        now,
      ),
  ],
  [
    'transactions.delete',
    () => transactionRepository(db).delete('annika', koivupolku, entry),
  ],
  [
    'documents.add',
    () =>
      documentRepository(db).add(
        'annika',
        koivupolku,
        statement,
        {
          key: 'attachments/x',
          contentType: 'application/pdf',
          size: 1000,
          filename: 'x.pdf',
        },
        now,
      ),
  ],
  [
    'documents.update',
    () =>
      documentRepository(db).update(
        'annika',
        document,
        { ...statement, name: 'Uusi' },
        now,
      ),
  ],
  ['documents.remove', () => documentRepository(db).remove('annika', document)],
  [
    'payments.record',
    () =>
      rentPaymentRepository(db).record(
        'annika',
        koivupolku,
        {
          tenancyId: tenancy,
          month: '2027-01',
          amount: 100,
          paidOn: '2027-01-10',
        },
        now,
      ),
  ],
  [
    'payments.remove',
    () => rentPaymentRepository(db).remove('annika', koivupolku, payment),
  ],
  [
    // The year as read, so only the plan rule in the statement can refuse.
    'payments.recordMonths',
    () =>
      rentPaymentRepository(db).recordMonths(
        'annika',
        koivupolku,
        {
          year: 2026,
          payments: { count: 0, sum: 0 },
          tenancies: [{ id: tenancy, validFrom: '2026-01-01', validTo: null }],
        },
        [
          {
            tenancyId: tenancy,
            month: '2026-02',
            amount: 89000,
            paidOn: '2026-02-05',
          },
        ],
        now,
      ),
  ],
  [
    'deposits.record',
    (rows) =>
      repos.deposits.record(
        'annika',
        rows.kuusikuja,
        rows.fixedTerm,
        { returnedOn: '2026-01-10', rentKept: 0, damageKept: 0, note: null },
        [],
        now,
      ),
  ],
  [
    'deposits.update',
    (rows) =>
      repos.deposits.update(
        'annika',
        koivupolku,
        rows.returnId,
        { returnedOn: '2026-01-12', rentKept: 0, damageKept: 0, note: 'x' },
        [],
        now,
      ),
  ],
  [
    'deposits.remove',
    (rows) => repos.deposits.remove('annika', koivupolku, rows.returnId),
  ],
  [
    'tenancies.createWithRent',
    () =>
      repos.tenancies.createWithRent(
        'annika',
        koivupolku,
        { ...tenant, validFrom: '2024-01-01' },
        80000,
        now,
        {
          noticeGivenBy: 'tenant',
          noticeDate: '2024-10-20',
          lastDay: '2024-12-31',
        },
      ),
  ],
  [
    'tenancies.update',
    () =>
      repos.tenancies.update(
        'annika',
        koivupolku,
        tenancy,
        {
          ...tenant,
          tenants: [tenantNamed('Aino Virta')],
          validFrom: '2026-01-01',
        },
        { validTo: null, expectedValidTo: null },
        now,
      ),
  ],
  [
    'tenancies.markContractMade',
    (rows) =>
      repos.tenancies.markContractMade(
        'annika',
        rows.kuusikuja,
        rows.future,
        '2027-01-10',
        now,
      ),
  ],
  [
    'tenancies.end',
    () =>
      repos.tenancies.end(
        'annika',
        koivupolku,
        tenancy,
        {
          noticeGivenBy: 'tenant',
          noticeDate: '2027-01-10',
          lastDay: '2027-03-31',
        },
        now,
      ),
  ],
  [
    'tenancies.cancelEnding',
    (rows) =>
      repos.tenancies.cancelEnding(
        'annika',
        rows.kuusikuja,
        { id: rows.fixedTerm, validFrom: '2025-03-01', termEnd: '2026-02-28' },
        now,
      ),
  ],
  [
    'tenancies.correctEnding',
    (rows) =>
      repos.tenancies.correctEnding(
        'annika',
        rows.kuusikuja,
        rows.fixedTerm,
        {
          noticeGivenBy: 'tenant',
          noticeDate: '2025-10-20',
          lastDay: '2025-12-15',
        },
        { validFrom: '2025-03-01', validTo: '2025-12-31' },
        now,
      ),
  ],
  [
    'tenancies.removeMistaken',
    (rows) =>
      repos.tenancies.removeMistaken('annika', rows.kuusikuja, rows.future),
  ],
  [
    'tenancies.setRent',
    () =>
      repos.tenancies.setRent({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        amount: 95000,
        from: '2026-09-01',
        latestStart: '2026-06-01',
      }),
  ],
  [
    'tenancies.setRentAccount',
    () =>
      repos.tenancies.setRentAccount({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        iban: 'FI2112345600000785',
        holder: 'Annika Laine',
        candidate: '482039152',
        now,
      }),
  ],
  [
    'tenancies.undoLatestRent',
    () =>
      repos.tenancies.undoLatestRent({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        latestStart: '2026-06-01',
        previousStart: '2026-01-01',
      }),
  ],
  [
    'tenancies.setRentException',
    () =>
      repos.tenancies.setRentException({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        month: '2026-04',
        amount: 40000,
        note: null,
      }),
  ],
  [
    'tenancies.removeRentException',
    (rows) =>
      repos.tenancies.removeRentException({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        id: rows.rentExceptionId,
      }),
  ],
  [
    'tenancies.setOccupants',
    () =>
      repos.tenancies.setOccupants({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        persons: 3,
        from: '2026-09-01',
        latestStart: '2026-06-01',
      }),
  ],
  [
    'tenancies.undoOccupants',
    () =>
      repos.tenancies.undoOccupants({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        latestStart: '2026-06-01',
        previousStart: '2026-01-01',
      }),
  ],
  [
    'tenancies.addFee',
    () =>
      repos.tenancies.addFee({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        kind: 'sauna',
        basis: 'fixed',
        description: null,
        amount: 1000,
        from: '2026-01-01',
      }),
  ],
  [
    'tenancies.setFeeAmount',
    (rows) =>
      repos.tenancies.setFeeAmount({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        feeId: rows.feeId,
        amount: 2500,
        from: '2026-06-01',
        latestStart: '2026-01-01',
      }),
  ],
  [
    'tenancies.undoFeeChange',
    (rows) =>
      repos.tenancies.undoFeeChange({
        actorId: 'annika',
        propertyId: koivupolku,
        tenancyId: tenancy,
        feeId: rows.feeId,
        latestStart: '2026-01-01',
        previousStart: null,
      }),
  ],
  [
    'amounts.setAmount',
    () =>
      repos.amounts.setAmount({
        propertyId: koivupolku,
        actorId: 'annika',
        kind: 'maintenance_charge',
        amount: 21000,
        from: '2026-06-01',
        latestStart: '2026-01-01',
      }),
  ],
  [
    'amounts.undoLatestAmount',
    () =>
      repos.amounts.undoLatestAmount({
        propertyId: koivupolku,
        actorId: 'annika',
        kind: 'maintenance_charge',
        latestStart: '2026-01-01',
        previousStart: null,
      }),
  ],
  [
    'amounts.addFinancingCharge',
    () =>
      repos.amounts.addFinancingCharge({
        propertyId: koivupolku,
        actorId: 'annika',
        chargeId: crypto.randomUUID(),
        name: 'Putkiremontti',
        amount: 3000,
        from: '2026-01-01',
      }),
  ],
  [
    'amounts.renameFinancingCharge',
    (rows) =>
      repos.amounts.renameFinancingCharge({
        propertyId: koivupolku,
        actorId: 'annika',
        chargeId: rows.financingId,
        name: 'Putkiremontti',
      }),
  ],
  [
    'amounts.setTreatment',
    () =>
      repos.amounts.setTreatment({
        propertyId: koivupolku,
        actorId: 'annika',
        treatment: 'capitalised',
        from: '2026-06-01',
        latestStart: '2026-01-01',
      }),
  ],
  [
    'amounts.setTreatmentBefore',
    () =>
      repos.amounts.setTreatmentBefore({
        propertyId: koivupolku,
        actorId: 'annika',
        treatment: 'capitalised',
        from: '2025-06-01',
        firstStart: '2026-01-01',
        firstValue: 'income_recognised',
      }),
  ],
  [
    'amounts.undoLatestTreatment',
    () =>
      repos.amounts.undoLatestTreatment({
        propertyId: koivupolku,
        actorId: 'annika',
        latestStart: '2026-01-01',
        previousStart: null,
      }),
  ],
  [
    'amounts.setException',
    () =>
      repos.amounts.setException({
        propertyId: koivupolku,
        actorId: 'annika',
        kind: 'maintenance_charge',
        month: '2026-04',
        amount: 9000,
        note: null,
      }),
  ],
  [
    'amounts.removeException',
    (rows) =>
      repos.amounts.removeException({
        propertyId: koivupolku,
        actorId: 'annika',
        id: rows.chargeExceptionId,
      }),
  ],
  [
    'usage.add',
    () =>
      repos.usage.add({
        actorId: 'annika',
        propertyId: koivupolku,
        kind: 'sauna',
        basis: 'fixed',
        description: null,
        amount: 1000,
        from: '2026-01-01',
      }),
  ],
  [
    'usage.setAmount',
    (rows) =>
      repos.usage.setAmount({
        actorId: 'annika',
        propertyId: koivupolku,
        chargeId: rows.usageId,
        amount: 2500,
        from: '2026-06-01',
        latestStart: '2026-01-01',
      }),
  ],
  [
    'usage.undoLatest',
    (rows) =>
      repos.usage.undoLatest({
        actorId: 'annika',
        propertyId: koivupolku,
        chargeId: rows.usageId,
        latestStart: '2026-01-01',
        previousStart: null,
      }),
  ],
  [
    'usage.setException',
    (rows) =>
      repos.usage.setException({
        actorId: 'annika',
        propertyId: koivupolku,
        chargeId: rows.usageId,
        month: '2026-04',
        amount: 1500,
        note: null,
      }),
  ],
  [
    'usage.removeException',
    (rows) =>
      repos.usage.removeException({
        actorId: 'annika',
        propertyId: koivupolku,
        id: rows.usageExceptionId,
      }),
  ],
  [
    'tenancies.create',
    () =>
      repos.tenancies.create(
        'annika',
        koivupolku,
        { ...tenant, validFrom: '2024-01-01' },
        now,
      ),
  ],
]

/**
 * The repositories whose writes record on a flat, by the names the lists
 * use. Every method of theirs is a guarded write above or listed below.
 */
const recordingRepositories = {
  transactions: transactionRepository(db),
  documents: documentRepository(db),
  payments: rentPaymentRepository(db),
  deposits: depositReturnRepository(db),
  tenancies: tenancyRepository(db),
  amounts: recurringAmountRepository(db),
  usage: usageChargeRepository(db),
}

/** The methods of the recording repositories that write nothing. */
const notRecording = [
  // The builders of a period change write nothing themselves: the writes
  // that apply them (setAmount, addFinancingCharge, …) are listed above, and
  // prove the guard of the same statement.
  'amounts.amountChange',
  'amounts.addFinancingChargeChange',
  'amounts.exceptionChange',
  'usage.addChange',
  'usage.amountChange',
  'usage.exceptionChange',
  'transactions.forPropertyYear',
  'transactions.forYearSummary',
  'transactions.forStatistics',
  'transactions.forProperties',
  'transactions.latest',
  'transactions.categoryTotalSince',
  'transactions.years',
  'transactions.get',
  'transactions.receiptForAccess',
  'transactions.quotaAllows',
  'documents.forProperties',
  'documents.quotaAllows',
  'documents.listForProperty',
  'documents.leasesOfTenancy',
  'documents.latestForProperty',
  'documents.countForProperty',
  'documents.findForAccess',
  'documents.findDetails',
  'payments.forProperty',
  'payments.forProperties',
  'payments.forMonth',
  'payments.paidByMonth',
  'payments.isFromDeposit',
  'deposits.forTenancies',
  'deposits.forTenancy',
  'deposits.forProperties',
  'deposits.forPropertiesYear',
  'tenancies.forProperty',
  'tenancies.forProperties',
  'tenancies.periodsOf',
  'tenancies.periodsFor',
  'tenancies.rentExceptionsFor',
  'tenancies.rentsFor',
  'tenancies.occupantsFor',
  'tenancies.feesFor',
  'tenancies.paymentMonths',
  'tenancies.get',
  'tenancies.versionOf',
  'tenancies.rentAccount',
  'tenancies.rentAccountsFor',
  'tenancies.latestRentAccount',
  'tenancies.currentFor',
  'amounts.forProperty',
  'amounts.forProperties',
  'usage.forProperty',
  'usage.forProperties',
]

describe('Recording repository methods', () => {
  // A write added to a recording repository fails here until it is in
  // repositoryWrites, where the test below proves its guard, or, if it
  // records nothing, in notRecording.
  test('each is a guarded write or writes nothing', () => {
    const methods = Object.entries(recordingRepositories).flatMap(
      ([name, repository]) =>
        Object.keys(repository).map((method) => `${name}.${method}`),
    )
    const listed = [...repositoryWrites.map(([name]) => name), ...notRecording]
    expect(methods.filter((method) => !listed.includes(method))).toEqual([])
    expect(listed.filter((method) => !methods.includes(method))).toEqual([])
  })
})

describe('The guard inside each recording write', () => {
  // Each write straight to its repository, past the server logic's check
  // before it, so only the plan rule in the statement itself can refuse it.
  // One test per write, so each would change its rows without the rule.
  test.each(repositoryWrites.map(([name, write]) => ({ name, write })))(
    'refuses $name on a read-only flat',
    async ({ write }) => {
      const rows = await readOnlyRows()
      expect(Object.values(rows)).not.toContain('')
      const before = await snapshot()

      expect(changed(await write(rows))).toBe(false)
      expect(await snapshot()).toEqual(before)
    },
  )
})
