// A sequence of period rows (a value with `valid_from` / `valid_to`, the
// latest one open) and the changes to it: a new period, a correction and
// undoing the latest change. Every single-value sequence goes through here:
// a tenancy's rent and occupants, a tenant fee's and a usage charge's
// amounts, a flat's charges and its financing charge treatment. Ownership
// periods don't: a period there is a set of rows, one per owner.
//
// Each statement carries the caller's owner check and the expected latest
// start inside it, so a role lost or a period changed between the read and
// the write applies nothing; the server checks the same rules first to give
// the reason.
import {
  and,
  eq,
  exists,
  gte,
  isNull,
  lt,
  notExists,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { dayBefore, type IsoDate } from '#/lib/dates'
import { atomically, type Db } from '#/server/platform/db.server'
import {
  tenancies,
  tenancyOccupants,
  tenancyRents,
  tenantFeeAmounts,
  tenantFees,
  usageChargeAmounts,
  usageCharges,
} from './schema'

/** One sequence of periods in a table. */
export interface PeriodSequence {
  table: SQLiteTable
  validFrom: SQLiteColumn
  validTo: SQLiteColumn
  /** The period's value: persons, an amount in cents or a treatment. */
  value: SQLiteColumn
  /** The property name of the value column, for the inserted row. */
  valueKey: string
  /** The rows of this sequence. */
  scope: SQL | undefined
  /**
   * The row a new period is added from, and the columns it gives the new
   * row before its value, in the table's column order (the reference to the
   * parent, and a kind or other constant).
   */
  parent: {
    table: SQLiteTable
    where: SQL | undefined
    columns: Record<string, SQLiteColumn | SQL.Aliased>
  }
  /** The caller's check, in every statement, that the actor may change it. */
  owned: SQL | undefined
  /**
   * A correction may change any period's value, not only the latest's
   * (a tenancy's rent).
   */
  correctsAnyPeriod?: boolean
  /**
   * Undoing may delete the only period, leaving the sequence empty (a
   * flat's charges and treatment). Otherwise the first period is kept, and
   * a parent that goes with its only period is the caller's statement.
   */
  firstRemovable?: boolean
}

/** A write's expectation of the sequence and its new value. */
export interface PeriodWrite {
  value: number | string
  /** The new period's start. */
  from: IsoDate
  /** The latest period's start as read, or none for a first period. */
  latestStart: IsoDate | null
  /**
   * True when `from` is a period's start: that period's value is corrected,
   * while it still starts there.
   */
  corrects?: boolean
  /** Another condition every statement carries. */
  onlyIf?: SQL
}

/** An undo's expectation: the latest and previous periods' starts as read. */
export interface PeriodUndo {
  latestStart: IsoDate
  /** Null when the latest is the only period. */
  previousStart: IsoDate | null
}

/**
 * The statements of a change, to run alone with `applyPeriodChange` or in
 * a batch with others. `applied` reads the results of these statements,
 * in order, and tells whether the change applied.
 */
export interface PeriodChange {
  statements: [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]
  applied: (results: readonly unknown[]) => boolean
}

/** Runs a change on its own. Returns whether it applied. */
export async function applyPeriodChange(
  db: Db,
  change: PeriodChange,
): Promise<boolean> {
  return change.applied(await atomically(db, change.statements))
}

const one = sql`1`

const rowsIn = (results: readonly unknown[], index: number) =>
  ((results.at(index) as unknown[] | undefined)?.length ?? 0) > 0

/**
 * Adds a period from `write.from`, closing the open one the day before, or
 * corrects a period's value.
 */
export function periodWrite(
  db: Db,
  sequence: PeriodSequence,
  write: PeriodWrite,
): PeriodChange {
  const { value, from, latestStart, onlyIf } = write
  const { scope, owned } = sequence
  const applied = (results: readonly unknown[]) => rowsIn(results, -1)
  if (write.corrects === true) {
    return {
      statements: [
        db
          .update(sequence.table)
          .set({ [sequence.valueKey]: value })
          .where(
            and(
              scope,
              eq(sequence.validFrom, from),
              sequence.correctsAnyPeriod === true
                ? undefined
                : isNull(sequence.validTo),
              owned,
              onlyIf,
            ),
          )
          .returning({ from: sequence.validFrom }),
      ],
      applied,
    }
  }
  // The latest period is closed by this write (or there was none), and
  // nothing starts on or after `from`.
  const ready = and(
    sequence.parent.where,
    owned,
    onlyIf,
    notExists(
      db
        .select({ one })
        .from(sequence.table)
        .where(and(scope, gte(sequence.validFrom, from))),
    ),
    latestStart === null
      ? notExists(db.select({ one }).from(sequence.table).where(scope))
      : exists(
          db
            .select({ one })
            .from(sequence.table)
            .where(
              and(
                scope,
                eq(sequence.validFrom, latestStart),
                eq(sequence.validTo, dayBefore(from)),
              ),
            ),
        ),
  )
  const insert = db
    .insert(sequence.table)
    .select(
      db
        .select({
          id: sql<string>`${crypto.randomUUID()}`.as('id'),
          ...sequence.parent.columns,
          [sequence.valueKey]: sql`${value}`.as('value'),
          validFrom: sql<string>`${from}`.as('valid_from'),
          validTo: sql<null>`null`.as('valid_to'),
        })
        .from(sequence.parent.table)
        .where(ready) as never,
    )
    .returning({ from: sequence.validFrom })
  if (latestStart === null) {
    return { statements: [insert], applied }
  }
  return {
    statements: [
      db
        .update(sequence.table)
        .set({ validTo: dayBefore(from) })
        .where(
          and(
            scope,
            eq(sequence.validFrom, latestStart),
            lt(sequence.validFrom, from),
            isNull(sequence.validTo),
            owned,
            onlyIf,
          ),
        ),
      insert,
    ],
    applied,
  }
}

/**
 * Deletes the latest period and reopens the previous one, while the latest
 * still starts on `undo.latestStart` and the previous one ends the day
 * before; or deletes the only period of a sequence whose first period is
 * removable.
 */
export function periodUndo(
  db: Db,
  sequence: PeriodSequence,
  undo: PeriodUndo,
): PeriodChange {
  const { latestStart, previousStart } = undo
  const { scope, owned } = sequence
  const latest = and(
    scope,
    eq(sequence.validFrom, latestStart),
    isNull(sequence.validTo),
    owned,
  )
  const applied = (results: readonly unknown[]) => rowsIn(results, 0)
  if (previousStart === null) {
    if (sequence.firstRemovable !== true) {
      throw new Error('This sequence keeps its first period')
    }
    return {
      statements: [
        db
          .delete(sequence.table)
          .where(latest)
          .returning({ from: sequence.validFrom }),
      ],
      applied,
    }
  }
  const previous = and(
    scope,
    eq(sequence.validFrom, previousStart),
    eq(sequence.validTo, dayBefore(latestStart)),
  )
  return {
    statements: [
      db
        .delete(sequence.table)
        .where(
          and(
            latest,
            exists(db.select({ one }).from(sequence.table).where(previous)),
          ),
        )
        .returning({ from: sequence.validFrom }),
      db
        .update(sequence.table)
        .set({ validTo: null })
        .where(
          and(
            previous,
            notExists(
              db
                .select({ one })
                .from(sequence.table)
                .where(and(scope, eq(sequence.validFrom, latestStart))),
            ),
          ),
        ),
    ],
    applied,
  }
}

/** The periods of one parent row: `parentId`'s rows of the table. */
function ofParent(
  table: SQLiteTable,
  columns: {
    parentKey: SQLiteColumn
    validFrom: SQLiteColumn
    validTo: SQLiteColumn
    value: SQLiteColumn
  },
  keys: { parent: string; value: string },
  parent: { table: SQLiteTable; id: SQLiteColumn },
) {
  return (
    parentId: string,
    owned: SQL | undefined,
    options: Pick<PeriodSequence, 'correctsAnyPeriod'> = {},
  ): PeriodSequence => ({
    table,
    validFrom: columns.validFrom,
    validTo: columns.validTo,
    value: columns.value,
    valueKey: keys.value,
    scope: eq(columns.parentKey, parentId),
    parent: {
      table: parent.table,
      where: eq(parent.id, parentId),
      columns: { [keys.parent]: parent.id },
    },
    owned,
    ...options,
  })
}

/** A tenancy's rent: any period's value can be corrected. */
export const tenancyRentSequence = (
  tenancyId: string,
  owned: SQL | undefined,
) =>
  ofParent(
    tenancyRents,
    {
      parentKey: tenancyRents.tenancyId,
      validFrom: tenancyRents.validFrom,
      validTo: tenancyRents.validTo,
      value: tenancyRents.amount,
    },
    { parent: 'tenancyId', value: 'amount' },
    { table: tenancies, id: tenancies.id },
  )(tenancyId, owned, { correctsAnyPeriod: true })

/** A tenancy's occupants. */
export const occupantsSequence = ofParent(
  tenancyOccupants,
  {
    parentKey: tenancyOccupants.tenancyId,
    validFrom: tenancyOccupants.validFrom,
    validTo: tenancyOccupants.validTo,
    value: tenancyOccupants.persons,
  },
  { parent: 'tenancyId', value: 'persons' },
  { table: tenancies, id: tenancies.id },
)

/** A usage charge's amounts. */
export const usageChargeSequence = ofParent(
  usageChargeAmounts,
  {
    parentKey: usageChargeAmounts.usageChargeId,
    validFrom: usageChargeAmounts.validFrom,
    validTo: usageChargeAmounts.validTo,
    value: usageChargeAmounts.amount,
  },
  { parent: 'usageChargeId', value: 'amount' },
  { table: usageCharges, id: usageCharges.id },
)

/** A tenant fee's amounts. */
export const tenantFeeSequence = ofParent(
  tenantFeeAmounts,
  {
    parentKey: tenantFeeAmounts.tenantFeeId,
    validFrom: tenantFeeAmounts.validFrom,
    validTo: tenantFeeAmounts.validTo,
    value: tenantFeeAmounts.amount,
  },
  { parent: 'tenantFeeId', value: 'amount' },
  { table: tenantFees, id: tenantFees.id },
)
