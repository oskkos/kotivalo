// What a housing company paper's reading suggests for the add document form
// (openspec: read-paper-on-file-choice, design decision 5): a name, a date and
// a category, each checked, a value that fails left out. The name and the date
// are not stored with the reading: they become the document's own fields when
// it is saved. Pure.
import { MAX_DOCUMENT_NAME_LENGTH } from '#/features/documents/schemas'
import { addYears } from '#/lib/dates'
import type { IsoDate } from '#/lib/dates'
import type { DocumentCategory } from '#/server/db/schema'
import type { ChargeInvoiceAnswer } from './instructions'

export interface PaperSuggestion {
  name: string | null
  date: IsoDate | null
  category: DocumentCategory | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** A real date no more than a year after `today`, or none. */
function checkedDate(value: string | null, today: IsoDate): IsoDate | null {
  if (value === null || !ISO_DATE.test(value)) {
    return null
  }
  const parsed = new Date(`${value}T00:00:00Z`)
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    return null
  }
  return value <= addYears(today, 1) ? value : null
}

/**
 * The name, date and category to fill in. The paper's own date comes before
 * the day of the meeting or the end of the financial year it is about; each
 * must pass its check, so a date the paper prints only as how long to keep it
 * leaves the other to be used.
 */
export function toPaperSuggestion(
  answer: Pick<
    ChargeInvoiceAnswer,
    'name' | 'date' | 'about_date' | 'category'
  >,
  today: IsoDate,
): PaperSuggestion {
  const name = answer.name?.trim() ?? ''
  return {
    name:
      name.length > 0 && name.length <= MAX_DOCUMENT_NAME_LENGTH ? name : null,
    date:
      checkedDate(answer.date, today) ?? checkedDate(answer.about_date, today),
    category: answer.category,
  }
}
