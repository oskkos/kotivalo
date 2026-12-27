// A charge invoice's lines against the flat's charges, as a table for wide
// screens (openspec: charge-invoice-reading, "The invoice's charges compared
// on wide screens"). Pure and only shown: what is suggested and accepted is
// `suggest.ts`, whose line matches this uses.
import {
  valueInMonth,
  type Month,
  type Period,
} from '#/features/recurring-amounts/periods'
import { occupantsOn } from '#/features/usage-charges/months'
import type { IsoDate } from '#/lib/dates'
import type { ChargeRef, LineResolution } from './match'
import {
  comparedMonth,
  type FlatForSuggestion,
  type Suggestion,
} from './suggest'
import type { StoredReading } from './stored-reading'

export interface ComparedLine {
  /** The line's index in its period. */
  line: number
  /** The flat's charge the line is; none for a new or a summed one. */
  charge: ChargeRef | null
  /** The flat's monthly amount in cents, null when it has none. */
  now: number | null
  /** The invoice's monthly amount in cents, null when it wasn't read. */
  invoice: number | null
}

export interface Comparison {
  /** The period's index in the reading. */
  period: number
  /** The first day of the month the period is compared in. */
  month: IsoDate
  lines: ComparedLine[]
  /**
   * The sums; null when a line has no amount, waits for a choice or is not a
   * monthly charge of the flat's (a one-off, or left out by the user).
   */
  total: { now: number; invoice: number } | null
}

/** One table for each period that is compared with the flat's charges. */
export function compareWithFlat(
  reading: StoredReading,
  flat: FlatForSuggestion,
  suggestion: Pick<Suggestion, 'kind' | 'resolutions'>,
): Comparison[] {
  if (suggestion.kind !== 'charge_invoice') {
    return []
  }
  return reading.periods.flatMap((period, p) => {
    const resolutions = suggestion.resolutions.filter((r) => r.period === p)
    if (period.start === null || resolutions.length === 0) {
      return []
    }
    const month = comparedMonth(period.start, flat.ownedFrom)
    const lines = resolutions.map(({ line, resolution }) => ({
      line,
      charge: chargeOf(resolution, flat),
      now: amountNow(resolution, flat, month),
      invoice: period.lines[line].amount,
    }))
    const summable =
      resolutions.every(
        ({ resolution: { type } }) => type !== 'choice' && type !== 'none',
      ) && lines.every((line) => line.invoice !== null)
    return [
      {
        period: p,
        month: `${month}-01`,
        lines,
        total: summable
          ? {
              now: sum(lines.map((line) => line.now)),
              invoice: sum(lines.map((line) => line.invoice)),
            }
          : null,
      },
    ]
  })
}

const sum = (amounts: readonly (number | null)[]) =>
  amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0)

/** The one stored charge a line is, whose name the row has. */
function chargeOf(
  resolution: LineResolution,
  flat: FlatForSuggestion,
): ChargeRef | null {
  switch (resolution.type) {
    case 'maintenance':
      return { type: 'maintenance' }
    case 'financing':
      // A charge the invoice's earlier period creates isn't the flat's yet.
      return flat.financing.some((charge) => charge.id === resolution.id)
        ? { type: 'financing', id: resolution.id }
        : null
    case 'usage':
      return resolution.ids.length === 1 &&
        flat.usage.some((charge) => charge.id === resolution.ids[0])
        ? { type: 'usage', id: resolution.ids[0] }
        : null
    case 'new':
    case 'choice':
    case 'none':
      return null
  }
}

function amountNow(
  resolution: LineResolution,
  flat: FlatForSuggestion,
  month: Month,
): number | null {
  const amount = (periods: readonly Period<number>[] | undefined) =>
    valueInMonth(periods ?? [], month) ?? null
  switch (resolution.type) {
    case 'maintenance':
      return amount(flat.maintenance)
    case 'financing':
      return amount(
        flat.financing.find((charge) => charge.id === resolution.id)?.periods,
      )
    case 'usage': {
      const occupants = occupantsOn(flat.tenancies, `${month}-01`)
      const amounts = flat.usage
        .filter((charge) => resolution.ids.includes(charge.id))
        .map((charge) => {
          const value = amount(charge.periods)
          return value !== null && charge.basis === 'per_occupant'
            ? value * occupants
            : value
        })
      return amounts.every((value) => value === null) ? null : sum(amounts)
    }
    case 'new':
    case 'choice':
    case 'none':
      return null
  }
}
