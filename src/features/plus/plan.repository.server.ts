// A user's plan: whether they hold Kotivalo Plus, which flats they may record
// on, and the state the pages show (openspec: plus). The writes' own rule is
// `mayRecord` in `server/db/plan.ts`; this reads the same rule for pages.
import { eq, sql } from 'drizzle-orm'
import { covered, mayRecord } from '#/server/db/plan'
import {
  plusSubscriptions,
  properties,
  propertyAccess,
} from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'
import {
  planStanding,
  planSummary,
  type PlanStanding,
  type PlanSummary,
} from './standing'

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
     * The user's standing for each flat they have access to, in two
     * queries: their access rows with whether each flat is covered, and
     * whether they have Plus.
     */
    async standing(userId: string): Promise<PlanStanding> {
      const [rows, plus] = await Promise.all([
        db
          .select({
            id: propertyAccess.propertyId,
            role: propertyAccess.role,
            archived: sql<number>`${propertyAccess.archivedAt} is not null`,
            kept: sql<number>`${propertyAccess.keptActiveAt} is not null`,
            covered: sql<number>`${covered(db, propertyAccess.propertyId)}`,
          })
          .from(propertyAccess)
          .where(eq(propertyAccess.userId, userId)),
        this.hasPlus(userId),
      ])
      return planStanding({
        hasPlus: plus,
        flats: rows.map((row) => ({
          id: row.id,
          role: row.role,
          archived: Boolean(row.archived),
          kept: Boolean(row.kept),
          covered: Boolean(row.covered),
        })),
      })
    },

    /** The standing with whether the user has Plus, as data for a page. */
    async summary(userId: string): Promise<PlanSummary> {
      const [plus, standing] = await Promise.all([
        this.hasPlus(userId),
        this.standing(userId),
      ])
      return planSummary(plus, standing)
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
