// The change history's data (openspec: change-history): one row for each
// change to a covered flat, and the reads of the latest ones and of a user's
// own. The row holds only ids and the kind; the subject's details are read
// from the current data, by joining on its id.
import { and, desc, eq, lt, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { covered } from '#/server/db/plan'
import { personName } from '#/server/db/person-name'
import {
  properties,
  propertyChanges,
  propertyDocuments,
  rentPayments,
  tenancies,
  transactions,
  usageCharges,
  user,
  type DocumentKind,
  type TransactionCategory,
  type TransactionType,
} from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'

/** A change to record. `at` is the moment the change was made. */
export interface NewChange {
  propertyId: string
  actorId: string
  kind: string
  subjectId: string | null
  at: Date
}

/**
 * Where the next page of `latest` starts: the last row of the page before.
 * Rows are ordered by time and then id, so rows made in the same millisecond
 * are neither skipped nor repeated.
 */
export interface ChangeCursor {
  createdAt: Date
  id: string
}

/**
 * A recorded change with its subject's current details, each of which is
 * `null` when the change's subject isn't of that kind or has been deleted.
 */
export interface ChangeRow {
  id: string
  kind: string
  subjectId: string | null
  createdAt: Date
  actorId: string
  /** `null` for a deleted account. */
  actorName: string | null
  entry: {
    type: TransactionType
    category: TransactionCategory
    amount: number
  } | null
  payment: { tenancyId: string; month: string; amount: number } | null
  document: { name: string; kind: DocumentKind } | null
  tenancy: { tenantName: string } | null
  usageCharge: { kind: string; description: string | null } | null
}

/** A user's own change with the flat's address, for the data export. */
export interface ExportedChange {
  createdAt: Date
  kind: string
  streetAddress: string
  postcode: string
  city: string
}

export function changeRepository(db: Db) {
  return {
    /** Whether some owner's Plus covers the flat now. */
    async covered(propertyId: string): Promise<boolean> {
      const row = await db.get<{ covered: number }>(
        sql`select ${covered(db, propertyId)} as covered`,
      )
      return Boolean(row.covered)
    },

    /**
     * Records the change, in one statement that writes only while the flat is
     * covered, so no read comes before it. Gives whether a row was written.
     */
    async record(change: NewChange): Promise<boolean> {
      const rows = await db
        .insert(propertyChanges)
        .select(
          sql`select ${crypto.randomUUID()}, ${change.propertyId}, ${change.actorId}, ${change.kind}, ${change.subjectId}, ${change.at.getTime()} where ${covered(db, change.propertyId)}`,
        )
        .returning({ id: propertyChanges.id })
      return rows.length > 0
    },

    /**
     * The flat's latest changes, newest first, `limit` of them, after the
     * cursor when there is one. The subject is found by its id alone (ids are
     * UUIDs, unique across tables), and only inside this flat.
     */
    async latest(
      propertyId: string,
      options: { limit: number; before?: ChangeCursor },
    ): Promise<ChangeRow[]> {
      const paymentTenancy = alias(tenancies, 'payment_tenancy')
      const { before } = options
      return db
        .select({
          id: propertyChanges.id,
          kind: propertyChanges.kind,
          subjectId: propertyChanges.subjectId,
          createdAt: propertyChanges.createdAt,
          actorId: propertyChanges.actorId,
          actorName: personName(),
          entry: {
            type: transactions.type,
            category: transactions.category,
            amount: transactions.amount,
          },
          payment: {
            tenancyId: rentPayments.tenancyId,
            month: rentPayments.month,
            amount: rentPayments.amount,
          },
          document: {
            name: propertyDocuments.name,
            kind: propertyDocuments.kind,
          },
          paymentTenancyId: paymentTenancy.id,
          tenancy: { tenantName: tenancies.tenantName },
          usageCharge: {
            kind: usageCharges.kind,
            description: usageCharges.description,
          },
        })
        .from(propertyChanges)
        .innerJoin(user, eq(user.id, propertyChanges.actorId))
        .leftJoin(
          transactions,
          and(
            eq(transactions.id, propertyChanges.subjectId),
            eq(transactions.propertyId, propertyChanges.propertyId),
          ),
        )
        .leftJoin(rentPayments, eq(rentPayments.id, propertyChanges.subjectId))
        .leftJoin(
          paymentTenancy,
          and(
            eq(paymentTenancy.id, rentPayments.tenancyId),
            eq(paymentTenancy.propertyId, propertyChanges.propertyId),
          ),
        )
        .leftJoin(
          propertyDocuments,
          and(
            eq(propertyDocuments.id, propertyChanges.subjectId),
            eq(propertyDocuments.propertyId, propertyChanges.propertyId),
          ),
        )
        .leftJoin(
          tenancies,
          and(
            eq(tenancies.id, propertyChanges.subjectId),
            eq(tenancies.propertyId, propertyChanges.propertyId),
          ),
        )
        .leftJoin(
          usageCharges,
          and(
            eq(usageCharges.id, propertyChanges.subjectId),
            eq(usageCharges.propertyId, propertyChanges.propertyId),
          ),
        )
        .where(
          and(
            eq(propertyChanges.propertyId, propertyId),
            before
              ? or(
                  lt(propertyChanges.createdAt, before.createdAt),
                  and(
                    eq(propertyChanges.createdAt, before.createdAt),
                    lt(propertyChanges.id, before.id),
                  ),
                )
              : undefined,
          ),
        )
        .orderBy(desc(propertyChanges.createdAt), desc(propertyChanges.id))
        .limit(options.limit)
        .then((rows) =>
          rows.map(({ paymentTenancyId, ...row }) => ({
            ...row,
            // A payment counts only when its tenancy is in this flat.
            payment: paymentTenancyId === null ? null : row.payment,
          })),
        )
    },

    /** The changes the user made, newest first, with the flat's address. */
    async forExport(userId: string): Promise<ExportedChange[]> {
      return db
        .select({
          createdAt: propertyChanges.createdAt,
          kind: propertyChanges.kind,
          streetAddress: properties.streetAddress,
          postcode: properties.postcode,
          city: properties.city,
        })
        .from(propertyChanges)
        .innerJoin(properties, eq(properties.id, propertyChanges.propertyId))
        .where(eq(propertyChanges.actorId, userId))
        .orderBy(desc(propertyChanges.createdAt), desc(propertyChanges.id))
    },
  }
}

export type ChangeRepository = ReturnType<typeof changeRepository>
