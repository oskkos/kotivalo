// How an improvement is deducted (openspec: transactions, "Choosing how an
// improvement is deducted"). Pure, so the year summary, the details and the export
// read the choice the same way.
import type {
  ImprovementDeduction,
  TransactionCategory,
} from '#/server/db/schema'

export interface DeductionEntry {
  category: TransactionCategory
  improvementDeduction: ImprovementDeduction | null
}

/**
 * The choice of an improvement, and null for any other category. A null on an
 * improvement is read as the ten-year deduction: the migration sets it on
 * existing improvements, but until the new code is live the old code can
 * still save one without it.
 */
export function deductionOf(
  entry: DeductionEntry,
): ImprovementDeduction | null {
  if (entry.category !== 'improvement') {
    return null
  }
  return entry.improvementDeduction ?? 'ten_year'
}

/**
 * The choice to store: the entry's own for an improvement, null for any other
 * category, so switching an entry away from Improvement leaves none behind.
 */
export function deductionToStore(
  entry: DeductionEntry,
): ImprovementDeduction | null {
  return entry.category === 'improvement' ? entry.improvementDeduction : null
}
