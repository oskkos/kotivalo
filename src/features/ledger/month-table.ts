// The months of the income and costs page as a table (openspec: ledger, "The
// income and costs page as a table on wide screens"). Pure: every cell is a
// sum of the month's own rows, and the costs and the net result are the
// month's own, so the table can't disagree with the months' cards.
import type { Ledger, LedgerMonth, LedgerRow } from './ledger'

export type MonthColumn =
  /** The rent payments, other recorded income or the recorded costs. */
  | { key: 'rent' | 'other_income' | 'recorded' }
  /** A charge or a usage charge; `row` is one of its rows, for its name. */
  | { key: `charge:${string}`; row: LedgerRow }
  | { key: 'costs' | 'net' }
  /** What is listed but not counted. */
  | { key: 'not_counted' }

export interface MonthTableRow {
  month: LedgerMonth
  /** Cents in the order of the columns; null for a cell without an amount. */
  cells: (number | null)[]
}

export interface MonthTable {
  columns: MonthColumn[]
  rows: MonthTableRow[]
  /** The sum of each column. */
  totals: number[]
}

/** The column a counted or uncounted row belongs to. */
function columnOf(row: LedgerRow): MonthColumn['key'] {
  if (!row.counted) {
    return 'not_counted'
  }
  if (row.source.kind === 'month') {
    // By the charge's own id: two charges of one name stay apart.
    return `charge:${row.part}:${row.source.id}`
  }
  if (row.kind === 'cost') {
    return 'recorded'
  }
  return row.source.kind === 'payment' ? 'rent' : 'other_income'
}

/** Maintenance first, then the financing charges, then the usage charges. */
const rank = (row: LedgerRow): number =>
  row.part === 'maintenance_charge'
    ? 0
    : row.part === 'financing_charge'
      ? 1
      : 2

export function monthTable(ledger: Ledger): MonthTable {
  const rows = ledger.months.flatMap((month) => month.rows)
  const used = new Set(rows.map(columnOf))
  const charges = new Map<string, LedgerRow>()
  for (const row of rows) {
    const key = columnOf(row)
    if (key.startsWith('charge:') && !charges.has(key)) {
      charges.set(key, row)
    }
  }
  const columns: MonthColumn[] = [
    { key: 'rent' },
    ...(used.has('other_income') ? [{ key: 'other_income' } as const] : []),
    ...[...charges]
      .map(([key, row]) => ({ key: key as `charge:${string}`, row }))
      .sort((a, b) => rank(a.row) - rank(b.row)),
    { key: 'recorded' },
    { key: 'costs' },
    { key: 'net' },
    ...(used.has('not_counted') ? [{ key: 'not_counted' } as const] : []),
  ]
  const cell = (month: LedgerMonth, key: MonthColumn['key']) => {
    if (key === 'costs' || key === 'net') {
      return month[key]
    }
    const own = month.rows.filter((row) => columnOf(row) === key)
    return own.length === 0
      ? null
      : own.reduce((total, row) => total + row.cents, 0)
  }
  const table = ledger.months.map((month) => ({
    month,
    cells: columns.map((column) => cell(month, column.key)),
  }))
  return {
    columns,
    rows: table,
    totals: columns.map((_, i) =>
      table.reduce((total, row) => total + (row.cells[i] ?? 0), 0),
    ),
  }
}
