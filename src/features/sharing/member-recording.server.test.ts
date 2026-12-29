// What a member with recording rights may do, through the features' own
// server logic (openspec: sharing, "What a member with recording rights may
// do"). Annika owns the flat with Plus; Jussi is a member with the right.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeOwnership } from '#/features/ownership/ownership.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { setFinancingTreatment } from '#/features/recurring-amounts/recurring-amounts.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  getRentMonth,
  recordRentPayment,
} from '#/features/rent-payments/rent-payments.server'
import { rentMonth } from '#/features/rent-payments/status'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { createTransaction } from '#/features/transactions/transactions.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { createCaptureSender } from '#/server/platform/mailer.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { emailSchema } from '#/features/authentication/schemas'
import { sharingRepository } from './sharing.repository.server'
import { inviteToProperty, type SharingDeps } from './sharing.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 15 January 2027 at noon in Finland.
const now = new Date(Date.UTC(2027, 0, 15, 10, 0, 0))

let flat = ''
let tenancy = ''

function deps(userId: string) {
  return {
    userId,
    transactions: transactionRepository(db),
    payments: rentPaymentRepository(db),
    amounts: recurringAmountRepository(db),
    tenancies: tenancyRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    storage: createR2Storage(env.FILES),
    log: createCaptureLogger().log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const sharingDeps = (userId: string): SharingDeps => ({
  user: { id: userId, email: `${userId}@example.com`, name: userId },
  sharing: sharingRepository(db),
  properties: propertyRepository(db),
  sendEmail: createCaptureSender({ log: false }),
  log: createCaptureLogger().log,
  changes: changeRepository(db),
  notify: ignoreChangeNotifications,
  now: () => now,
  consumeLimit: (key, rule) => consumeLimit(db, key, rule, now),
  locale: 'fi',
  appUrl: 'https://kotivalo.example',
})

const vesimaksu = {
  type: 'expense' as const,
  category: 'water_charge' as const,
  improvementDeduction: null,
  amount: 4500,
  date: '2027-01-10',
  note: null,
}

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    'rent_payments',
    'transactions',
    'financing_treatments',
    'tenancy_rents',
    'tenancies',
    'ownership_periods',
    'property_invitations',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'jussi']) {
    await addTestUser(id)
  }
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
  const created = await tenancyRepository(db).createWithRent(
    'annika',
    flat,
    {
      tenants: [tenantNamed('Aino Koski')],

      contractType: 'open_ended',
      contractMade: '2025-02-12',
      termEnd: null,
      dueDay: 5,
      deposit: null,
      validFrom: '2026-01-01',
    },
    89000,
    now,
  )
  if (created.outcome !== 'created') {
    throw new Error('the tenancy was not created')
  }
  tenancy = created.id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at, recording_granted_at) VALUES (?, 'jussi', 'member', 0, 1)",
  )
    .bind(flat)
    .run()
})

describe('What a member with recording rights may do', () => {
  test('A member with recording rights logs an entry', async () => {
    const result = await createTransaction(deps('jussi'), flat, vesimaksu, null)

    expect(result.ok).toBe(true)
    expect(await recordedChanges(flat)).toContainEqual([
      'transaction.created',
      result.ok ? result.transactionId : '',
      'jussi',
    ])
  })

  test('A member with recording rights records a rent payment', async () => {
    const result = await recordRentPayment(deps('jussi'), flat, {
      tenancyId: tenancy,
      month: '2027-01',
      amount: 89000,
      paidOn: '2027-01-03',
    })

    expect(result.ok).toBe(true)
    const january = await getRentMonth(deps('jussi'), flat, tenancy, '2027-01')
    if (!january.ok) {
      throw new Error('January 2027 was not found')
    }
    expect(rentMonth(january.tenancy, '2027-01', january).status).toEqual({
      kind: 'paid',
      on: '2027-01-03',
    })
  })

  test('A member with recording rights sets the financing charge treatment', async () => {
    const result = await setFinancingTreatment(deps('jussi'), flat, {
      treatment: 'capitalised',
      from: '2027-01-01',
    })

    expect(result.ok).toBe(true)
  })

  test("A member with recording rights can't change ownership", async () => {
    const result = await changeOwnership(
      { ...deps('jussi'), userId: 'jussi' },
      flat,
      {
        from: '2027-01-01',
        reason: 'sale',
        split: [
          { userId: 'annika', share: 5000 },
          { userId: 'jussi', share: 5000 },
        ],
        removeAccess: [],
      },
    )

    expect(result).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await ownershipRepository(db).history(flat)).periods).toHaveLength(
      1,
    )
  })

  test("A member with recording rights can't invite", async () => {
    const result = await inviteToProperty(
      sharingDeps('jussi'),
      flat,
      emailSchema.parse('liisa@example.com'),
    )

    expect(result).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(
      await env.DB.prepare('SELECT COUNT(*) AS n FROM property_invitations')
        .first<{ n: number }>()
        .then((row) => row?.n),
    ).toBe(0)
  })
})
