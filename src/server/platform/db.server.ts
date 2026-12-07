import { drizzle } from 'drizzle-orm/d1'
import type { BatchItem } from 'drizzle-orm/batch'
import type { PeriodChange } from '#/server/db/periods'
import * as schema from '#/server/db/schema'

/** Creates the Drizzle client for one request. Cheap: no connection pool. */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema })
}

/** The database the app receives through the per-request context. */
export type Db = ReturnType<typeof createDb>

/**
 * Runs statements atomically: all of them or none. D1 has no interactive
 * transactions (`db.transaction()` with reads between writes), only batches,
 * so build every statement first and pass them here. This is the only place
 * that calls D1's batch, so another database can swap in a transaction.
 */
export function atomically<
  T extends readonly [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]],
>(db: Db, statements: T) {
  return db.batch(statements)
}

/** One write for `atomically()`. */
export type Statement = BatchItem<'sqlite'>

/** What an atomic batch did, read by the statement rather than its place. */
export interface BatchOutcome {
  /**
   * The statement changed a row. It must end in `.returning()`: its rows
   * tell. Throws for a statement that isn't in the batch or returns nothing.
   */
  applied: (statement: Statement) => boolean
}

/**
 * `atomically()` for a write whose outcome depends on its guards: tells
 * which statements applied. Statements can be added or reordered without
 * changing what a caller reads.
 */
export async function atomicBatch(
  db: Db,
  statements: readonly [Statement, ...Statement[]],
): Promise<BatchOutcome> {
  const [first, ...rest] = statements
  const results: readonly unknown[] = await db.batch([first, ...rest])
  return {
    applied(statement) {
      const index = statements.indexOf(statement)
      if (index < 0) {
        throw new Error('The statement is not in the batch')
      }
      const rows = results[index]
      if (!Array.isArray(rows)) {
        throw new Error('The statement returns no rows: add .returning()')
      }
      return rows.length > 0
    },
  }
}

/**
 * `atomically()` for statements collected in a list, e.g. one delete per
 * flat followed by other writes. An empty list does nothing.
 */
export async function atomicallyAll(
  db: Db,
  statements: readonly Statement[],
): Promise<void> {
  if (statements.length === 0) {
    return
  }
  const [first, ...rest] = statements
  await db.batch([first, ...rest])
}

/**
 * Runs a change to a sequence of periods (src/server/db/periods.ts) on its
 * own. Returns whether it applied.
 */
export async function applyPeriodChange(
  db: Db,
  change: PeriodChange,
): Promise<boolean> {
  return (await atomicBatch(db, change.statements)).applied(change.appliedBy)
}
