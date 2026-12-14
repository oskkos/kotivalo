// A change notification end to end through a real feature (openspec:
// change-notifications): Jussi adds an entry with the real notifier, and
// Annika's device gets it once the work after the response has run.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { createTransaction } from '#/features/transactions/transactions.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import {
  capturedPushes,
  createCapturePushSender,
} from '#/server/platform/push.server'
import {
  CHANGE_NOTIFICATION_TABLES,
  devices,
  person,
  sharedFlat,
} from '#/test/change-notifications.server'
import { grantPlus } from '#/test/plus'
import { emptyTables } from '#/test/users.server'
import { changeNotifier } from './send.server'

const db = createDb(env.DB)

beforeEach(async () => {
  capturedPushes.clear()
  await emptyTables('transactions', ...CHANGE_NOTIFICATION_TABLES)
})

describe('Who gets a change notification', () => {
  test("an entry added through the entries feature reaches a co-owner's device", async () => {
    await person('annika')
    await person('jussi')
    await grantPlus('annika')
    const flat = await sharedFlat('koivupolku', 'Koivupolku 7 A 4', [
      { userId: 'annika' },
      { userId: 'jussi' },
    ])
    const phone = await devices('annika')
    const jussis = await devices('jussi')
    const { log } = createCaptureLogger()
    const after: Promise<unknown>[] = []

    const result = await createTransaction(
      {
        userId: 'jussi',
        transactions: transactionRepository(db),
        properties: propertyRepository(db),
        ownership: ownershipRepository(db),
        sharing: sharingRepository(db),
        storage: createR2Storage(env.FILES),
        log,
        changes: changeRepository(db),
        notify: changeNotifier({
          db,
          log,
          push: { publicKey: '', createSend: createCapturePushSender },
          afterResponse: (promise) => after.push(promise),
        }),
        now: () => new Date(Date.UTC(2027, 0, 6, 10, 0, 0)),
      },
      flat,
      {
        type: 'expense',
        category: 'annual_repair',
        improvementDeduction: null,
        amount: 12000,
        date: '2027-01-05',
        note: null,
      },
      null,
    )

    expect(result.ok).toBe(true)
    expect(after).toHaveLength(1)
    await Promise.all(after)
    expect(capturedPushes.to(phone).map((push) => push.payload)).toEqual([
      expect.objectContaining({
        title: 'Kirjaus lisätty',
        body: 'Jussi · Koivupolku 7 A 4',
        path: '/properties/koivupolku/changes',
      }),
    ])
    expect(capturedPushes.to(jussis)).toEqual([])
  })
})
