// A tenancy's tenant fees (openspec: tenancies, "Tenant fees are recorded as
// periods", "Occupants and fees of a new tenancy"). A fee's amount in a month
// is part of the tenancy's month (`month.ts`). Pure: no database access.
import type { Period } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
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
