// Whose share and on which day (openspec: year-summary, "Shares on the cash
// basis"): shared by the summary and the tenths of improvements.
import { sharesOn, type Period } from '#/features/ownership/periods'
import type { IsoDate } from '#/lib/dates'

/** Whose figures: one owner's share, or the whole flat at every owner's share. */
export type Holder = { kind: 'owner'; userId: string } | { kind: 'whole' }

/** The holder's basis points in a period: one owner's, or all owners' summed. */
export function holderShare(
  period: { shares: readonly { userId: string; share: number }[] },
  holder: Holder,
): number {
  if (holder.kind === 'whole') {
    return period.shares.reduce((sum, s) => sum + s.share, 0)
  }
  return period.shares.find((s) => s.userId === holder.userId)?.share ?? 0
}

/** The holder's basis points on a day. */
export const shareOn = (
  ownership: readonly Period[],
  holder: Holder,
  date: IsoDate,
): number => holderShare({ shares: sharesOn(ownership, date) }, holder)

/** The last day of the year counted: 31 December, or today in the current year. */
export const lastDayCounted = (year: number, today: IsoDate): IsoDate =>
  `${String(year)}-12-31` < today ? `${String(year)}-12-31` : today
