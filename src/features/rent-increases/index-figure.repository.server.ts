// The cost-of-living index's monthly point figures kept in D1 (openspec:
// rent-increases, "Cost-of-living index figures"). Public statistics, not a
// flat's data: no access check, no cascade.
import { asc, desc, eq, sql, type SQL } from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import { indexFigures, type IndexSeries } from '#/server/db/schema'
import {
  atomically,
  type Db,
  type Statement,
} from '#/server/platform/db.server'

/** One month's point figure; `month` is the month's first day. */
export interface KeptIndexFigure {
  month: IsoDate
  figure: number
}

/**
 * Rows in one statement: two bound parameters each, within D1's limit of 100
 * per statement. As many as fit, because the first read keeps about 900
 * months, and each statement counts against D1's 50 queries an invocation.
 */
const ROWS_PER_STATEMENT = 50

/** The series as text in the statement, not a bound parameter of each row. */
const SERIES_SQL: Record<IndexSeries, SQL> = {
  cost_of_living_1951: sql`'cost_of_living_1951'`,
}

export function indexFigureRepository(db: Db) {
  return {
    /** Every figure kept for the series, oldest month first. */
    async all(series: IndexSeries): Promise<KeptIndexFigure[]> {
      return db
        .select({ month: indexFigures.month, figure: indexFigures.figure })
        .from(indexFigures)
        .where(eq(indexFigures.series, series))
        .orderBy(asc(indexFigures.month))
    },

    /** The latest month kept for the series, if any. */
    async latest(series: IndexSeries): Promise<KeptIndexFigure | undefined> {
      const [row] = await db
        .select({ month: indexFigures.month, figure: indexFigures.figure })
        .from(indexFigures)
        .where(eq(indexFigures.series, series))
        .orderBy(desc(indexFigures.month))
        .limit(1)
      return row
    },

    /**
     * Keeps the figures, replacing a month's figure that is already kept
     * (Statistics Finland revises a recent month), all or none.
     */
    async upsert(
      series: IndexSeries,
      figures: readonly KeptIndexFigure[],
    ): Promise<void> {
      const statements: Statement[] = []
      for (let i = 0; i < figures.length; i += ROWS_PER_STATEMENT) {
        statements.push(
          db
            .insert(indexFigures)
            .values(
              figures.slice(i, i + ROWS_PER_STATEMENT).map((f) => ({
                series: SERIES_SQL[series],
                month: f.month,
                figure: f.figure,
              })),
            )
            .onConflictDoUpdate({
              target: [indexFigures.series, indexFigures.month],
              set: { figure: sql`excluded.figure` },
            }),
        )
      }
      if (statements.length > 0) {
        await atomically(db, statements as [Statement, ...Statement[]])
      }
    },
  }
}

export type IndexFigureRepository = ReturnType<typeof indexFigureRepository>
