// What a user's files take of their storage quota, across receipts and
// documents (openspec: plus, "Storage quota by plan"). One builder so the
// quota is one total (R2's free tier is per account) and the write of each
// kind checks the same sum. Like periods.ts it may use Drizzle: it is plain
// SQL (a UNION ALL, a sum, EXISTS) that works in SQLite and PostgreSQL alike.
//
// A file counts by the flat it belongs to (a receipt through its entry):
// - toward every Plus holder who owns the flat, whoever uploaded it
// - otherwise, when no Plus covers the flat, toward its uploader
// A user's usage is the files that count toward them, each once.
import { and, eq, exists, ne, notExists, or, sql, type SQL } from 'drizzle-orm'
import { alias, unionAll } from 'drizzle-orm/sqlite-core'
import { FREE_STORAGE_BYTES, PLUS_STORAGE_BYTES } from '#/server/files/quota'
import type { Db } from '#/server/platform/db.server'
import { covered, hasPlus } from './plan'
import {
  properties,
  propertyAccess,
  propertyDocuments,
  receipts,
  transactions,
} from './schema'

/**
 * Every stored file, as a subquery with `size`, `uploaded_by` and
 * `property_id`. `replacing` leaves out the receipt of that entry, which a
 * new file is about to replace.
 */
function storedFiles(db: Db, replacing?: string) {
  const receiptRows = db
    .select({
      size: receipts.size,
      uploadedBy: receipts.uploadedBy,
      propertyId: transactions.propertyId,
    })
    .from(receipts)
    .innerJoin(transactions, eq(transactions.id, receipts.transactionId))
    .where(
      replacing === undefined
        ? undefined
        : ne(receipts.transactionId, replacing),
    )
  const documentRows = db
    .select({
      size: propertyDocuments.size,
      uploadedBy: propertyDocuments.uploadedBy,
      propertyId: propertyDocuments.propertyId,
    })
    .from(propertyDocuments)
  return unionAll(receiptRows, documentRows).as('stored_files')
}

/** The bytes that count toward `userId`'s quota, as a select. */
function bytesOf(db: Db, userId: unknown, replacing?: string) {
  const files = storedFiles(db, replacing)
  const owned = alias(propertyAccess, 'usage_access')
  return db
    .select({ bytes: sql<number>`coalesce(sum(${files.size}), 0)` })
    .from(files)
    .where(
      or(
        and(
          hasPlus(db, userId),
          exists(
            db
              .select({ one: sql`1` })
              .from(owned)
              .where(
                and(
                  sql`${owned.propertyId} = ${files.propertyId}`,
                  sql`${owned.userId} = ${userId}`,
                  eq(owned.role, 'owner'),
                ),
              ),
          ),
        ),
        and(
          sql`${files.uploadedBy} = ${userId}`,
          sql`not ${covered(db, sql`${files.propertyId}`)}`,
        ),
      ),
    )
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
        sql`(${bytesOf(db, holderId, replacing)}) + ${size} > ${PLUS_STORAGE_BYTES}`,
      ),
    )
  const uploaderFits = sql`(${bytesOf(db, uploaderId, replacing)}) + ${size} <=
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
  const row = await bytesOf(db, userId, replacing).get()
  return row?.bytes ?? 0
}
