// Amounts by category for the statistics' tests: the categories given, the
// others 0.
import {
  BREAKDOWN,
  type Amounts,
  type BreakdownKey,
} from '#/features/statistics/breakdown'

export const amountsOf = (
  cents: Partial<Record<BreakdownKey, number>>,
): Amounts => BREAKDOWN.map(({ key }) => cents[key] ?? 0)
