// The statistics' figures in one table (openspec: statistics, "The statistics
// figures in one table"): a column for each bar of the net result chart and a
// last one for the period's sums, and a row for each category with an amount,
// the income, the costs and the net result. A pure function over `Figures`, so
// it adds no calculation: the rows of a column add up because they are the
// numbers the charts show.
import { BREAKDOWN, INDEX, type BreakdownKey, type Side } from './breakdown'
import { categoriesIn, type Bar, type Figures, type ViewMode } from './figures'

export type FiguresColumn =
  | { key: string; kind: 'month' | 'year'; bar: Bar }
  /** The sums of the period named under the choice of the view. */
  | { key: 'total'; kind: 'total' }

export type FiguresRow =
  | { key: BreakdownKey; kind: 'category'; side: Side; cents: number[] }
  | { key: 'income' | 'costs' | 'net'; kind: 'sum'; cents: number[] }

export interface AllFigures {
  /** The bars oldest first, then the total. */
  columns: FiguresColumn[]
  /** From the top: the income categories, the income, the cost categories,
   * the costs, the net result. One amount, in cents, for each column. */
  rows: FiguresRow[]
}

export function allFigures(figures: Figures, mode: ViewMode): AllFigures {
  const columns: FiguresColumn[] = [
    ...figures.bars.map((bar) => ({ key: bar.key, kind: mode, bar })),
    { key: 'total', kind: 'total' } as const,
  ]
  const categories = categoriesIn(figures.bars)
  const categoryRows = (side: Side): FiguresRow[] =>
    categories
      .filter((key) => BREAKDOWN[INDEX[key]].side === side)
      .map((key) => ({
        key,
        kind: 'category' as const,
        side,
        cents: [
          ...figures.bars.map((bar) => bar.amounts[INDEX[key]]),
          figures.amounts[INDEX[key]],
        ],
      }))
  const sum = (key: 'income' | 'costs' | 'net'): FiguresRow => ({
    key,
    kind: 'sum',
    cents: [...figures.bars.map((bar) => bar[key]), figures[key]],
  })
  return {
    columns,
    rows: [
      ...categoryRows('income'),
      sum('income'),
      ...categoryRows('costs'),
      sum('costs'),
      sum('net'),
    ],
  }
}
