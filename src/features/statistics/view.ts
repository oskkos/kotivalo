// What the statistics page is sent (openspec: statistics): the months of each
// flat the figures are made of, computed for one holder, and the flats that
// are not in the figures with the reason. Nothing of a flat without Plus
// beyond its address.
import type { HolderView } from '#/features/year-summary/view'
import type { IsoDate } from '#/lib/dates'
import type { FlatStatistics } from './months'
import type { Trend } from './trend'

/** Why a flat is not in the figures. */
export type LeftOutReason =
  /** No Plus covers it. */
  | 'no_plus'
  /** The chosen person has had no share in it. */
  | 'no_share'
  /** It has no recorded rent payment or entry with a full month yet. */
  | 'nothing_recorded'

export interface StatisticsFlat {
  propertyId: string
  streetAddress: string
  /** The holder's months; `start` is null before the first full month. */
  statistics: FlatStatistics
  /** The whole flat's rent and charges over time; null with neither set. */
  trend: Trend | null
}

export interface StatisticsView {
  /** Today in Finland. */
  today: IsoDate
  /** The user has Kotivalo Plus. */
  hasPlus: boolean
  /** The flats the user has access to, archived included. */
  accessible: number
  /** Of those, the flats some Plus covers. */
  covered: number
  /** Whose figures. */
  holder: HolderView
  /** Others who have had a share in a covered flat, and the flats; by name. */
  people: { userId: string; name: string | null; flats: number }[]
  /** The covered flats the user and everyone have had a share in. */
  counts: { own: number; whole: number }
  /** The covered flats the holder has had a share in, by address. */
  flats: StatisticsFlat[]
  /** The flats not in the figures, by address. */
  leftOut: {
    propertyId: string
    streetAddress: string
    reason: LeftOutReason
  }[]
}
