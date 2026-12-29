// What each form 7H row is counted from (openspec: year-summary, "The
// breakdown of a form 7H row"): the items of `flatItems()` grouped by part and
// by the share they count at. Pure: the amounts shown are the rows' own, so
// the breakdown never disagrees with them.
import { nextMonth, type Month } from '#/features/recurring-amounts/periods'
import type { TransactionCategory } from '#/server/db/schema'
import type { IsoDate } from '#/lib/dates'
import type { TenantName } from '#/lib/tenant-names'
import {
  PART_ORDER,
  ROW_NUMBERS,
  type FlatYear,
  type Item,
  type PartKey,
  type RowNumber,
} from './summary'

const WHOLE = 10000

/** One line under a part, in full amounts for the whole flat (cents). */
export type BreakdownLine =
  | {
      kind: 'payment'
      date: IsoDate
      month: Month
      tenancyId: string
      tenants: readonly TenantName[] | null
      fromDeposit: boolean
      cents: number
    }
  | {
      kind: 'entry'
      date: IsoDate
      id: string
      category: TransactionCategory
      note: string | null
      /** The full amount, cents. */
      cents: number
      /** An improvement's tenth: which of the ten the year is, from 1. */
      tenth?: number
    }
  | {
      /** Consecutive months of one charge with the same monthly amount. */
      kind: 'run'
      /** A financing charge's name or a usage charge's description. */
      name: string | null
      from: Month
      to: Month
      monthly: number
      /** The run's total, cents. */
      cents: number
      /** A one-off month is a run of its own: its note. */
      oneOff?: { note: string | null }
    }
  | {
      kind: 'deposit_damage'
      date: IsoDate
      tenancyId: string
      tenants: readonly TenantName[] | null
      cents: number
    }

/** The lines counted at one share, in date order. */
export interface ShareGroup {
  /** Basis points. */
  share: number
  /** The lines' total, cents. */
  cents: number
  /**
   * The improvements' tenths: a tenth of the total, before the share, cents
   * rounded half up. The part's amount is still the row's, rounded once.
   */
  tenth?: number
  lines: BreakdownLine[]
}

export interface PartBreakdown {
  part: PartKey
  groups: ShareGroup[]
  /** False when every group is at the whole flat's 10000 basis points. */
  shared: boolean
  /** The part's amount as the row has it, cents (negative for damage kept). */
  cents: number
  /**
   * Damage kept from deposits (cents, all 0 or above): the compensation at the
   * share, how much of it the row counts (at most the annual repairs) and the
   * rest, on the Not on form 7H card.
   */
  damage?: { compensation: number; counted: number; outside: number }
}

export type RowBreakdown = PartBreakdown[]

/** The month's items of one charge, joined into one amount per month. */
function runsOf(items: readonly Item[]): BreakdownLine[] {
  // By the charge's id, so two charges with the same name or none stay apart.
  const byCharge = new Map<
    string,
    {
      name: string | null
      months: Map<Month, { cents: number; oneOff?: { note: string | null } }>
    }
  >()
  for (const item of items) {
    if (item.source.kind !== 'month') {
      continue
    }
    const charge = byCharge.get(item.source.id) ?? {
      name: item.source.name,
      months: new Map<
        Month,
        { cents: number; oneOff?: { note: string | null } }
      >(),
    }
    const month = charge.months.get(item.source.month)
    charge.months.set(item.source.month, {
      cents: (month?.cents ?? 0) + item.cents,
      ...(item.source.oneOff && { oneOff: item.source.oneOff }),
    })
    byCharge.set(item.source.id, charge)
  }
  const runs: Extract<BreakdownLine, { kind: 'run' }>[] = []
  for (const { name, months } of byCharge.values()) {
    let current: (typeof runs)[number] | undefined
    for (const [month, { cents, oneOff }] of [...months].sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      // A one-off month is a run of its own, and so is the month after it.
      if (
        current?.monthly === cents &&
        nextMonth(current.to) === month &&
        current.oneOff === undefined &&
        oneOff === undefined
      ) {
        current.to = month
        current.cents += cents
      } else {
        current = {
          kind: 'run',
          name,
          from: month,
          to: month,
          monthly: cents,
          cents,
          ...(oneOff && { oneOff }),
        }
        runs.push(current)
      }
    }
  }
  return runs.sort(
    (a, b) =>
      a.from.localeCompare(b.from) ||
      (a.name ?? '').localeCompare(b.name ?? ''),
  )
}

function lineOf(item: Item): BreakdownLine[] {
  const { source } = item
  switch (source.kind) {
    case 'payment':
      return [
        {
          kind: 'payment',
          date: item.date,
          month: source.month,
          tenancyId: source.tenancyId,
          tenants: source.tenants,
          fromDeposit: source.fromDeposit,
          cents: item.cents,
        },
      ]
    case 'entry':
      return [
        {
          kind: 'entry',
          date: item.date,
          id: source.id,
          category: source.category,
          note: source.note,
          cents: item.cents,
          ...(source.tenth !== undefined && { tenth: source.tenth }),
        },
      ]
    case 'deposit_damage':
      return [
        {
          kind: 'deposit_damage',
          date: item.date,
          tenancyId: source.tenancyId,
          tenants: source.tenants,
          cents: item.cents,
        },
      ]
    case 'month':
      return []
  }
}

/** The part's items in date order, split where the share changes. */
function groupsOf(items: readonly Item[]): ShareGroup[] {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date))
  const groups: { share: number; items: Item[] }[] = []
  for (const item of sorted) {
    const last = groups.at(-1)
    if (last?.share === item.share) {
      last.items.push(item)
    } else {
      groups.push({ share: item.share, items: [item] })
    }
  }
  return groups.map(({ share, items: own }) => {
    const cents = own.reduce((sum, item) => sum + item.cents, 0)
    // A part's items share one divisor (summary.ts, `Weighted`).
    const divisor = own[0]?.divisor ?? 1
    return {
      share,
      cents,
      ...(divisor !== 1 && {
        tenth: Math.floor((2 * cents + divisor) / (2 * divisor)),
      }),
      lines: [...own.flatMap(lineOf), ...runsOf(own)],
    }
  })
}

/** The row's negative damage part and the surplus, as positive amounts. */
function damageOf(
  rowCents: number,
  outside: number,
): NonNullable<PartBreakdown['damage']> {
  // With no annual repairs the row has no damage part: 0, never -0.
  const counted = rowCents === 0 ? 0 : -rowCents
  return { compensation: counted + outside, counted, outside }
}

/**
 * Each row's parts with the items they are counted from. `items` and the
 * rows come from the same flat, holder and year.
 */
export function rowBreakdown(
  items: readonly Item[],
  year: Pick<FlatYear, 'rows' | 'outside'>,
): Record<RowNumber, RowBreakdown> {
  return Object.fromEntries(
    ROW_NUMBERS.map((row) => {
      const own = items.filter((item) => item.row === row)
      const parts = PART_ORDER.filter((part) =>
        own.some((item) => item.part === part),
      ).map((part): PartBreakdown => {
        const groups = groupsOf(own.filter((item) => item.part === part))
        const cents =
          year.rows[row].parts.find((p) => p.key === part)?.cents ?? 0
        return {
          part,
          groups,
          shared: groups.some((group) => group.share !== WHOLE),
          cents,
          ...(part === 'deposit_damage'
            ? { damage: damageOf(cents, year.outside.depositDamage) }
            : {}),
        }
      })
      return [row, parts]
    }),
  ) as Record<RowNumber, RowBreakdown>
}
