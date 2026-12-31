// A user's plan: whether they hold Kotivalo Plus, which flats they may record
// on, and the state the pages show (openspec: plus). The writes' own rule is
// `mayRecord` in `server/db/plan.ts`; this reads the same rule for pages.
import { and, eq, exists, sql } from 'drizzle-orm'
import {
  countsToward,
  covered,
  hasPlus,
  mayRecord,
  mustChoose,
  someOwnerMayRecord,
} from '#/server/db/plan'
import {
  plusSubscriptions,
  properties,
  propertyAccess,
  user,
} from '#/server/db/schema'
import { usageOf } from '#/server/db/storage-usage'
import type { Db } from '#/server/platform/db.server'
import {
  planStanding,
  planSummary,
  type PlanStanding,
  type PlanSummary,
} from './standing'

export interface PlusPeriod {
  since: Date
  /** The end of a grant for a limited time; null for any other Plus. */
  endsAt: Date | null
}

export function planRepository(db: Db) {
  return {
    async hasPlus(userId: string): Promise<boolean> {
      const row = await db
        .select({ userId: plusSubscriptions.userId })
        .from(plusSubscriptions)
        .where(eq(plusSubscriptions.userId, userId))
        .get()
      return row !== undefined
    },

    /**
     * Whether the user can use a Plus feature somewhere: they have Plus, or
     * access to a flat someone's Plus covers. One query.
     */
    async usesPlus(userId: string): Promise<boolean> {
      const coveredFlat = exists(
        db
          .select({ one: sql`1` })
          .from(propertyAccess)
          .where(
            and(
              eq(propertyAccess.userId, userId),
              covered(db, propertyAccess.propertyId),
            ),
          ),
      )
      const row = await db
        .select({
          uses: sql<number>`(${hasPlus(db, userId)} or ${coveredFlat})`,
        })
        .from(user)
        .where(eq(user.id, userId))
        .get()
      return Boolean(row?.uses)
    },

    /** When the user got Plus and when a grant ends, or null without Plus. */
    async plusPeriod(userId: string): Promise<PlusPeriod | null> {
      const row = await db
        .select({
          since: plusSubscriptions.grantedAt,
          endsAt: plusSubscriptions.expiresAt,
        })
        .from(plusSubscriptions)
        .where(eq(plusSubscriptions.userId, userId))
        .get()
      return row ?? null
    },

    /**
     * The user's standing for each flat they have access to, in two
     * queries: their access rows with whether each flat is covered and, for a
     * member with recording rights, whether some owner may record, and
     * whether they have Plus.
     */
    async standing(userId: string): Promise<PlanStanding> {
      return (await this.plusAndStanding(userId)).standing
    },

    /** The standing with whether the user has Plus, as data for a page. */
    async summary(userId: string): Promise<PlanSummary> {
      const { plus, standing } = await this.plusAndStanding(userId)
      return planSummary(plus, standing)
    },

    /** Whether the user has Plus and the standing it gives, Plus read once. */
    async plusAndStanding(
      userId: string,
    ): Promise<{ plus: boolean; standing: PlanStanding }> {
      const [rows, plus] = await Promise.all([
        db
          .select({
            id: propertyAccess.propertyId,
            role: propertyAccess.role,
            archived: sql<number>`${propertyAccess.archivedAt} is not null`,
            kept: sql<number>`${propertyAccess.keptActiveAt} is not null`,
            covered: sql<number>`${covered(db, propertyAccess.propertyId)}`,
            recording: sql<number>`${propertyAccess.recordingGrantedAt} is not null`,
            // Only a member with the right needs the owners' answer.
            ownersRecord: sql<number>`case when ${propertyAccess.role} = 'member' and ${propertyAccess.recordingGrantedAt} is not null then ${someOwnerMayRecord(db, propertyAccess.propertyId)} else 0 end`,
          })
          .from(propertyAccess)
          .where(eq(propertyAccess.userId, userId)),
        this.hasPlus(userId),
      ])
      const standing = planStanding({
        hasPlus: plus,
        flats: rows.map((row) => ({
          id: row.id,
          role: row.role,
          archived: Boolean(row.archived),
          kept: Boolean(row.kept),
          covered: Boolean(row.covered),
          recording: Boolean(row.recording),
          ownersRecord: Boolean(row.ownersRecord),
        })),
      })
      return { plus, standing }
    },

    /**
     * Keeps the flat active and clears the user's other rows, in one
     * statement that applies only while the user has to choose and the flat
     * counts toward their limit (design decision 3). Returns whether it
     * applied.
     */
    async chooseActive(
      userId: string,
      propertyId: string,
      now: Date,
    ): Promise<boolean> {
      const chosen = await db
        .update(propertyAccess)
        .set({
          keptActiveAt: sql`case when ${propertyAccess.propertyId} = ${propertyId} then ${now.getTime()} else null end`,
        })
        .where(
          and(
            eq(propertyAccess.userId, userId),
            mustChoose(db, userId),
            countsToward(db, userId, propertyId),
          ),
        )
        .returning({ id: propertyAccess.propertyId })
      return chosen.some((row) => row.id === propertyId)
    },

    /** The bytes that count toward the user's storage quota. */
    usedBytes(userId: string): Promise<number> {
      return usageOf(db, userId)
    },

    /** Whether some owner's Plus covers the flat (openspec: plus, "Flats covered by Plus"). */
    async isCovered(propertyId: string): Promise<boolean> {
      const row = await db
        .select({ covered: sql<number>`${covered(db, properties.id)}` })
        .from(properties)
        .where(eq(properties.id, propertyId))
        .get()
      return Boolean(row?.covered)
    },

    /** Whether the user may record on the flat: `mayRecord`, selected. */
    async canRecord(userId: string, propertyId: string): Promise<boolean> {
      const row = await db
        .select({
          allowed: sql<number>`${mayRecord(db, userId, properties.id)}`,
        })
        .from(properties)
        .where(eq(properties.id, propertyId))
        .get()
      return Boolean(row?.allowed)
    },
  }
}

export type PlanRepository = ReturnType<typeof planRepository>
