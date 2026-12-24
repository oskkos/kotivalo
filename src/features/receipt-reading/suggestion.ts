// What a reading may fill in (openspec: receipt-reading, "What a receipt
// reading fills in"; design decision 5). The model's answer is only a
// suggestion: every value goes through the checks the form makes, and one that
// fails is left empty, never replaced. Pure.
import type { IsoDate } from '#/lib/dates'
import {
  MAX_NOTE_LENGTH,
  MAX_TRANSACTION_AMOUNT,
} from '#/features/transactions/schemas'
import { validateTransactionDate } from '#/features/transactions/rules'
import {
  type DocumentKind,
  type ExpenseCategory,
  type ReceiptAnswer,
} from './instructions'

/** A description longer than this is left out of the note. */
export const MAX_DESCRIPTION_LENGTH = 80

/** Between the description and the vendor in the note. */
const NOTE_SEPARATOR = ' · '

export interface Suggestion {
  kind: DocumentKind
  /** In cents. */
  amount: number | null
  date: IsoDate | null
  category: ExpenseCategory | null
  note: string | null
}

const NOTHING = { amount: null, date: null, category: null, note: null }

/** Euros as cents, only when they are a whole number of cents. */
function toCents(euros: number | null): number | null {
  if (euros === null || !Number.isFinite(euros)) {
    return null
  }
  const cents = Math.round(euros * 100)
  if (Math.abs(cents / 100 - euros) > 1e-9) {
    return null
  }
  return cents >= 1 && cents <= MAX_TRANSACTION_AMOUNT ? cents : null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** A real calendar date in the bounds, or null. */
function checkedDate(
  text: string | null,
  limits: { today: IsoDate; ownedFrom: IsoDate },
): IsoDate | null {
  if (text === null || !ISO_DATE.test(text)) {
    return null
  }
  const parsed = new Date(`${text}T00:00:00Z`)
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== text
  ) {
    return null
  }
  return validateTransactionDate(text, {
    today: limits.today,
    ownershipStart: limits.ownedFrom,
  }) === undefined
    ? text
    : null
}

/** The note: the description and the vendor, either alone, or nothing. */
function noteOf(
  description: string | null,
  vendor: string | null,
): string | null {
  const part = (text: string | null, longest: number) => {
    const trimmed = text?.trim().replaceAll(/\s+/g, ' ')
    return trimmed && trimmed.length <= longest ? trimmed : null
  }
  const parts = [
    part(description, MAX_DESCRIPTION_LENGTH),
    part(vendor, MAX_NOTE_LENGTH),
  ].filter((text) => text !== null)
  const note = parts.join(NOTE_SEPARATOR)
  return note !== '' && note.length <= MAX_NOTE_LENGTH ? note : null
}

/**
 * The suggestion for the form from a reading's answer. `today` is today in
 * Finland, `ownedFrom` the start of the flat's first ownership period.
 *
 * A receipt gives everything; an invoice the same without the date, because it
 * doesn't show the day it was paid; a housing charge invoice and anything else
 * give nothing.
 */
export function toSuggestion(
  answer: ReceiptAnswer,
  limits: { today: IsoDate; ownedFrom: IsoDate },
): Suggestion {
  if (answer.kind === 'housing_charge' || answer.kind === 'other') {
    return { kind: answer.kind, ...NOTHING }
  }
  return {
    kind: answer.kind,
    amount: toCents(answer.total),
    date: answer.kind === 'receipt' ? checkedDate(answer.date, limits) : null,
    category: answer.category,
    note: noteOf(answer.description, answer.vendor),
  }
}
