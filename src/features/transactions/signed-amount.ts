import { formatMoneyChange } from '#/lib/format'
import type { TransactionType } from '#/server/db/schema'

/** The amount with its sign: income +, expense −. */
export function signedAmount(entry: { type: TransactionType; amount: number }) {
  return formatMoneyChange(
    entry.type === 'income' ? entry.amount : -entry.amount,
  )
}
