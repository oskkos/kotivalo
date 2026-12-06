// Every recording write refused on a read-only flat, through the features'
// own server logic (openspec: plus, "What a read-only flat allows"). A new
// recording write gets a row in `writes`.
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
import { documentRepository } from '#/features/documents/document.repository.server'
import {
  addDocument,
  deleteDocument,
  updateDocument,
} from '#/features/documents/documents.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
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
  recordRentPayment,
} from '#/features/rent-payments/rent-payments.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import {
  addTenantFee,
  cancelTenancyEnding,
  createTenancy,
  endTenancy,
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
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'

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
    payments: rentPaymentRepository(db),
    deposits: depositReturnRepository(db),
    depositReturns: depositReturnRepository(db),
    amounts: recurringAmountRepository(db),
    charges: usageChargeRepository(db),
    usageCharges: usageChargeRepository(db),
    users: userRepository(db),
    collation: 'fi-FI',
    tenancies: tenancyRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    storage: createR2Storage(env.FILES),
    log: capture.log,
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
  amount: 14550,
  date: '2026-11-12',
  note: null,
}

const statement = {
  kind: 'financial_statement' as const,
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
  'tenant_fees',
  'tenant_fee_amounts',
  'recurring_amounts',
  'recurring_amount_exceptions',
  'financing_charges',
  'financing_treatments',
  'usage_charges',
  'usage_charge_amounts',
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
  tenantName: 'Aino Koski',
  tenantPhone: null as string | null,
  tenantEmail: null as string | null,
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
    tenantName: 'Aino Koski',
    tenantPhone: null,
    tenantEmail: null,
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
        tenantName: 'Aino Virta',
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
    const exported = await loadExportData(reader)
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
