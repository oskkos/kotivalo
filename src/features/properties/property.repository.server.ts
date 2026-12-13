// Flats and who can reach them (openspec: properties). Every read and write
// goes through the user's access row, so a flat without access looks the
// same as one that doesn't exist.
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import {
  and,
  asc,
  count,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  notExists,
  or,
  sql,
  type SQLWrapper,
} from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import {
  financingCharges,
  financingTreatments,
  ownershipPeriods,
  properties,
  propertyAccess,
  propertyDocuments,
  receipts,
  recurringAmounts,
  rentPayments,
  tenancies,
  transactions,
  usageCharges,
  user,
  type PropertyRole,
} from '#/server/db/schema'
import { inChunks } from '#/server/db/chunks'
import { personName } from '#/server/db/person-name'
import { withinFreeLimit } from '#/server/db/plan'
import { atomically, type Db } from '#/server/platform/db.server'
import type {
  Property,
  PropertyDetails,
  RoomCount,
  UserProperty,
} from './property'

/**
 * A new flat was refused: the user has no Plus and is at the free tier's flat
 * limit. The server checks the limit first, so this is a race between two
 * adds (openspec: plus).
 */
export class FreeFlatLimitError extends Error {
  constructor() {
    super('free_flat_limit')
    this.name = 'FreeFlatLimitError'
  }
}

const columns = {
  id: properties.id,
  streetAddress: properties.streetAddress,
  postcode: properties.postcode,
  city: properties.city,
  roomCount: properties.roomCount,
  floorArea: properties.floorArea,
  housingCompanyName: properties.housingCompanyName,
  businessId: properties.businessId,
  apartmentNumber: properties.apartmentNumber,
}

type Row = Pick<typeof properties.$inferSelect, keyof typeof columns>

const toProperty = (row: Row): Property => {
  const { housingCompanyName, businessId, apartmentNumber, ...rest } = row
  return {
    ...rest,
    roomCount: row.roomCount as RoomCount,
    ...(housingCompanyName !== null && { housingCompanyName }),
    ...(businessId !== null && { businessId }),
    ...(apartmentNumber !== null && { apartmentNumber }),
  }
}

/** The housing company details as columns: missing is null. */
const housingCompanyValues = (details: PropertyDetails) => ({
  housingCompanyName: details.housingCompanyName ?? null,
  businessId: details.businessId ?? null,
  apartmentNumber: details.apartmentNumber ?? null,
})

/** What deleting a flat removes, for the confirmation. */
export interface DeletionSummary {
  /** A tenancy, charge, financing charge, treatment, usage charge or entry. */
  hasData: boolean
  counts: {
    tenancies: number
    rentPayments: number
    transactions: number
    receipts: number
    documents: number
  }
  /** The members, who lose their access. */
  members: string[]
}

export function propertyRepository(db: Db) {
  /**
   * The user is an owner of the flat and nobody else has had a share above
   * 0 % in it, in any period: the rule for deleting a flat for good.
   */
  const soleOwnedBy = (userId: string, propertyId: SQLWrapper | string) =>
    and(
      exists(
        db
          .select({ one: propertyAccess.userId })
          .from(propertyAccess)
          .where(
            and(
              eq(propertyAccess.propertyId, propertyId),
              eq(propertyAccess.userId, userId),
              eq(propertyAccess.role, 'owner'),
            ),
          ),
      ),
      notExists(
        db
          .select({ one: ownershipPeriods.id })
          .from(ownershipPeriods)
          .where(
            and(
              eq(ownershipPeriods.propertyId, propertyId),
              ne(ownershipPeriods.userId, userId),
              gt(ownershipPeriods.share, 0),
            ),
          ),
      ),
    )

  const guardedDelete = (userId: string, propertyId: string) =>
    db
      .delete(properties)
      .where(
        and(eq(properties.id, propertyId), soleOwnedBy(userId, propertyId)),
      )

  /** The ids of the flats the user has access to, as a subquery. */
  const accessible = (userId: string) =>
    db
      .select({ id: propertyAccess.propertyId })
      .from(propertyAccess)
      .where(eq(propertyAccess.userId, userId))

  const listWhere = async (
    userId: string,
    archived: ReturnType<typeof isNull>,
  ): Promise<Property[]> => {
    const rows = await db
      .select(columns)
      .from(properties)
      .innerJoin(
        propertyAccess,
        and(
          eq(propertyAccess.propertyId, properties.id),
          eq(propertyAccess.userId, userId),
          archived,
        ),
      )
    return rows.map(toProperty)
  }

  return {
    /**
     * Adds a flat with the user as its owner, owning 100 % from `ownedSince`
     * (openspec: ownership, "The first ownership period").
     */
    async create(
      userId: string,
      details: PropertyDetails,
      now: Date,
      ownedSince: IsoDate,
    ): Promise<Property> {
      const id = crypto.randomUUID()
      const housingCompany = housingCompanyValues(details)
      // The flat goes in only within the free tier's limit (or with Plus),
      // checked in the insert itself; the access and ownership rows follow
      // it, so a refused flat leaves nothing.
      const [inserted] = await atomically(db, [
        db
          .insert(properties)
          .select(
            db
              .select({
                id: sql<string>`${id}`.as('id'),
                streetAddress: sql<string>`${details.streetAddress}`.as(
                  'street_address',
                ),
                postcode: sql<string>`${details.postcode}`.as('postcode'),
                city: sql<string>`${details.city}`.as('city'),
                roomCount: sql<number>`${details.roomCount}`.as('room_count'),
                floorArea: sql<number>`${details.floorArea}`.as('floor_area'),
                housingCompanyName: sql<
                  string | null
                >`${housingCompany.housingCompanyName}`.as(
                  'housing_company_name',
                ),
                businessId: sql<string | null>`${housingCompany.businessId}`.as(
                  'business_id',
                ),
                apartmentNumber: sql<
                  string | null
                >`${housingCompany.apartmentNumber}`.as('apartment_number'),
                createdAt: sql<number>`${now.getTime()}`.as('created_at'),
                updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
              })
              .from(user)
              .where(and(eq(user.id, userId), withinFreeLimit(db, userId))),
          )
          .returning({ id: properties.id }),
        db.insert(propertyAccess).select(
          db
            .select({
              propertyId: properties.id,
              userId: sql<string>`${userId}`.as('user_id'),
              role: sql<PropertyRole>`'owner'`.as('role'),
              createdAt: sql<number>`${now.getTime()}`.as('created_at'),
              archivedAt: sql<number | null>`NULL`.as('archived_at'),
              // Adding a flat keeps it active, also with Plus, so it stays
              // the active flat if Plus ends (design decision 3).
              keptActiveAt: sql<number>`${now.getTime()}`.as('kept_active_at'),
              recordingGrantedAt: sql<number | null>`NULL`.as(
                'recording_granted_at',
              ),
            })
            .from(properties)
            .where(eq(properties.id, id)),
        ),
        db.insert(ownershipPeriods).select(
          db
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as('id'),
              propertyId: properties.id,
              userId: sql<string>`${userId}`.as('user_id'),
              share: sql<number>`10000`.as('share'),
              validFrom: sql<string>`${ownedSince}`.as('valid_from'),
              validTo: sql<string | null>`NULL`.as('valid_to'),
              reason: sql<string | null>`NULL`.as('reason'),
            })
            .from(properties)
            .where(eq(properties.id, id)),
        ),
      ])
      if (inserted.length === 0) {
        throw new FreeFlatLimitError()
      }
      return { id, ...details }
    },

    /**
     * Changes a flat's details if the user has access to it. The access is
     * checked in the same statement. Returns whether a flat was changed.
     */
    async update(
      userId: string,
      id: string,
      details: PropertyDetails,
      now: Date,
    ): Promise<boolean> {
      const changed = await db
        .update(properties)
        .set({ ...details, ...housingCompanyValues(details), updatedAt: now })
        .where(
          and(
            eq(properties.id, id),
            inArray(properties.id, accessible(userId)),
          ),
        )
        .returning({ id: properties.id })
      return changed.length > 0
    },

    async findForUser(
      userId: string,
      id: string,
    ): Promise<UserProperty | undefined> {
      const row = await db
        .select({ ...columns, archivedAt: propertyAccess.archivedAt })
        .from(properties)
        .innerJoin(
          propertyAccess,
          and(
            eq(propertyAccess.propertyId, properties.id),
            eq(propertyAccess.userId, userId),
          ),
        )
        .where(eq(properties.id, id))
        .get()
      return row === undefined
        ? undefined
        : { ...toProperty(row), archivedAt: row.archivedAt }
    },

    /**
     * The flats the user hasn't archived. Unsorted: sort for display with
     * sortByStreetAddress(). The list, the rent summary and the new entry
     * options all read through this, so an archived flat is left out of all.
     */
    async listForUser(userId: string): Promise<Property[]> {
      return listWhere(userId, isNull(propertyAccess.archivedAt))
    },

    /**
     * The flats the user has no access to but had a share above 0 in on some
     * day (openspec: year-summary, "A former owner's year summary"). Only the
     * year summary reads these; every other access check stays on the access
     * row. Unsorted.
     */
    async listFormerlyOwnedForUser(userId: string): Promise<Property[]> {
      const rows = await db
        .selectDistinct(columns)
        .from(properties)
        .innerJoin(
          ownershipPeriods,
          and(
            eq(ownershipPeriods.propertyId, properties.id),
            eq(ownershipPeriods.userId, userId),
            gt(ownershipPeriods.share, 0),
          ),
        )
        .where(
          notExists(
            db
              .select({ one: propertyAccess.userId })
              .from(propertyAccess)
              .where(
                and(
                  eq(propertyAccess.propertyId, properties.id),
                  eq(propertyAccess.userId, userId),
                ),
              ),
          ),
        )
      return rows.map(toProperty)
    },

    /**
     * The user's role in each flat they have access to, by flat id, and for
     * a member whether they have recording rights.
     */
    async rolesForUser(
      userId: string,
    ): Promise<Record<string, { role: PropertyRole; recording: boolean }>> {
      const rows = await db
        .select({
          propertyId: propertyAccess.propertyId,
          role: propertyAccess.role,
          recordingGrantedAt: propertyAccess.recordingGrantedAt,
        })
        .from(propertyAccess)
        .where(eq(propertyAccess.userId, userId))
      return Object.fromEntries(
        rows.map((row) => [
          row.propertyId,
          { role: row.role, recording: row.recordingGrantedAt !== null },
        ]),
      )
    },

    /** Whether the user may add one more flat that counts (openspec: plus). */
    async withinFreeLimit(userId: string): Promise<boolean> {
      const row = await db
        .select({ allowed: sql<number>`${withinFreeLimit(db, userId)}` })
        .from(user)
        .where(eq(user.id, userId))
        .get()
      return Boolean(row?.allowed)
    },

    /** The flats the user has archived, with when. Unsorted. */
    async listArchivedForUser(userId: string): Promise<UserProperty[]> {
      const rows = await db
        .select({ ...columns, archivedAt: propertyAccess.archivedAt })
        .from(properties)
        .innerJoin(
          propertyAccess,
          and(
            eq(propertyAccess.propertyId, properties.id),
            eq(propertyAccess.userId, userId),
            isNotNull(propertyAccess.archivedAt),
          ),
        )
      return rows.map((row) => ({
        ...toProperty(row),
        archivedAt: row.archivedAt,
      }))
    },

    /**
     * Archives (`at`) or restores (`null`) the flat for the user, on their own
     * access row. An archived flat keeps its first date. Restoring a flat the
     * user owns needs room under the free tier's limit (openspec: plus), and
     * keeps it active. Returns whether it changed, was already so
     * (`unchanged`), was refused at the limit (`free_flat_limit`), or the
     * user has no access.
     */
    async setArchived(
      userId: string,
      propertyId: string,
      at: Date | null,
      now: Date = at ?? new Date(),
    ): Promise<'changed' | 'unchanged' | 'free_flat_limit' | 'not_found'> {
      const own = and(
        eq(propertyAccess.propertyId, propertyId),
        eq(propertyAccess.userId, userId),
      )
      const restoring = at === null
      const changed = await db
        .update(propertyAccess)
        .set(
          restoring
            ? {
                archivedAt: null,
                keptActiveAt: sql`case when ${propertyAccess.role} = 'owner' then ${now.getTime()} else ${propertyAccess.keptActiveAt} end`,
              }
            : { archivedAt: at },
        )
        .where(
          and(
            own,
            restoring
              ? and(
                  isNotNull(propertyAccess.archivedAt),
                  or(
                    ne(propertyAccess.role, 'owner'),
                    withinFreeLimit(db, userId, propertyId),
                  ),
                )
              : isNull(propertyAccess.archivedAt),
          ),
        )
        .returning({ id: propertyAccess.propertyId })
      if (changed.length > 0) {
        return 'changed'
      }
      const row = await db
        .select({ archivedAt: propertyAccess.archivedAt })
        .from(propertyAccess)
        .where(own)
        .get()
      if (row === undefined) {
        return 'not_found'
      }
      return restoring && row.archivedAt !== null
        ? 'free_flat_limit'
        : 'unchanged'
    },

    /**
     * The user's role in the flat (undefined without access) and the names of
     * everyone else who has had a share above 0 % in any ownership period.
     */
    async deletionCheck(
      userId: string,
      propertyId: string,
    ): Promise<{
      role: PropertyRole | undefined
      otherOwners: (string | null)[]
    }> {
      const access = await db
        .select({ role: propertyAccess.role })
        .from(propertyAccess)
        .where(
          and(
            eq(propertyAccess.propertyId, propertyId),
            eq(propertyAccess.userId, userId),
          ),
        )
        .get()
      const others = await db
        .selectDistinct({ name: personName() })
        .from(ownershipPeriods)
        .innerJoin(user, eq(user.id, ownershipPeriods.userId))
        .where(
          and(
            eq(ownershipPeriods.propertyId, propertyId),
            ne(ownershipPeriods.userId, userId),
            gt(ownershipPeriods.share, 0),
          ),
        )
        .orderBy(asc(user.name))
      return {
        role: access?.role,
        otherOwners: others.map((other) => other.name),
      }
    },

    async deletionSummary(propertyId: string): Promise<DeletionSummary> {
      const total = async (query: Promise<{ n: number }[]>): Promise<number> =>
        (await query)[0]?.n ?? 0
      const ofFlat = (table: { propertyId: AnySQLiteColumn }) =>
        eq(table.propertyId, propertyId)
      const counts = {
        tenancies: await db.$count(tenancies, ofFlat(tenancies)),
        rentPayments: await total(
          db
            .select({ n: count() })
            .from(rentPayments)
            .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
            .where(eq(tenancies.propertyId, propertyId)),
        ),
        transactions: await db.$count(transactions, ofFlat(transactions)),
        receipts: await total(
          db
            .select({ n: count() })
            .from(receipts)
            .innerJoin(
              transactions,
              eq(transactions.id, receipts.transactionId),
            )
            .where(eq(transactions.propertyId, propertyId)),
        ),
        documents: await db.$count(
          propertyDocuments,
          ofFlat(propertyDocuments),
        ),
      }
      const others =
        (await db.$count(recurringAmounts, ofFlat(recurringAmounts))) +
        (await db.$count(financingCharges, ofFlat(financingCharges))) +
        (await db.$count(financingTreatments, ofFlat(financingTreatments))) +
        (await db.$count(usageCharges, ofFlat(usageCharges)))
      const members = await db
        .select({ name: user.name })
        .from(propertyAccess)
        .innerJoin(user, eq(user.id, propertyAccess.userId))
        .where(
          and(
            eq(propertyAccess.propertyId, propertyId),
            eq(propertyAccess.role, 'member'),
          ),
        )
        .orderBy(asc(user.name))
      return {
        hasData:
          counts.tenancies + counts.transactions + counts.documents + others >
          0,
        counts,
        members: members.map((member) => member.name),
      }
    },

    /** The storage keys of every receipt and document file of the flat. */
    async fileKeys(propertyId: string): Promise<string[]> {
      const receiptRows = await db
        .select({ key: receipts.key })
        .from(receipts)
        .innerJoin(transactions, eq(transactions.id, receipts.transactionId))
        .where(eq(transactions.propertyId, propertyId))
      const documentRows = await db
        .select({ key: propertyDocuments.key })
        .from(propertyDocuments)
        .where(eq(propertyDocuments.propertyId, propertyId))
      return [...receiptRows, ...documentRows].map((row) => row.key)
    },

    /**
     * Deletes the flat and, through ON DELETE CASCADE, everything recorded
     * for it, in one statement: only when the user is an owner and nobody
     * else has had a share above 0 % (so the rule holds even if ownership
     * changed since it was checked). Returns whether the flat was deleted.
     */
    async deleteGuarded(userId: string, propertyId: string): Promise<boolean> {
      const deleted = await guardedDelete(userId, propertyId).returning({
        id: properties.id,
      })
      return deleted.length > 0
    },

    /**
     * The statement `deleteGuarded` runs, for a batch that deletes several
     * flats with other writes (deleting an account). Nothing runs until the
     * batch does.
     */
    guardedDeleteStatement: guardedDelete,

    /**
     * The flats the user has access to as an owner in which nobody else has
     * had a share above 0 %, archived ones included: the flats deleted with
     * their account.
     */
    async soleOwnedIds(userId: string): Promise<string[]> {
      const rows = await db
        .select({ id: properties.id })
        .from(properties)
        .where(soleOwnedBy(userId, properties.id))
      return rows.map((row) => row.id)
    },

    /** Which of the flats still exist. */
    async existing(propertyIds: string[]): Promise<string[]> {
      if (propertyIds.length === 0) {
        return []
      }
      const rows = await db
        .select({ id: properties.id })
        .from(properties)
        .where(inArray(properties.id, propertyIds))
      return rows.map((row) => row.id)
    },

    /**
     * The street addresses of the flats by id, with no access check: the
     * caller has decided who may see them (the reminder emails).
     */
    async addressesFor(
      propertyIds: readonly string[],
    ): Promise<Record<string, string>> {
      const rows = await inChunks(propertyIds, (chunk) =>
        db
          .select({ id: properties.id, address: properties.streetAddress })
          .from(properties)
          .where(inArray(properties.id, chunk)),
      )
      return Object.fromEntries(rows.map((row) => [row.id, row.address]))
    },

    countForUser(userId: string): Promise<number> {
      return db.$count(propertyAccess, eq(propertyAccess.userId, userId))
    },
  }
}

export type PropertyRepository = ReturnType<typeof propertyRepository>
