// What the table of a year's entries shows (openspec: transactions, "The
// entries as a table on wide screens"). Pure.
import type { TransactionCategory, TransactionType } from '#/server/db/schema'
import { CATEGORIES } from './categories'

interface Entry {
  type: TransactionType
  category: TransactionCategory
  /** In cents, without a sign. */
  amount: number
}

export interface CategoryCount {
  category: TransactionCategory
  count: number
}

/** The categories that have entries, in the form's order, with their number. */
export function categoryCounts(entries: readonly Entry[]): CategoryCount[] {
  return (Object.keys(CATEGORIES) as TransactionCategory[])
    .map((category) => ({
      category,
      count: entries.filter((entry) => entry.category === category).length,
    }))
    .filter(({ count }) => count > 0)
}

/** The category to show: one without entries means all of them. */
export function shownCategory(
  entries: readonly Entry[],
  category: TransactionCategory | undefined,
): TransactionCategory | undefined {
  return entries.some((entry) => entry.category === category)
    ? category
    : undefined
}

/** Income minus expenses, in cents. */
export function netOf(entries: readonly Entry[]): number {
  return entries.reduce(
    (sum, entry) =>
      sum + (entry.type === 'income' ? entry.amount : -entry.amount),
    0,
  )
}
