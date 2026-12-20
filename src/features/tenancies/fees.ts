// A tenancy's tenant fees (openspec: tenancies, "Tenant fees are recorded as
// periods", "Occupants and fees of a new tenancy"). A fee's amount in a month
// is part of the tenancy's month (`month.ts`). Pure: no database access.
import type { Period } from '#/features/recurring-amounts/periods'
import { dayBefore, type IsoDate } from '#/lib/dates'
import type { ChargeBasis, ChargeKind } from '#/server/db/schema'

/** A tenant fee as the rent calculations and the pages read it. */
export interface FeeOfTenancy {
  id: string
  kind: ChargeKind
  /** Set for the kind `other`. */
  description: string | null
  basis: ChargeBasis
  /** Cents per month or per occupant per month, oldest first. */
  amounts: readonly Period<number>[]
}

/** A tenancy with its tenant fees, for offering them to the next one. */
export interface TenancyWithFees {
  id: string
  validFrom: IsoDate
  /** The last day; null while an open-ended tenancy runs. */
  validTo: IsoDate | null
  fees: readonly FeeOfTenancy[]
}

/** A fee offered to the next tenancy, with the amount it carries over. */
export interface OfferedFee {
  fee: FeeOfTenancy
  /** Cents: the amount in force on the previous tenancy's last day. */
  amount: number
}

/**
 * The fees of the tenancy that starts last before `start` that aren't ended
 * on its last day (openspec: tenancies, "Occupants and fees of a new
 * tenancy"), each with the amount it carries over.
 */
export function offeredFees(
  tenancies: readonly TenancyWithFees[],
  start: IsoDate,
): OfferedFee[] {
  let previous: TenancyWithFees | undefined
  for (const tenancy of tenancies) {
    if (
      tenancy.validFrom < start &&
      (previous === undefined || tenancy.validFrom > previous.validFrom)
    ) {
      previous = tenancy
    }
  }
  if (previous === undefined) {
    return []
  }
  const lastDay = previous.validTo
  return previous.fees.flatMap((fee) => {
    const inForce = fee.amounts
      .filter((p) => lastDay === null || p.validFrom <= lastDay)
      .at(-1)
    return inForce !== undefined && inForce.value > 0
      ? [{ fee, amount: inForce.value }]
      : []
  })
}

/** A fee's new amount from a date, or a new fee with its first amount. */
export type FeeAmountChange =
  | { feeId: string; amount: number; from: IsoDate }
  | { fee: Omit<FeeOfTenancy, 'id' | 'amounts'>; amount: number; from: IsoDate }

/** The id a new fee has in `withFeeAmount()`'s result until it is saved. */
export const NEW_FEE_ID = 'new'

/**
 * The fees as they would be after `change`: a new fee with one period, or
 * the fee's new period from `from`, closing the latest one the day before;
 * an amount dated on the latest period's own start corrects that period
 * (openspec: tenancies, "Changing a tenant fee"). Pure.
 */
export function withFeeAmount(
  fees: readonly FeeOfTenancy[],
  change: FeeAmountChange,
): FeeOfTenancy[] {
  const period = { validFrom: change.from, validTo: null, value: change.amount }
  if ('fee' in change) {
    return [...fees, { ...change.fee, id: NEW_FEE_ID, amounts: [period] }]
  }
  return fees.map((fee) => {
    if (fee.id !== change.feeId) {
      return fee
    }
    const latest = fee.amounts.at(-1)
    if (latest === undefined) {
      return { ...fee, amounts: [period] }
    }
    const earlier = fee.amounts.slice(0, -1)
    return {
      ...fee,
      amounts:
        latest.validFrom === change.from
          ? [...earlier, { ...latest, value: change.amount }]
          : [
              ...earlier,
              { ...latest, validTo: dayBefore(change.from) },
              period,
            ],
    }
  })
}
