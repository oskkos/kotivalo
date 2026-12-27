// A flat's building contacts and notes (openspec: building-info). The caller
// has checked that the user has access to the flat (decision 3 of the
// change): nothing here reads a role. A change or a removal has the flat's id
// in its WHERE next to the contact's, so a contact can't be reached through
// another flat.
import { and, count, eq, inArray, sql } from 'drizzle-orm'
import { inChunks } from '#/server/db/chunks'
import { buildingContacts, buildingNotes, properties } from '#/server/db/schema'
import { type Db } from '#/server/platform/db.server'
import type { BuildingContactDetails } from './schemas'

export type { BuildingContactDetails }

/** A contact of the data export, with the flat it belongs to. */
export interface ExportBuildingContact extends BuildingContact {
  propertyId: string
}

/** A flat's notes of the data export. */
export interface ExportBuildingNotes extends BuildingNotes {
  propertyId: string
}

export interface BuildingContact extends BuildingContactDetails {
  id: string
  createdAt: Date
}

/** The notes of a flat; a missing text is null. */
export interface BuildingNotes {
  sauna: string | null
  laundry: string | null
  waste: string | null
  parking: string | null
  other: string | null
}

const contactColumns = {
  id: buildingContacts.id,
  kind: buildingContacts.kind,
  name: buildingContacts.name,
  phone: buildingContacts.phone,
  onCallPhone: buildingContacts.onCallPhone,
  email: buildingContacts.email,
  websiteUrl: buildingContacts.websiteUrl,
  faultReportUrl: buildingContacts.faultReportUrl,
  createdAt: buildingContacts.createdAt,
}

export function buildingInfoRepository(db: Db) {
  return {
    /** The contacts of the flats, for the data export, in no particular order. */
    async contactsForProperties(
      propertyIds: string[],
    ): Promise<ExportBuildingContact[]> {
      return inChunks(propertyIds, (chunk) =>
        db
          .select({
            ...contactColumns,
            propertyId: buildingContacts.propertyId,
          })
          .from(buildingContacts)
          .where(inArray(buildingContacts.propertyId, chunk)),
      )
    },

    /** The notes of the flats that have any, for the data export. */
    async notesForProperties(
      propertyIds: string[],
    ): Promise<ExportBuildingNotes[]> {
      return inChunks(propertyIds, (chunk) =>
        db
          .select({
            propertyId: buildingNotes.propertyId,
            sauna: buildingNotes.sauna,
            laundry: buildingNotes.laundry,
            waste: buildingNotes.waste,
            parking: buildingNotes.parking,
            other: buildingNotes.other,
          })
          .from(buildingNotes)
          .where(inArray(buildingNotes.propertyId, chunk)),
      )
    },

    /** The flat's contacts in no particular order: see `sortContacts()`. */
    async contacts(propertyId: string): Promise<BuildingContact[]> {
      return db
        .select(contactColumns)
        .from(buildingContacts)
        .where(eq(buildingContacts.propertyId, propertyId))
    },

    /** One of the flat's contacts, undefined when it isn't the flat's. */
    async contact(
      propertyId: string,
      contactId: string,
    ): Promise<BuildingContact | undefined> {
      const [row] = await db
        .select(contactColumns)
        .from(buildingContacts)
        .where(
          and(
            eq(buildingContacts.id, contactId),
            eq(buildingContacts.propertyId, propertyId),
          ),
        )
      return row
    },

    /** The flat's notes, undefined when none has been saved. */
    async notes(propertyId: string): Promise<BuildingNotes | undefined> {
      const [row] = await db
        .select({
          sauna: buildingNotes.sauna,
          laundry: buildingNotes.laundry,
          waste: buildingNotes.waste,
          parking: buildingNotes.parking,
          other: buildingNotes.other,
        })
        .from(buildingNotes)
        .where(eq(buildingNotes.propertyId, propertyId))
      return row
    },

    /** How many contacts the flat has. */
    async count(propertyId: string): Promise<number> {
      const [row] = await db
        .select({ total: count() })
        .from(buildingContacts)
        .where(eq(buildingContacts.propertyId, propertyId))
      return row.total
    },

    /**
     * Adds a contact unless the flat already has `max` of them. The count is
     * in the same statement, so two adds at once can't pass the limit.
     * Returns the new id, or null when the flat is full.
     */
    async add(
      propertyId: string,
      details: BuildingContactDetails,
      max: number,
      now: Date,
    ): Promise<string | null> {
      const id = crypto.randomUUID()
      const inserted = await db
        .insert(buildingContacts)
        .select(
          db
            .select({
              id: sql<string>`${id}`.as('id'),
              propertyId: properties.id,
              kind: sql<string>`${details.kind}`.as('kind'),
              name: sql<string | null>`${details.name}`.as('name'),
              phone: sql<string | null>`${details.phone}`.as('phone'),
              onCallPhone: sql<string | null>`${details.onCallPhone}`.as(
                'on_call_phone',
              ),
              email: sql<string | null>`${details.email}`.as('email'),
              websiteUrl: sql<string | null>`${details.websiteUrl}`.as(
                'website_url',
              ),
              faultReportUrl: sql<string | null>`${details.faultReportUrl}`.as(
                'fault_report_url',
              ),
              createdAt: sql<number>`${now.getTime()}`.as('created_at'),
              updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
            })
            .from(properties)
            .where(
              and(
                eq(properties.id, propertyId),
                sql`(SELECT count(*) FROM ${buildingContacts} WHERE ${buildingContacts.propertyId} = ${propertyId}) < ${max}`,
              ),
            ),
        )
        .returning({ id: buildingContacts.id })
      return inserted.length > 0 ? id : null
    },

    /**
     * Replaces a contact's details. False when the flat has no such contact.
     */
    async update(
      propertyId: string,
      contactId: string,
      details: BuildingContactDetails,
      now: Date,
    ): Promise<boolean> {
      const updated = await db
        .update(buildingContacts)
        .set({ ...details, updatedAt: now })
        .where(
          and(
            eq(buildingContacts.id, contactId),
            eq(buildingContacts.propertyId, propertyId),
          ),
        )
        .returning({ id: buildingContacts.id })
      return updated.length > 0
    },

    /** Removes a contact. False when the flat has no such contact. */
    async remove(propertyId: string, contactId: string): Promise<boolean> {
      const removed = await db
        .delete(buildingContacts)
        .where(
          and(
            eq(buildingContacts.id, contactId),
            eq(buildingContacts.propertyId, propertyId),
          ),
        )
        .returning({ id: buildingContacts.id })
      return removed.length > 0
    },

    /** Replaces the flat's notes with these texts. */
    async saveNotes(
      propertyId: string,
      notes: BuildingNotes,
      now: Date,
    ): Promise<void> {
      await db
        .insert(buildingNotes)
        .values({ propertyId, ...notes, updatedAt: now })
        .onConflictDoUpdate({
          target: buildingNotes.propertyId,
          set: { ...notes, updatedAt: now },
        })
    },
  }
}

export type BuildingInfoRepository = ReturnType<typeof buildingInfoRepository>
