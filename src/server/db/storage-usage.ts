// What a user's files take of their storage quota, across receipts and
// documents (openspec: plus, "Storage quota by plan"). One builder so the
// quota is one total (R2's free tier is per account) and the write of each
// kind checks the same sum. Like periods.ts it may use Drizzle: it is plain
// SQL (sums, joins, EXISTS) that works in SQLite and PostgreSQL alike.
//
// A file counts by the flat it belongs to (a receipt through its entry):
// - toward every Plus holder who owns the flat, whoever uploaded it
// - otherwise, when no Plus covers the flat, toward its uploader
// A user's usage is the files that count toward them, each once.
import { and, eq, ne, notExists, or, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { FREE_STORAGE_BYTES, PLUS_STORAGE_BYTES } from '#/server/files/quota'
import type { Db } from '#/server/platform/db.server'
import { covered, hasPlus } from './plan'
import {
  properties,
  propertyAccess,
  propertyDocuments,
  receipts,
  transactions,
  user,
} from './schema'

/**
 * The bytes that count toward `userId`'s quota, as a scalar. `replacing`
 * leaves out the receipt of that entry, which a new file is about to replace.
 *
 * Four sums, each read from the user's own rows by an index: the files of
 * the flats a Plus holder owns (from their `property_access` rows), and the
 * files they uploaded (`uploaded_by`) to flats no Plus covers. The two sets
 * can't overlap, because a Plus holder's own flats are covered, so each file
 * counts once.
 */
function bytesOf(db: Db, userId: unknown, replacing?: string): SQL<number> {
  const owned = alias(propertyAccess, 'usage_access')
  const ownedByHolder = and(
    sql`${owned.userId} = ${userId}`,
    eq(owned.role, 'owner'),
    hasPlus(db, userId),
  )
  const notReplaced =
    replacing === undefined ? undefined : ne(receipts.transactionId, replacing)
  const sum = (size: typeof receipts.size | typeof propertyDocuments.size) =>
    sql<number>`coalesce(sum(${size}), 0)`

  const holderReceipts = db
    .select({ bytes: sum(receipts.size) })
    .from(owned)
    .innerJoin(transactions, eq(transactions.propertyId, owned.propertyId))
    .innerJoin(receipts, eq(receipts.transactionId, transactions.id))
    .where(and(ownedByHolder, notReplaced))
  const holderDocuments = db
    .select({ bytes: sum(propertyDocuments.size) })
    .from(owned)
    .innerJoin(
      propertyDocuments,
      eq(propertyDocuments.propertyId, owned.propertyId),
    )
    .where(ownedByHolder)
  const uploadedReceipts = db
    .select({ bytes: sum(receipts.size) })
    .from(receipts)
    .innerJoin(transactions, eq(transactions.id, receipts.transactionId))
    .where(
      and(
        sql`${receipts.uploadedBy} = ${userId}`,
        sql`not ${covered(db, sql`${transactions.propertyId}`)}`,
        notReplaced,
      ),
    )
  const uploadedDocuments = db
    .select({ bytes: sum(propertyDocuments.size) })
    .from(propertyDocuments)
    .where(
      and(
        sql`${propertyDocuments.uploadedBy} = ${userId}`,
        sql`not ${covered(db, sql`${propertyDocuments.propertyId}`)}`,
      ),
    )
  return sql<number>`((${holderReceipts}) + (${holderDocuments})
    + (${uploadedReceipts}) + (${uploadedDocuments}))`
}

/**
 * The condition that one more file of `size` bytes, uploaded by `uploaderId`
 * to the flat, fits every quota it counts toward: each Plus holder's who owns
 * the flat, or else the uploader's own. Put it inside the write, so parallel
 * uploads can't all pass a check made before them.
 */
export function fitsStorageQuota(
  db: Db,
  uploaderId: string,
  propertyId: unknown,
  size: number,
  replacing?: string,
): SQL {
  const holders = alias(propertyAccess, 'quota_holder')
  const holderId = sql`${holders.userId}`
  const holderOver = db
    .select({ one: sql`1` })
    .from(holders)
    .where(
      and(
        sql`${holders.propertyId} = ${propertyId}`,
        eq(holders.role, 'owner'),
        hasPlus(db, holderId),
        sql`${bytesOf(db, holderId, replacing)} + ${size} > ${PLUS_STORAGE_BYTES}`,
      ),
    )
  const uploaderFits = sql`${bytesOf(db, uploaderId, replacing)} + ${size} <=
    case when ${hasPlus(db, uploaderId)} then ${PLUS_STORAGE_BYTES} else ${FREE_STORAGE_BYTES} end`
  return sql`${notExists(holderOver)} and (${or(covered(db, propertyId), uploaderFits)})`
}

/** `fitsStorageQuota` as a read, for the check before a file is stored. */
export async function quotaAllows(
  db: Db,
  uploaderId: string,
  propertyId: string,
  size: number,
  replacing?: string,
): Promise<boolean> {
  const row = await db
    .select({
      allowed: sql<number>`${fitsStorageQuota(db, uploaderId, properties.id, size, replacing)}`,
    })
    .from(properties)
    .where(eq(properties.id, propertyId))
    .get()
  return Boolean(row?.allowed)
}

/**
 * The bytes that count toward the user's quota, for the account page, not
 * counting the receipt of the entry `replacing`.
 */
export async function usageOf(
  db: Db,
  userId: string,
  replacing?: string,
): Promise<number> {
  const row = await db
    .select({ bytes: bytesOf(db, userId, replacing) })
    .from(user)
    .where(eq(user.id, userId))
    .get()
  return row?.bytes ?? 0
}
