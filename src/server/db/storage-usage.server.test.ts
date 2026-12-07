import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { quotaAllows, usageOf } from './storage-usage'

const db = createDb(env.DB)

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    'receipts',
    'transactions',
    'property_documents',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'jussi', 'matti', 'holder']) {
    await addTestUser(id)
  }
  await grantPlus('annika')
})

/** A flat with the given owners. */
async function flat(id: string, ...owners: string[]) {
  await env.DB.prepare(
    "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)",
  )
    .bind(id)
    .run()
  for (const owner of owners) {
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'owner', 0)",
    )
      .bind(id, owner)
      .run()
  }
}

/** An entry with a receipt of `size` bytes; the entry's id is `id`. */
async function receipt(
  id: string,
  propertyId: string,
  by: string,
  size: number,
) {
  await env.DB.prepare(
    "INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at) VALUES (?, ?, 'expense', 'annual_repair', 1000, '2026-11-12', ?, 0, 0)",
  )
    .bind(id, propertyId, by)
    .run()
  await env.DB.prepare(
    "INSERT INTO receipts (id, transaction_id, key, content_type, size, filename, uploaded_by, created_at) VALUES (?, ?, ?, 'image/jpeg', ?, 'kuitti.jpg', ?, 0)",
  )
    .bind(`r-${id}`, id, `receipts/${id}`, size, by)
    .run()
}

async function document(
  id: string,
  propertyId: string,
  by: string,
  size: number,
) {
  await env.DB.prepare(
    "INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at) VALUES (?, ?, 'other', 'Pöytäkirja', '2026-11-12', ?, 'application/pdf', ?, 'poytakirja.pdf', ?, 0, 0)",
  )
    .bind(id, propertyId, `attachments/${id}`, size, by)
    .run()
}

/** Annika has Plus and owns Kuusikuja with Jussi; Jussi owns Rantatie. */
async function seed() {
  await flat('kuusikuja', 'annika', 'jussi')
  await flat('koivupolku', 'annika')
  await flat('rantatie', 'jussi')
  await receipt('k1', 'kuusikuja', 'jussi', 100)
  await document('k2', 'kuusikuja', 'annika', 200)
  await receipt('a1', 'koivupolku', 'annika', 10)
  await receipt('r1', 'rantatie', 'jussi', 1000)
  await document('r2', 'rantatie', 'jussi', 2000)
}

describe("A user's storage usage", () => {
  test("counts a Plus holder's flats and the uploads to flats no Plus covers", async () => {
    await seed()

    expect(await usageOf(db, 'annika')).toBe(310)
    expect(await usageOf(db, 'jussi')).toBe(3000)
    expect(await usageOf(db, 'annika', 'k1')).toBe(210)
    expect(await usageOf(db, 'jussi', 'r1')).toBe(2000)
  })

  test("is unchanged by other users' files", async () => {
    await seed()
    await flat('mattila', 'matti')
    await receipt('m1', 'mattila', 'matti', 50_000)
    await document('m2', 'mattila', 'matti', 60_000)
    await grantPlus('holder')
    await flat('hallilantie', 'holder')
    await receipt('h1', 'hallilantie', 'holder', 70_000)
    await document('h2', 'hallilantie', 'holder', 80_000)

    expect(await usageOf(db, 'annika')).toBe(310)
    expect(await usageOf(db, 'jussi')).toBe(3000)
    expect(await usageOf(db, 'matti')).toBe(110_000)
    expect(await usageOf(db, 'holder')).toBe(150_000)
    expect(await quotaAllows(db, 'jussi', 'rantatie', 1000)).toBe(true)
  })
})
