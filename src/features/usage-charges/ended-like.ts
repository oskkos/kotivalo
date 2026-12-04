// The ended usage charge a new one looks like (openspec: usage-charges,
// "Adding a usage charge"): the same kind and, for *other*, the same
// description ignoring case and surrounding spaces. The add form tells the
// owner that a price change is made on that charge. It only informs.
import { isEnded } from '#/features/recurring-amounts/periods'
import type { Period } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import type { UsageChargePeriods } from './months'

export interface EndedCharge {
  charge: UsageChargePeriods
  /** The last day it was charged. */
  endedOn: IsoDate
}

/**
 * The last period with an amount above 0: an ended charge's last charged
 * amount and its last day, also when it was ended again from a later month.
 */
export const lastCharged = (
  periods: readonly Period<number>[],
): Period<number> | undefined =>
  [...periods].reverse().find((period) => period.value > 0)

const same = (a: string | null, b: string | null) =>
  (a ?? '').trim().toLocaleLowerCase('fi') ===
  (b ?? '').trim().toLocaleLowerCase('fi')

export function endedLike(
  charges: readonly UsageChargePeriods[],
  today: IsoDate,
  wanted: Pick<UsageChargePeriods, 'kind' | 'description'>,
): EndedCharge | undefined {
  let newest: EndedCharge | undefined
  for (const charge of charges) {
    if (
      charge.kind !== wanted.kind ||
      (charge.kind === 'other' &&
        !same(charge.description, wanted.description)) ||
      !isEnded(charge.periods, today)
    ) {
      continue
    }
    const endedOn = lastCharged(charge.periods)?.validTo
    if (endedOn && (newest === undefined || endedOn > newest.endedOn)) {
      newest = { charge, endedOn }
    }
  }
  return newest
}
