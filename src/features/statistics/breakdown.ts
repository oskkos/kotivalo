// The categories of the statistics' income and costs (openspec: statistics,
// "Income and costs by category"; design.md, "The categories"). Their order is
// the stacking order of the chart, the order of its legend and the order of
// the amounts of a month, which are sent as a plain list to keep the answer
// small.
import type { TransactionCategory } from '#/server/db/schema'

export type Side = 'income' | 'costs'

/** Each side from the zero line outwards, the income first. */
export const BREAKDOWN = [
  { key: 'rent_payments', side: 'income' },
  { key: 'other_income', side: 'income' },
  { key: 'maintenance_charge', side: 'costs' },
  { key: 'financing_charges', side: 'costs' },
  { key: 'usage_charges', side: 'costs' },
  { key: 'annual_repairs', side: 'costs' },
  { key: 'improvements', side: 'costs' },
  { key: 'other_costs', side: 'costs' },
] as const satisfies readonly { key: string; side: Side }[]

export type BreakdownKey = (typeof BREAKDOWN)[number]['key']

/** Cents of each category, in the order of `BREAKDOWN`. */
export type Amounts = readonly number[]

/** Where each category's amount is in `Amounts`. */
export const INDEX = Object.fromEntries(
  BREAKDOWN.map(({ key }, i) => [key, i]),
) as Record<BreakdownKey, number>

/** The category an income or expense entry counts in. */
export const ENTRY_BREAKDOWN: Record<TransactionCategory, BreakdownKey> = {
  tenant_water_charge: 'other_income',
  other_income: 'other_income',
  annual_repair: 'annual_repairs',
  improvement: 'improvements',
  water_charge: 'other_costs',
  insurance: 'other_costs',
  other_expense: 'other_costs',
}

export const noAmounts = (): number[] => BREAKDOWN.map(() => 0)

/** The total of one side, so a total can't disagree with its parts. */
export const sideTotal = (amounts: Amounts, side: Side): number =>
  BREAKDOWN.reduce(
    (sum, category, i) => (category.side === side ? sum + amounts[i] : sum),
    0,
  )

/** One category's part of a stacked bar, in cents from zero. */
export interface Segment {
  key: BreakdownKey
  from: number
  to: number
}

/** One side's categories with an amount, stacked from zero in their order. */
export function segmentsOf(amounts: Amounts, side: Side): Segment[] {
  return BREAKDOWN.reduce<Segment[]>((segments, category, i) => {
    if (category.side === side && amounts[i] > 0) {
      const from = segments.at(-1)?.to ?? 0
      segments.push({ key: category.key, from, to: from + amounts[i] })
    }
    return segments
  }, [])
}
