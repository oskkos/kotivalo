// Putting a suggestion into the entry form's values (openspec:
// receipt-reading, "Reading a receipt into the entry form"). Only a field the
// user hasn't changed is filled in, and only with a value the reading gave: a
// field the reading leaves empty keeps its value. Pure.
import { formatDate, formatAmountInput } from '#/lib/format'
import type { TransactionCategory } from '#/server/db/schema'
import type { Suggestion } from './suggestion'

/** The form fields a reading may fill in. */
export const PREFILLED_FIELDS = ['amount', 'category', 'date', 'note'] as const
export type PrefilledField = (typeof PREFILLED_FIELDS)[number]

export interface PrefillValues {
  amount: string
  category: TransactionCategory
  date: string
  note: string
}

/**
 * The values after the suggestion, and the fields it filled in (the ones to
 * mark *Kuitista*). `changed` holds the fields the user has changed since the
 * form opened.
 */
export function applySuggestion<T extends PrefillValues>(
  values: T,
  changed: ReadonlySet<PrefilledField>,
  suggestion: Suggestion,
): { values: T; filled: Set<PrefilledField> } {
  const next = { ...values }
  const filled = new Set<PrefilledField>()
  const fill = <F extends PrefilledField>(field: F, value: T[F] | null) => {
    if (value !== null && !changed.has(field)) {
      next[field] = value
      filled.add(field)
    }
  }
  fill(
    'amount',
    suggestion.amount === null ? null : formatAmountInput(suggestion.amount),
  )
  fill('category', suggestion.category)
  fill('date', suggestion.date === null ? null : formatDate(suggestion.date))
  fill('note', suggestion.note)
  return { values: next, filled }
}
