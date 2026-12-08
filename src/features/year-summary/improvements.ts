// The ten-year deduction of improvements (openspec: year-summary, "Ten-year
// deduction of an improvement"; design.md, "The tenths are a pure module").
// An improvement with the ten-year deduction is deducted in tenths in row
// 2.5 of the ten tax years from the year paid, at the holder's counted
// share: the share on the date paid, lowered to the share at the end of each
// year where that is lower, never raised. When the counted share falls, the
// tenths of the fall not yet deducted go to the acquisition cost. A fall from
// 31 December to 1 January belongs to the year that ends: its tenth is
// deducted and the tenths after it go to the acquisition cost.
import type { Period } from '#/features/ownership/periods'
import { deductionOf } from '#/features/transactions/deduction'
import type { IsoDate } from '#/lib/dates'
import { lastDayCounted, shareOn, type Holder } from './shares'
import type { Item, ItemSource, SummaryEntry } from './summary'

/** The tax years an improvement is deducted over. */
export const TENTHS = 10

export interface ImprovementYear {
  /** Row 2.5: a tenth of each improvement at its counted share. */
  tenths: Item[]
  /** The year's improvements added to the acquisition cost by choice. */
  toAcquisitionCost: Item[]
  /** Tenths not yet deducted, added to the acquisition cost as the share fell. */
  remainder: Item[]
}

const yearOf = (date: IsoDate) => Number(date.slice(0, 4))

/**
 * The improvements of the year for the holder. `entries` may hold earlier
 * years' entries; only improvements count here, the year's own other entries
 * are the summary's.
 */
export function improvementYear(
  entries: readonly SummaryEntry[],
  ownership: readonly Period[],
  holder: Holder,
  year: number,
  today: IsoDate,
): ImprovementYear {
  const result: ImprovementYear = {
    tenths: [],
    toAcquisitionCost: [],
    remainder: [],
  }
  for (const entry of entries) {
    const deduction = deductionOf(entry)
    const paid = yearOf(entry.date)
    if (deduction === null || paid > year) {
      continue
    }
    const onDate = shareOn(ownership, holder, entry.date)
    // An improvement paid on a day without a share isn't the holder's.
    if (onDate === 0) {
      continue
    }
    const source = (tenth?: number): ItemSource => ({
      kind: 'entry',
      id: entry.id,
      category: entry.category,
      note: entry.note,
      ...(tenth !== undefined && { tenth }),
    })
    if (deduction === 'acquisition_cost') {
      if (paid === year) {
        result.toAcquisitionCost.push({
          row: null,
          part: 'improvement',
          cents: entry.amount,
          date: entry.date,
          share: onDate,
          source: source(),
        })
      }
      continue
    }
    if (year - paid >= TENTHS) {
      continue
    }
    // The counted share at the start of each year, at its end, and after
    // the turn of the year: a fall from 31 December to 1 January belongs to
    // the year that ends, whose tenth is deducted, so it isn't counted again
    // in the next year.
    let start = onDate
    let counted = onDate
    let next = onDate
    for (let y = paid; y <= year; y++) {
      start = next
      counted = Math.min(
        start,
        shareOn(ownership, holder, lastDayCounted(y, today)),
      )
      const newYear = `${String(y + 1)}-01-01`
      next =
        newYear <= today
          ? Math.min(counted, shareOn(ownership, holder, newYear))
          : counted
    }
    // The tenths before this year are deducted; the rest, this year's
    // included, go with the share that fell in the year, and the rest after
    // this year's with the share that fell at its end.
    const deducted = year - paid
    const remainder = (share: number, multiplier: number) => {
      if (share > 0 && multiplier > 0) {
        result.remainder.push({
          row: null,
          part: 'improvement_remainder',
          cents: entry.amount,
          date: entry.date,
          share,
          multiplier,
          divisor: TENTHS,
          source: source(),
        })
      }
    }
    remainder(start - counted, TENTHS - deducted)
    remainder(counted - next, TENTHS - deducted - 1)
    if (counted > 0) {
      result.tenths.push({
        row: '2.5',
        part: 'improvement_tenths',
        cents: entry.amount,
        date: entry.date,
        share: counted,
        divisor: TENTHS,
        source: source(deducted + 1),
      })
    }
  }
  return result
}
