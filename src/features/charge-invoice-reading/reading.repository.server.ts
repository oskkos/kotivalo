// A charge invoice's stored reading and the names remembered from accepted
// invoices (openspec: charge-invoice-reading). Writes carry their guards in
// the statement: the document is the flat's and of the kind `housing_company`,
// and the actor may record on the flat.
import { and, eq, exists, isNull, sql, type SQL } from 'drizzle-orm'
import {
  chargeInvoiceNames,
  chargeInvoiceReadings,
  financingCharges,
  properties,
  propertyDocuments,
  usageCharges,
  type DocumentCategory,
  type DocumentKind,
} from '#/server/db/schema'
import { mayRecord } from '#/server/db/plan'
import {
  atomicBatch,
  type Db,
  type Statement,
} from '#/server/platform/db.server'
import {
  NOTHING_FOUND,
  parseStoredReading,
  stringifyStoredReading,
  type StoredReading,
} from './stored-reading'

/** A document's reading as stored. */
export interface ReadingRow {
  reading: StoredReading
  /** The reading's text in the database, to tell whether it has changed since. */
  stored: string
  pages: number
  /** The pages the reading asked for; null for one read before it was kept. */
  pagesAsked: number | null
  model: string
  readAt: Date
  /** When the correction page was last saved; null if never. */
  reviewedAt: Date | null
  /** When the row last changed, to tell that a reading again is still on it. */
  updatedAt: Date
}

/** The charge a printed name stands for: exactly one id is set. */
export interface RememberedName {
  name: string
  financingChargeId: string | null
  usageChargeId: string | null
}

/** Which of the flat's charges a name is remembered for. */
export type NameTarget =
  { financingChargeId: string } | { usageChargeId: string }

/** What a reading needs of a document: where its file is and what it is. */
export interface ReadableDocument {
  id: string
  propertyId: string
  kind: DocumentKind
  category: DocumentCategory | null
  name: string
  key: string
  size: number
}

export function readingRepository(db: Db) {
  /** The document's reading is still `stored`, as it was found. */
  const unchanged = (documentId: string, stored: string): SQL =>
    exists(
      db
        .select({ one: sql`1` })
        .from(chargeInvoiceReadings)
        .where(
          and(
            eq(chargeInvoiceReadings.documentId, documentId),
            eq(chargeInvoiceReadings.reading, stored),
          ),
        ),
    )

  /**
   * A document without a category gets the reading's, if it has one. The
   * guard keeps a category the user set meanwhile, and the update applies
   * only while `text` is the document's stored reading. Not a change of the
   * flat: `updated_at` stays.
   */
  const fillEmptyCategory = (
    documentId: string,
    reading: StoredReading,
    text: string,
  ) =>
    reading.category === null
      ? undefined
      : db
          .update(propertyDocuments)
          .set({ category: reading.category })
          .where(
            and(
              eq(propertyDocuments.id, documentId),
              eq(propertyDocuments.kind, 'housing_company'),
              isNull(propertyDocuments.category),
              unchanged(documentId, text),
            ),
          )
          .returning({ id: propertyDocuments.id })

  return {
    unchanged,

    /** The document, or undefined when there is none. */
    async document(documentId: string): Promise<ReadableDocument | undefined> {
      return await db
        .select({
          id: propertyDocuments.id,
          propertyId: propertyDocuments.propertyId,
          kind: propertyDocuments.kind,
          category: propertyDocuments.category,
          name: propertyDocuments.name,
          key: propertyDocuments.key,
          size: propertyDocuments.size,
        })
        .from(propertyDocuments)
        .where(eq(propertyDocuments.id, documentId))
        .get()
    },

    /** The document's reading, or undefined when it hasn't been read. */
    async find(documentId: string): Promise<ReadingRow | undefined> {
      const row = await db
        .select()
        .from(chargeInvoiceReadings)
        .where(eq(chargeInvoiceReadings.documentId, documentId))
        .get()
      if (!row) {
        return undefined
      }
      return {
        // A stored value that no longer parses is a reading that found nothing.
        reading: parseStoredReading(row.reading) ?? NOTHING_FOUND,
        stored: row.reading,
        pages: row.pages,
        pagesAsked: row.pagesAsked,
        model: row.model,
        readAt: row.readAt,
        reviewedAt: row.reviewedAt,
        updatedAt: row.updatedAt,
      }
    },

    /**
     * Stores the reading of a document. The first write wins: a second
     * reading of the same document stores nothing. Nothing is stored either
     * when the document is not the flat's or not a `housing_company` paper.
     * In the same batch, a document without a category gets the reading's
     * (the statement's guard keeps one the user set meanwhile) unless
     * `fillCategory` is false: a document saved with its reading has the
     * category its form showed, also none. Returns whether it stored.
     */
    async store(
      documentId: string,
      propertyId: string,
      reading: StoredReading,
      pages: number,
      pagesAsked: number,
      model: string,
      now: Date,
      fillCategory = true,
    ): Promise<boolean> {
      const text = stringifyStoredReading(reading)
      const insert = db
        .insert(chargeInvoiceReadings)
        .select(
          db
            .select({
              documentId: sql<string>`${propertyDocuments.id}`.as(
                'document_id',
              ),
              reading: sql<string>`${text}`.as('reading'),
              pages: sql<number>`${pages}`.as('pages'),
              pagesAsked: sql<number>`${pagesAsked}`.as('pages_asked'),
              model: sql<string>`${model}`.as('model'),
              readAt: sql<number>`${now.getTime()}`.as('read_at'),
              reviewedAt: sql<number | null>`null`.as('reviewed_at'),
              updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
            })
            .from(propertyDocuments)
            .where(
              and(
                eq(propertyDocuments.id, documentId),
                eq(propertyDocuments.propertyId, propertyId),
                eq(propertyDocuments.kind, 'housing_company'),
              ),
            ),
        )
        .onConflictDoNothing()
        .returning({ documentId: chargeInvoiceReadings.documentId })
      const fill = fillCategory
        ? fillEmptyCategory(documentId, reading, text)
        : undefined
      const statements: [Statement, ...Statement[]] = fill
        ? [insert, fill]
        : [insert]
      return (await atomicBatch(db, statements)).applied(insert)
    },

    /**
     * Replaces the reading by a new one read from the file again, as
     * `store` stores a first one. Applies only when the row is still as it
     * was found (`found.updatedAt`), so a correction or an accept that landed
     * meanwhile wins. Returns whether it replaced.
     */
    async replace(
      documentId: string,
      found: Date,
      reading: StoredReading,
      pages: number,
      pagesAsked: number,
      model: string,
      now: Date,
    ): Promise<boolean> {
      const text = stringifyStoredReading(reading)
      const update = db
        .update(chargeInvoiceReadings)
        .set({
          reading: text,
          pages,
          pagesAsked,
          model,
          readAt: now,
          reviewedAt: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(chargeInvoiceReadings.documentId, documentId),
            eq(chargeInvoiceReadings.updatedAt, found),
          ),
        )
        .returning({ documentId: chargeInvoiceReadings.documentId })
      const fill = fillEmptyCategory(documentId, reading, text)
      const statements: [Statement, ...Statement[]] = fill
        ? [update, fill]
        : [update]
      return (await atomicBatch(db, statements)).applied(update)
    },

    /**
     * Replaces the reading with the user's corrected one and marks it
     * reviewed. Returns whether it applied: false when the document's reading
     * is no longer `stored`, as it was found, or the actor may not record on its flat.
     */
    async saveCorrections(
      actorId: string,
      documentId: string,
      stored: string,
      reading: StoredReading,
      now: Date,
    ): Promise<boolean> {
      const updated = await db
        .update(chargeInvoiceReadings)
        .set({
          reading: stringifyStoredReading(reading),
          reviewedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(chargeInvoiceReadings.documentId, documentId),
            eq(chargeInvoiceReadings.reading, stored),
            mayRecord(
              db,
              actorId,
              sql`(select ${propertyDocuments.propertyId} from ${propertyDocuments} where ${propertyDocuments.id} = ${documentId})`,
            ),
          ),
        )
        .returning({ documentId: chargeInvoiceReadings.documentId })
      return updated.length > 0
    },

    /**
     * Stores a corrected summary: the reading as the user changed it, with
     * `reviewedAt` left as it was (it says the charges were checked, which
     * correcting a sentence is not). Applies only to the reading as it was
     * found and when the actor may record on the document's flat.
     */
    async saveSummary(
      actorId: string,
      documentId: string,
      stored: string,
      reading: StoredReading,
      now: Date,
    ): Promise<boolean> {
      const updated = await db
        .update(chargeInvoiceReadings)
        .set({ reading: stringifyStoredReading(reading), updatedAt: now })
        .where(
          and(
            eq(chargeInvoiceReadings.documentId, documentId),
            eq(chargeInvoiceReadings.reading, stored),
            mayRecord(
              db,
              actorId,
              sql`(select ${propertyDocuments.propertyId} from ${propertyDocuments} where ${propertyDocuments.id} = ${documentId})`,
            ),
          ),
        )
        .returning({ documentId: chargeInvoiceReadings.documentId })
      return updated.length > 0
    },

    /**
     * The statement that points the lines of an accepted reading at the
     * charges created from them, to run in the batch after their inserts. It
     * applies only to the reading as it was found and when every one of the
     * charges was stored, so no line points at a charge that isn't there.
     */
    acceptedCharges(
      documentId: string,
      stored: string,
      reading: StoredReading,
      created: { financing: readonly string[]; usage: readonly string[] },
      now: Date,
    ) {
      return db
        .update(chargeInvoiceReadings)
        .set({ reading: stringifyStoredReading(reading), updatedAt: now })
        .where(
          and(
            eq(chargeInvoiceReadings.documentId, documentId),
            eq(chargeInvoiceReadings.reading, stored),
            ...created.financing.map((id) =>
              exists(
                db
                  .select({ one: sql`1` })
                  .from(financingCharges)
                  .where(eq(financingCharges.id, id)),
              ),
            ),
            ...created.usage.map((id) =>
              exists(
                db
                  .select({ one: sql`1` })
                  .from(usageCharges)
                  .where(eq(usageCharges.id, id)),
              ),
            ),
          ),
        )
        .returning({ documentId: chargeInvoiceReadings.documentId })
    },

    names: {
      /** What the flat's printed names stand for. */
      forProperty(propertyId: string): Promise<RememberedName[]> {
        return db
          .select({
            name: chargeInvoiceNames.name,
            financingChargeId: chargeInvoiceNames.financingChargeId,
            usageChargeId: chargeInvoiceNames.usageChargeId,
          })
          .from(chargeInvoiceNames)
          .where(eq(chargeInvoiceNames.propertyId, propertyId))
      },
    },

    /**
     * The statement that remembers a name for one of the flat's charges, to
     * run in a batch with the accepted changes. It stores nothing when the
     * charge isn't the flat's; a name already remembered is pointed at the
     * new charge.
     */
    rememberName(propertyId: string, name: string, target: NameTarget) {
      const financing = 'financingChargeId' in target
      const charge = financing ? financingCharges : usageCharges
      const chargeId = financing
        ? target.financingChargeId
        : target.usageChargeId
      return db
        .insert(chargeInvoiceNames)
        .select(
          db
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as('id'),
              propertyId: properties.id,
              name: sql<string>`${name}`.as('name'),
              financingChargeId: financing
                ? sql<string | null>`${charge.id}`.as('financing_charge_id')
                : sql<string | null>`null`.as('financing_charge_id'),
              usageChargeId: financing
                ? sql<string | null>`null`.as('usage_charge_id')
                : sql<string | null>`${charge.id}`.as('usage_charge_id'),
            })
            .from(charge)
            .innerJoin(properties, eq(properties.id, charge.propertyId))
            .where(and(eq(charge.id, chargeId), eq(properties.id, propertyId))),
        )
        .onConflictDoUpdate({
          target: [chargeInvoiceNames.propertyId, chargeInvoiceNames.name],
          set: {
            financingChargeId: financing ? chargeId : null,
            usageChargeId: financing ? null : chargeId,
          },
        })
        .returning({ id: chargeInvoiceNames.id })
    },
  }
}

export type ReadingRepository = ReturnType<typeof readingRepository>
