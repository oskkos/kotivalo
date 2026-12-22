// A flat's year as income and costs month by month (openspec: ledger, "The
// income and costs page"). Pure: the rows are the year summary's items for
// the whole flat, grouped by the month of their date, so the page never
// holds a second set of rules. The year's own totals come from the rows of
// form 7H, not from adding the months up.
import { monthOf, type Month } from '#/features/recurring-amounts/periods'
import { deductionOf } from '#/features/transactions/deduction'
import type {
  Item,
  ItemSource,
  PartKey,
  SummaryEntry,
} from '#/features/year-summary/summary'
import { vacantMonth, type TenancyDates } from '#/features/tenancies/vacancy'
import type { IsoDate } from '#/lib/dates'
import type { TransactionCategory } from '#/server/db/schema'

const WHOLE = 10000

/** Why a listed row is left out of the month's costs and the net result. */
export type RowMark = 'capitalised' | 'improvement_tenths' | 'acquisition_cost'

/** Where a row is recorded or set; the page adds the flat's id. */
export type LedgerLink =
  | { kind: 'rent'; tenancyId: string; month: Month }
  | { kind: 'entry'; id: string }
  /** A charge's month: `maintenance` or a financing charge's id. */
  | { kind: 'charge'; key: string; month: Month; year: number }
  /** A usage charge's month, by the usage charge's id. */
  | { kind: 'usage_charge'; id: string; month: Month; year: number }
  | { kind: 'deposit'; tenancyId: string }

export interface LedgerRow {
  /** Unique within the page. */
  key: string
  date: IsoDate
  /** Income is form 7H row 2.1; every other row is a cost. */
  kind: 'income' | 'cost'
  part: PartKey
  /** The whole flat's amount, cents; damage kept from a deposit is negative. */
  cents: number
  /** False for a row listed but not in the month's costs and net result. */
  counted: boolean
  /** From the periods (a charge, a usage charge), not a recorded payment. */
  computed: boolean
  mark: RowMark | null
  source: ItemSource
  link: LedgerLink
}

export interface LedgerMonth {
  month: Month
  /** True when no tenancy ran on any day of the month. */
  vacant: boolean
  rows: LedgerRow[]
  /** Cents, from the counted rows. */
  income: number
  costs: number
  net: number
}

/** A tenth of an improvement that the year counts, or the tenths left over. */
export interface LedgerTenth {
  key: string
  entryId: string
  category: TransactionCategory
  note: string | null
  date: IsoDate
  /** Which of the ten tenths the year is, from 1. */
  tenth: number
  /** The year's tenth of the full amount, cents. */
  cents: number
  link: LedgerLink
}

export interface Ledger {
  /** Newest first; only the months that have rows. */
  months: LedgerMonth[]
  /** The tenths the year counts, in the order the items come. */
  tenths: LedgerTenth[]
  /** Tenths not deducted for a share that fell: acquisition cost, not counted. */
  remainders: LedgerTenth[]
}

export interface LedgerInput {
  /** `flatItems()` of the holder `whole`. */
  items: readonly Item[]
  outside: readonly Item[]
  /** The input's entries: the year's and the earlier years' improvements. */
  entries: readonly SummaryEntry[]
  tenancies: readonly TenancyDates[]
  year: number
}

/** Where a row opens, by what it is (design.md, "What a row opens"). */
export function ledgerLink(source: ItemSource, year: number): LedgerLink {
  switch (source.kind) {
    case 'payment':
      return { kind: 'rent', tenancyId: source.tenancyId, month: source.month }
    case 'entry':
      return { kind: 'entry', id: source.id }
    case 'deposit_damage':
      return { kind: 'deposit', tenancyId: source.tenancyId }
    case 'month':
      return { kind: 'charge', key: source.id, month: source.month, year }
  }
}

const CHARGES: readonly PartKey[] = ['maintenance_charge', 'financing_charge']

const linkOf = (item: Item, year: number): LedgerLink =>
  item.source.kind === 'month' && !CHARGES.includes(item.part)
    ? {
        kind: 'usage_charge',
        id: item.source.id,
        month: item.source.month,
        year,
      }
    : ledgerLink(item.source, year)

/** A part of the amount, rounded half up to the cent. */
const portion = (item: Item): number => {
  const divisor = item.divisor ?? 1
  return Math.floor(
    (2 * item.cents * (item.multiplier ?? 1) * item.share + divisor * WHOLE) /
      (2 * divisor * WHOLE),
  )
}

function tenthOf(item: Item, year: number, tenth: number): LedgerTenth {
  const { source } = item
  if (source.kind !== 'entry') {
    throw new Error('A tenth without its entry')
  }
  return {
    key: `tenth-${item.part}-${source.id}-${String(tenth)}`,
    entryId: source.id,
    category: source.category,
    note: source.note,
    date: item.date,
    tenth,
    cents: portion(item),
    link: ledgerLink(source, year),
  }
}

/** Groups the whole flat's items into the year's months and tenths. */
export function ledgerOfYear(input: LedgerInput): Ledger {
  const { year } = input
  const prefix = `${String(year)}-`
  const rows: LedgerRow[] = []
  let sequence = 0
  const add = (
    item: Pick<Item, 'part' | 'date' | 'source' | 'cents'>,
    over: {
      cents?: number
      kind: LedgerRow['kind']
      counted: boolean
      mark: RowMark | null
      link: LedgerLink
    },
  ) => {
    sequence += 1
    rows.push({
      key: `row-${String(sequence)}`,
      date: item.date,
      part: item.part,
      cents: over.cents ?? item.cents,
      kind: over.kind,
      counted: over.counted,
      computed: item.source.kind === 'month',
      mark: over.mark,
      source: item.source,
      link: over.link,
    })
  }

  // In the order the rows of a month are shown: what was recorded by date,
  // then damage kept, then the month's charges.
  const recorded: Item[] = []
  const damage: Item[] = []
  const charged: Item[] = []
  for (const item of input.items) {
    if (item.part === 'improvement_tenths') {
      continue
    }
    if (item.source.kind === 'month') {
      charged.push(item)
    } else if (item.source.kind === 'deposit_damage') {
      damage.push(item)
    } else {
      recorded.push(item)
    }
  }
  const tenthItems = input.items.filter((i) => i.part === 'improvement_tenths')
  const tenthIds = new Set(
    tenthItems.flatMap((i) => (i.source.kind === 'entry' ? [i.source.id] : [])),
  )
  // The year's improvements in full, not counted: their tenths are listed
  // under the year (design.md, "An improvement is listed twice, on purpose").
  const improvements = input.entries.filter(
    (entry) =>
      entry.date.startsWith(prefix) &&
      deductionOf(entry) === 'ten_year' &&
      tenthIds.has(entry.id),
  )

  const byDate = (a: { date: IsoDate }, b: { date: IsoDate }) =>
    a.date.localeCompare(b.date)
  const income = (item: Item): LedgerRow['kind'] =>
    item.row === '2.1' ? 'income' : 'cost'
  const full = [
    ...recorded.map((item) => ({ item, full: false })),
    ...improvements.map((entry) => ({
      item: {
        part: 'improvement_tenths',
        date: entry.date,
        cents: entry.amount,
        source: {
          kind: 'entry',
          id: entry.id,
          category: entry.category,
          note: entry.note,
        },
      } as Item,
      full: true,
    })),
    ...input.outside
      .filter((item) => item.part === 'improvement')
      .map((item) => ({ item, full: true })),
  ].sort((a, b) => byDate(a.item, b.item))
  for (const { item, full: isFull } of full) {
    if (isFull) {
      add(item, {
        kind: 'cost',
        counted: false,
        mark:
          item.part === 'improvement'
            ? 'acquisition_cost'
            : 'improvement_tenths',
        link: linkOf(item, year),
      })
    } else {
      add(item, {
        kind: income(item),
        counted: true,
        mark: null,
        link: linkOf(item, year),
      })
    }
  }
  for (const item of [...damage].sort(byDate)) {
    add(item, {
      cents: -item.cents,
      kind: 'cost',
      counted: true,
      mark: null,
      link: linkOf(item, year),
    })
  }
  for (const item of charged) {
    add(item, {
      kind: income(item),
      counted: true,
      mark: null,
      link: linkOf(item, year),
    })
  }
  for (const item of input.outside) {
    if (item.part === 'financing_charge' && item.source.kind === 'month') {
      add(item, {
        kind: 'cost',
        counted: false,
        mark: 'capitalised',
        link: linkOf(item, year),
      })
    }
  }

  const monthOfRow = (row: LedgerRow): Month =>
    row.source.kind === 'month' ? row.source.month : monthOf(row.date)
  const months = [...new Set(rows.map(monthOfRow))]
    .sort((a, b) => b.localeCompare(a))
    .map((month): LedgerMonth => {
      const own = rows.filter((row) => monthOfRow(row) === month)
      const sum = (kind: LedgerRow['kind']) =>
        own
          .filter((row) => row.counted && row.kind === kind)
          .reduce((total, row) => total + row.cents, 0)
      return {
        month,
        vacant: vacantMonth(input.tenancies, month),
        rows: own,
        income: sum('income'),
        costs: sum('cost'),
        net: sum('income') - sum('cost'),
      }
    })

  return {
    months,
    tenths: tenthItems.map((item) =>
      tenthOf(
        item,
        year,
        item.source.kind === 'entry' ? (item.source.tenth ?? 0) : 0,
      ),
    ),
    remainders: input.outside
      .filter((item) => item.part === 'improvement_remainder')
      .map((item) => tenthOf(item, year, 0)),
  }
}
