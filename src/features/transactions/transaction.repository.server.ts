// A flat's entries and their receipts (openspec: transactions). Writes run in
// one atomically() batch and carry the owner check in their statements, so a
// role lost between the read and the write changes nothing. The caller stores
// and deletes the receipt files; this module returns the keys it removed.
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lte,
  or,
  sql,
  sum,
} from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import { inChunks } from '#/server/db/chunks'
import {
  properties,
  receipts,
  transactions,
  user,
  type ImprovementDeduction,
  type TransactionCategory,
  type TransactionType,
} from '#/server/db/schema'
import { deductionToStore } from './deduction'
import { fitsStorageQuota, quotaAllows } from '#/server/db/storage-usage'
import { personName } from '#/server/db/person-name'
import { mayRecord } from '#/server/db/plan'
import { atomically, type Db } from '#/server/platform/db.server'

export interface TransactionFields {
  type: TransactionType
  category: TransactionCategory
  /** Positive, in cents. */
  amount: number
  date: IsoDate
  note: string | null
  /** Set for an improvement only; any other category stores null. */
  improvementDeduction: ImprovementDeduction | null
}

export interface ReceiptFields {
  key: string
  contentType: string
  size: number
  filename: string
}

export interface TransactionRow extends TransactionFields {
  id: string
  hasReceipt: boolean
}

/** An entry of one of several flats, for the year summary. */
export interface FlatTransaction extends TransactionFields {
  id: string
  propertyId: string
}

/** An entry as the statistics read it: no note, receipt or deduction choice. */
export interface StatisticsEntry {
  propertyId: string
  category: TransactionCategory
  amount: number
  date: IsoDate
}

/** An entry of the data export, with its receipt's details if it has one. */
export interface ExportTransaction extends FlatTransaction {
  receipt: {
    id: string
    filename: string
    contentType: string
    size: number
  } | null
}

export interface Receipt {
  id: string
  contentType: string
  size: number
  filename: string
  createdAt: Date
}

/** A row of a year's list, with who logged it. */
export interface YearEntry extends TransactionRow {
  createdBy: { id: string; name: string | null }
}

export interface TransactionDetails extends TransactionFields {
  id: string
  propertyId: string
  createdBy: { id: string; name: string | null }
  createdAt: Date
  receipt: Receipt | null
}

/** What happens to an entry's receipt in an update. */
export type ReceiptChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; receipt: ReceiptFields }

export function transactionRepository(db: Db) {
  /**
   * The actor may record on the flat: an owner within their plan (openspec:
   * plus). The check inside each write.
   */
  const mayRecordOn = (actorId: string, propertyId: unknown) =>
    mayRecord(db, actorId, propertyId)

  /** The entry belongs to the flat and the actor owns it. */
  const ownedEntry = (actorId: string, propertyId: string, id: string) =>
    and(
      eq(transactions.id, id),
      eq(transactions.propertyId, propertyId),
      mayRecordOn(actorId, propertyId),
    )

  /** Inserts a receipt for an entry that exists in the actor's flat. */
  const insertReceipt = (
    actorId: string,
    propertyId: string,
    transactionId: string,
    receipt: ReceiptFields,
    now: Date,
  ) =>
    db.insert(receipts).select(
      db
        .select({
          id: sql<string>`${crypto.randomUUID()}`.as('id'),
          transactionId: transactions.id,
          key: sql<string>`${receipt.key}`.as('key'),
          contentType: sql<string>`${receipt.contentType}`.as('content_type'),
          size: sql<number>`${receipt.size}`.as('size'),
          filename: sql<string>`${receipt.filename}`.as('filename'),
          uploadedBy: sql<string>`${actorId}`.as('uploaded_by'),
          createdAt: sql<number>`${now.getTime()}`.as('created_at'),
        })
        .from(transactions)
        .where(
          and(
            ownedEntry(actorId, propertyId, transactionId),
            fitsStorageQuota(
              db,
              actorId,
              propertyId,
              receipt.size,
              transactionId,
            ),
          ),
        ),
    )

  return {
    /** The year's entries, newest first. */
    async forPropertyYear(
      propertyId: string,
      year: number,
    ): Promise<YearEntry[]> {
      const rows = await db
        .select({
          id: transactions.id,
          type: transactions.type,
          category: transactions.category,
          amount: transactions.amount,
          date: transactions.date,
          note: transactions.note,
          improvementDeduction: transactions.improvementDeduction,
          receiptId: receipts.id,
          createdBy: { id: user.id, name: user.name },
        })
        .from(transactions)
        .innerJoin(user, eq(user.id, transactions.createdBy))
        .leftJoin(receipts, eq(receipts.transactionId, transactions.id))
        .where(
          and(
            eq(transactions.propertyId, propertyId),
            gte(transactions.date, `${String(year)}-01-01`),
            lte(transactions.date, `${String(year)}-12-31`),
          ),
        )
        .orderBy(desc(transactions.date), desc(transactions.createdAt))
      return rows.map(({ receiptId, ...row }) => ({
        ...row,
        hasReceipt: receiptId !== null,
      }))
    },

    /**
     * The entries of the flats dated from `from` on, all years, without notes
     * and receipts (openspec: statistics). One query per chunk of flats, so
     * the number of queries doesn't grow with the years.
     */
    async forStatistics(
      propertyIds: string[],
      from: IsoDate,
    ): Promise<StatisticsEntry[]> {
      return inChunks(propertyIds, (chunk) =>
        db
          .select({
            propertyId: transactions.propertyId,
            category: transactions.category,
            amount: transactions.amount,
            date: transactions.date,
          })
          .from(transactions)
          .where(
            and(
              inArray(transactions.propertyId, chunk),
              gte(transactions.date, from),
            ),
          ),
      )
    },

    /**
     * What the year summary reads of the flats, newest first, with no
     * receipts: the year's entries, and the improvements deducted in tenths
     * dated in the nine years before, whose tenths run into the year (a null
     * choice is read as the ten-year deduction, see deductionOf()). One
     * query, so the summary's query count stays fixed.
     */
    async forYearSummary(
      propertyIds: string[],
      year: number,
    ): Promise<FlatTransaction[]> {
      if (propertyIds.length === 0) {
        return []
      }
      return db
        .select({
          id: transactions.id,
          propertyId: transactions.propertyId,
          type: transactions.type,
          category: transactions.category,
          amount: transactions.amount,
          date: transactions.date,
          note: transactions.note,
          improvementDeduction: transactions.improvementDeduction,
        })
        .from(transactions)
        .where(
          and(
            inArray(transactions.propertyId, propertyIds),
            or(
              and(
                gte(transactions.date, `${String(year)}-01-01`),
                lte(transactions.date, `${String(year)}-12-31`),
              ),
              and(
                eq(transactions.category, 'improvement'),
                or(
                  eq(transactions.improvementDeduction, 'ten_year'),
                  isNull(transactions.improvementDeduction),
                ),
                gte(transactions.date, `${String(year - 9)}-01-01`),
                lte(transactions.date, `${String(year - 1)}-12-31`),
              ),
            ),
          ),
        )
        .orderBy(desc(transactions.date), desc(transactions.createdAt))
    },

    /**
     * Every entry of the flats, all years, oldest first, each with its
     * receipt's details (an entry without a receipt is kept), for the data
     * export.
     */
    async forProperties(propertyIds: string[]): Promise<ExportTransaction[]> {
      const rows = await inChunks(propertyIds, (chunk) =>
        db
          .select({
            id: transactions.id,
            propertyId: transactions.propertyId,
            type: transactions.type,
            category: transactions.category,
            amount: transactions.amount,
            date: transactions.date,
            note: transactions.note,
            improvementDeduction: transactions.improvementDeduction,
            receiptId: receipts.id,
            receiptFilename: receipts.filename,
            receiptContentType: receipts.contentType,
            receiptSize: receipts.size,
          })
          .from(transactions)
          .leftJoin(receipts, eq(receipts.transactionId, transactions.id))
          .where(inArray(transactions.propertyId, chunk))
          .orderBy(asc(transactions.date), asc(transactions.createdAt)),
      )
      // Each chunk is in order; the sort is stable, so ties keep it.
      return rows
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(
          ({
            receiptId,
            receiptFilename,
            receiptContentType,
            receiptSize,
            ...entry
          }) => ({
            ...entry,
            receipt:
              receiptId === null
                ? null
                : {
                    id: receiptId,
                    filename: receiptFilename ?? '',
                    contentType: receiptContentType ?? '',
                    size: receiptSize ?? 0,
                  },
          }),
        )
    },

    /** The flat's latest entries by date, newest first. */
    async latest(propertyId: string, limit: number): Promise<TransactionRow[]> {
      const rows = await db
        .select({
          id: transactions.id,
          type: transactions.type,
          category: transactions.category,
          amount: transactions.amount,
          date: transactions.date,
          note: transactions.note,
          improvementDeduction: transactions.improvementDeduction,
          receiptId: receipts.id,
        })
        .from(transactions)
        .leftJoin(receipts, eq(receipts.transactionId, transactions.id))
        .where(eq(transactions.propertyId, propertyId))
        .orderBy(desc(transactions.date), desc(transactions.createdAt))
        .limit(limit)
      return rows.map(({ receiptId, ...row }) => ({
        ...row,
        hasReceipt: receiptId !== null,
      }))
    },

    /**
     * How many entries of `category` the flat has dated on or after `from`,
     * and their total in cents (openspec: "Water charge entries are warned
     * about").
     */
    async categoryTotalSince(
      propertyId: string,
      category: TransactionCategory,
      from: IsoDate,
    ): Promise<{ count: number; total: number }> {
      const [row] = await db
        .select({ count: count(), total: sum(transactions.amount) })
        .from(transactions)
        .where(
          and(
            eq(transactions.propertyId, propertyId),
            eq(transactions.category, category),
            gte(transactions.date, from),
          ),
        )
      return { count: row.count, total: Number(row.total ?? 0) }
    },

    /** The years that have entries, newest first. */
    async years(propertyId: string): Promise<number[]> {
      const rows = await db
        .selectDistinct({ date: transactions.date })
        .from(transactions)
        .where(eq(transactions.propertyId, propertyId))
      const years = new Set(rows.map((row) => Number(row.date.slice(0, 4))))
      return [...years].sort((a, b) => b - a)
    },

    /** An entry with its author and receipt, or null. */
    async get(transactionId: string): Promise<TransactionDetails | null> {
      const row = await db
        .select({
          entry: transactions,
          authorName: personName(),
          receipt: receipts,
        })
        .from(transactions)
        .innerJoin(user, eq(user.id, transactions.createdBy))
        .leftJoin(receipts, eq(receipts.transactionId, transactions.id))
        .where(eq(transactions.id, transactionId))
        .get()
      if (!row) {
        return null
      }
      const { entry, receipt } = row
      return {
        id: entry.id,
        propertyId: entry.propertyId,
        type: entry.type,
        category: entry.category,
        amount: entry.amount,
        date: entry.date,
        note: entry.note,
        improvementDeduction: entry.improvementDeduction,
        createdBy: { id: entry.createdBy, name: row.authorName },
        createdAt: entry.createdAt,
        receipt: receipt
          ? {
              id: receipt.id,
              contentType: receipt.contentType,
              size: receipt.size,
              filename: receipt.filename,
              createdAt: receipt.createdAt,
            }
          : null,
      }
    },

    /**
     * Logs an entry, with its receipt. Null when the actor isn't an owner or
     * the receipt doesn't fit their storage quota; nothing is written then.
     */
    async create(
      actorId: string,
      propertyId: string,
      fields: TransactionFields,
      receipt: ReceiptFields | null,
      now: Date,
    ): Promise<string | null> {
      const id = crypto.randomUUID()
      const insert = db
        .insert(transactions)
        .select(
          db
            .select({
              id: sql<string>`${id}`.as('id'),
              propertyId: properties.id,
              type: sql<TransactionType>`${fields.type}`.as('type'),
              category: sql<TransactionCategory>`${fields.category}`.as(
                'category',
              ),
              amount: sql<number>`${fields.amount}`.as('amount'),
              date: sql<string>`${fields.date}`.as('date'),
              note: sql<string | null>`${fields.note}`.as('note'),
              improvementDeduction:
                sql<ImprovementDeduction | null>`${deductionToStore(fields)}`.as(
                  'improvement_deduction',
                ),
              createdBy: sql<string>`${actorId}`.as('created_by'),
              createdAt: sql<number>`${now.getTime()}`.as('created_at'),
              updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
            })
            .from(properties)
            .where(
              and(
                eq(properties.id, propertyId),
                mayRecordOn(actorId, propertyId),
                receipt
                  ? fitsStorageQuota(db, actorId, propertyId, receipt.size)
                  : undefined,
              ),
            ),
        )
        .returning({ id: transactions.id })
      if (!receipt) {
        const [inserted] = await atomically(db, [insert])
        return inserted.length > 0 ? id : null
      }
      const [inserted] = await atomically(db, [
        insert,
        insertReceipt(actorId, propertyId, id, receipt, now),
      ])
      return inserted.length > 0 ? id : null
    },

    /**
     * Updates an entry of the flat and its receipt; a replacement that
     * doesn't fit the storage quota changes nothing. Returns whether it
     * applied and the keys of the receipt files it removed, which the caller
     * deletes from storage.
     */
    async update(
      actorId: string,
      propertyId: string,
      transactionId: string,
      fields: TransactionFields,
      change: ReceiptChange,
      now: Date,
    ): Promise<{ applied: boolean; removedKeys: string[] }> {
      // A replacement must fit the quota, or nothing changes.
      const fits =
        change.kind === 'replace'
          ? fitsStorageQuota(
              db,
              actorId,
              propertyId,
              change.receipt.size,
              transactionId,
            )
          : undefined
      const update = db
        .update(transactions)
        .set({
          ...fields,
          improvementDeduction: deductionToStore(fields),
          updatedAt: now,
        })
        .where(and(ownedEntry(actorId, propertyId, transactionId), fits))
        .returning({ id: transactions.id })
      if (change.kind === 'keep') {
        const [updated] = await atomically(db, [update])
        return { applied: updated.length > 0, removedKeys: [] }
      }
      const remove = db
        .delete(receipts)
        .where(
          and(
            eq(receipts.transactionId, transactionId),
            exists(
              db
                .select({ one: sql`1` })
                .from(transactions)
                .where(ownedEntry(actorId, propertyId, transactionId)),
            ),
            fits,
          ),
        )
        .returning({ key: receipts.key })
      if (change.kind === 'remove') {
        const [updated, removed] = await atomically(db, [update, remove])
        return {
          applied: updated.length > 0,
          removedKeys: removed.map((row) => row.key),
        }
      }
      const [updated, removed] = await atomically(db, [
        update,
        remove,
        insertReceipt(actorId, propertyId, transactionId, change.receipt, now),
      ])
      return {
        applied: updated.length > 0,
        removedKeys: removed.map((row) => row.key),
      }
    },

    /** Deletes an entry of the flat; returns whether it applied and its file. */
    async delete(
      actorId: string,
      propertyId: string,
      transactionId: string,
    ): Promise<{ applied: boolean; removedKeys: string[] }> {
      const [removed, deleted] = await atomically(db, [
        db
          .delete(receipts)
          .where(
            and(
              eq(receipts.transactionId, transactionId),
              exists(
                db
                  .select({ one: sql`1` })
                  .from(transactions)
                  .where(ownedEntry(actorId, propertyId, transactionId)),
              ),
            ),
          )
          .returning({ key: receipts.key }),
        db
          .delete(transactions)
          .where(ownedEntry(actorId, propertyId, transactionId))
          .returning({ id: transactions.id }),
      ])
      return {
        applied: deleted.length > 0,
        removedKeys: removed.map((row) => row.key),
      }
    },

    /** A receipt with its file key and its entry's flat, for serving it. */
    async receiptForAccess(
      receiptId: string,
    ): Promise<
      | (Receipt & { key: string; propertyId: string; transactionId: string })
      | null
    > {
      const row = await db
        .select({
          receipt: receipts,
          propertyId: transactions.propertyId,
        })
        .from(receipts)
        .innerJoin(transactions, eq(transactions.id, receipts.transactionId))
        .where(eq(receipts.id, receiptId))
        .get()
      if (!row) {
        return null
      }
      const { receipt } = row
      return {
        id: receipt.id,
        key: receipt.key,
        contentType: receipt.contentType,
        size: receipt.size,
        filename: receipt.filename,
        createdAt: receipt.createdAt,
        transactionId: receipt.transactionId,
        propertyId: row.propertyId,
      }
    },

    /**
     * Whether a file of `size` bytes fits the quotas it would count toward
     * ("Storage quota by plan"), not counting the receipt of `replacing`.
     */
    quotaAllows(
      userId: string,
      propertyId: string,
      size: number,
      replacing?: string,
    ) {
      return quotaAllows(db, userId, propertyId, size, replacing)
    },
  }
}

export type TransactionRepository = ReturnType<typeof transactionRepository>
