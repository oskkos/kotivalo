// Putting a paper's suggestion into the add document form's values (openspec:
// read-paper-on-file-choice, design decision 6). Only a field the user hasn't
// changed is filled in, and the category only while it is empty; a field the
// reading leaves empty keeps its value. The form keeps two sets apart: the
// fields whose value came from a reading (which a new file takes back), and
// the marks shown (which the kind decides). Pure.
import { formatDate } from '#/lib/format'
import type { DocumentCategory } from '#/server/db/schema'
import type { PaperSuggestion } from './paper-suggestion'

/** The form fields a paper's reading may fill in. */
export type PaperField = 'name' | 'date' | 'category'

export interface PaperValues {
  name: string
  /** As typed, `d.m.yyyy`. */
  date: string
  /** `''` for none, as the form holds it. */
  category: DocumentCategory | ''
}

/**
 * The values after the suggestion, and the fields it filled in. `changed` holds
 * the fields the user has changed. A name the file's name gave is not the
 * user's change, so it is replaced.
 */
export function applyPaperSuggestion<T extends PaperValues>(
  values: T,
  changed: ReadonlySet<PaperField>,
  suggestion: PaperSuggestion,
): { values: T; filled: Set<PaperField> } {
  const next = { ...values }
  const filled = new Set<PaperField>()
  if (suggestion.name !== null && !changed.has('name')) {
    next.name = suggestion.name
    filled.add('name')
  }
  if (suggestion.date !== null && !changed.has('date')) {
    next.date = formatDate(suggestion.date)
    filled.add('date')
  }
  if (
    suggestion.category !== null &&
    values.category === '' &&
    !changed.has('category')
  ) {
    next.category = suggestion.category
    filled.add('category')
  }
  return { values: next, filled }
}

/**
 * The values when a reading is dropped because its file was replaced or
 * removed: the fields it filled in and the user hasn't changed (`fromReading`)
 * go back to what they are without a reading. The name returns to empty, and
 * the form then suggests the new file's name as for any file; the date to
 * today and the category to none.
 */
export function takeBackReading<T extends PaperValues>(
  values: T,
  fromReading: ReadonlySet<PaperField>,
  today: string,
): T {
  return {
    ...values,
    name: fromReading.has('name') ? '' : values.name,
    date: fromReading.has('date') ? formatDate(today) : values.date,
    category: fromReading.has('category') ? '' : values.category,
  }
}

/**
 * The values when the kind changes away from a housing company paper: the
 * name and the date stay, the category a reading filled in goes (the
 * category's own choice of the user stays in the form, unseen).
 */
export function leaveHousingCompany<T extends PaperValues>(
  values: T,
  fromReading: ReadonlySet<PaperField>,
): { values: T; fromReading: Set<PaperField> } {
  const kept = new Set(fromReading)
  kept.delete('category')
  return {
    values: {
      ...values,
      category: fromReading.has('category') ? '' : values.category,
    },
    fromReading: kept,
  }
}

/** The fields whose value is still the reading's after the user changed `field`. */
export function afterUserChange(
  fromReading: ReadonlySet<PaperField>,
  field: PaperField,
): Set<PaperField> {
  const next = new Set(fromReading)
  next.delete(field)
  return next
}
