// What a tenancy's new dates must leave inside it (openspec: tenancies,
// "Payments stay inside their tenancy", "Rent changes stay inside their
// tenancy", "Occupants and fees stay inside their tenancy"): its rent
// payments, its one-off rents, its rent periods and its occupants and fee
// periods. Correcting
// and ending a tenancy check the same rules, in this order, so a date that
// breaks several shows the same reason from both. Pure.
import { monthOf, type Period } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import type { AlertReason } from '#/lib/reasons'
import type { TenancyPeriods } from './month'
import { paymentsOutside } from './rules'

export type InsideProblem = Extract<
  AlertReason,
  | 'tenancy_has_payments_outside'
  | 'tenancy_rent_exception_outside'
  | 'tenancy_start_after_rent_change'
  | 'tenancy_has_rent_after_end'
  | 'tenancy_start_after_change'
  | 'tenancy_has_changes_after_end'
>

/** A first period moved from its start to the tenancy's new start. */
export interface Move {
  from: IsoDate
  to: IsoDate
}

/** Where a new start moves the first periods; null where they stay. */
export interface StartMoves {
  rent: Move | null
  occupants: Move | null
  fees: (Move & { feeId: string })[]
}

/** The tenancy as stored, with what must stay inside it. */
export interface TenancyContents extends TenancyPeriods {
  validFrom: IsoDate
  /** The months (`YYYY-MM`) with rent payments. */
  paymentMonths: readonly string[]
}

/**
 * Whether the tenancy's contents fit inside the new dates, with where a
 * new start moves the first periods.
 */
export function stayInside(
  tenancy: TenancyContents,
  next: { validFrom: IsoDate; validTo: IsoDate | null },
): { ok: true; moves: StartMoves } | { ok: false; reason: InsideProblem } {
  const { validFrom, validTo } = next
  const refuse = (reason: InsideProblem) => ({ ok: false as const, reason })
  if (paymentsOutside(tenancy.paymentMonths, validFrom, validTo)) {
    return refuse('tenancy_has_payments_outside')
  }
  if (rentExceptionsOutside(tenancy.rentExceptions, validFrom, validTo)) {
    return refuse('tenancy_rent_exception_outside')
  }
  const move = <T>(periods: readonly Period<T>[]) =>
    firstPeriodMove(periods, tenancy.validFrom, validFrom)
  const rent = move(tenancy.rent)
  if (!rent.ok) {
    return refuse('tenancy_start_after_rent_change')
  }
  if (periodAfterEnd(tenancy.rent, validTo)) {
    return refuse('tenancy_has_rent_after_end')
  }
  const occupants = move(tenancy.occupants)
  const fees = tenancy.fees.map((fee) => ({ fee, moved: move(fee.amounts) }))
  if (!occupants.ok || fees.some(({ moved }) => !moved.ok)) {
    return refuse('tenancy_start_after_change')
  }
  if (
    periodAfterEnd(tenancy.occupants, validTo) ||
    tenancy.fees.some((fee) => feeChangesAfterEnd(fee.amounts, validTo))
  ) {
    return refuse('tenancy_has_changes_after_end')
  }
  return {
    ok: true,
    moves: {
      rent: rent.move,
      occupants: occupants.move,
      fees: fees.flatMap(({ fee, moved }) =>
        moved.ok && moved.move ? [{ feeId: fee.id, ...moved.move }] : [],
      ),
    },
  }
}

/** A one-off rent needs a day of the tenancy in its month. */
export function rentExceptionsOutside(
  exceptions: readonly { month: string }[],
  validFrom: IsoDate,
  validTo: IsoDate | null,
): boolean {
  return exceptions.some(
    (e) =>
      e.month < monthOf(validFrom) ||
      (validTo !== null && e.month > monthOf(validTo)),
  )
}

/**
 * Where a new start leaves the first period of a tenancy's rent, occupants
 * or a fee: moved to the new start when it started on the old one or the
 * new start is after it, else where it is (`move` null). A start on or after
 * the second period's start is refused.
 */
function firstPeriodMove<T>(
  periods: readonly Period<T>[],
  oldStart: IsoDate,
  newStart: IsoDate,
): { ok: true; move: Move | null } | { ok: false } {
  const first = periods.at(0)
  const second = periods.at(1)
  if (second !== undefined && newStart >= second.validFrom) {
    return { ok: false }
  }
  if (
    first === undefined ||
    first.validFrom === newStart ||
    (first.validFrom !== oldStart && newStart < first.validFrom)
  ) {
    return { ok: true, move: null }
  }
  return { ok: true, move: { from: first.validFrom, to: newStart } }
}

/** A last day before the latest period's start would leave it outside. */
function periodAfterEnd<T>(
  periods: readonly Period<T>[],
  lastDay: IsoDate | null,
): boolean {
  const latest = periods.at(-1)
  return lastDay !== null && latest !== undefined && latest.validFrom > lastDay
}

/**
 * A fee changes after `lastDay`: a period with an amount above 0 starts
 * after it. A 0 € period there only records that the fee ends with the
 * tenancy, so it doesn't count.
 */
function feeChangesAfterEnd(
  amounts: readonly Period<number>[],
  lastDay: IsoDate | null,
): boolean {
  return (
    lastDay !== null &&
    amounts.some((p) => p.validFrom > lastDay && p.value !== 0)
  )
}
