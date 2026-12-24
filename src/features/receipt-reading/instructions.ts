// What the model is asked to read from a receipt, and the shape of its
// answer (openspec: receipt-reading, design decision 5). The prompt is the one
// tested on 2026-12-24 (reported on #131), with the description in the
// request's language. Pure.
import { z } from 'zod'
import type { Locale } from '#/paraglide/runtime.js'
import type { JsonSchema } from '#/server/ai/ai'
import type { TransactionCategory } from '#/server/db/schema'

/** What a document is, by what the form does with it. */
export const DOCUMENT_KINDS = [
  'receipt',
  'invoice',
  'housing_charge',
  'other',
] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/**
 * The expense categories, the ones a receipt can be filed under; a test checks
 * that they are `categoriesOf('expense')`.
 */
export const EXPENSE_CATEGORIES = [
  'annual_repair',
  'improvement',
  'water_charge',
  'insurance',
  'other_expense',
] as const satisfies readonly TransactionCategory[]
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

/** What each expense category means, as the model is told. */
const CATEGORY_MEANINGS = {
  annual_repair:
    "repairs and upkeep that keep the flat in its condition (paint, spare parts, a plumber's repair, replacing a broken appliance)",
  improvement: "a renovation that raises the flat's standard above what it was",
  water_charge: 'water charges',
  insurance: 'insurance for the flat',
  other_expense: 'other costs of letting the flat',
} as const satisfies Record<ExpenseCategory, string>

/** The answer, as the model gives it; every value is checked again by `toSuggestion`. */
export const receiptAnswer = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  total: z.number().nullable(),
  date: z.string().nullable(),
  vendor: z.string().nullable(),
  category: z.enum(EXPENSE_CATEGORIES).nullable(),
  description: z.string().nullable(),
})
export type ReceiptAnswer = z.infer<typeof receiptAnswer>

/** The answer's JSON Schema, strict: every property required, none extra. */
export function receiptSchema(): JsonSchema {
  const schema: JsonSchema = z.toJSONSchema(receiptAnswer, {
    target: 'draft-7',
  })
  delete schema.$schema
  return schema
}

const LANGUAGES: Record<Locale, string> = {
  fi: 'Finnish',
  sv: 'Swedish',
  en: 'English',
}

/** The prompt, asking for the description in the user's language. */
export function receiptInstructions(locale: Locale): string {
  const categories = EXPENSE_CATEGORIES.map(
    (category) => `  - "${category}": ${CATEGORY_MEANINGS[category]}`,
  ).join('\n')
  return `Read this receipt or invoice for a Finnish landlord's bookkeeping. It is usually in Finnish, sometimes in Swedish or English.

Return a JSON object with exactly these fields:
- "kind": what the document is, one of
  - "receipt": shows that a purchase has been paid (a till receipt, a card slip, a bank's page of a completed payment, an invoice marked as paid)
  - "invoice": asks for a payment and doesn't show that it has been paid
  - "housing_charge": a housing company's (asunto-osakeyhtiö, bostadsaktiebolag) invoice or notice of its monthly charges, such as hoitovastike, rahoitusvastike, pääomavastike, yhtiövastike or bolagsvederlag, also when it has water or other fees on it
  - "other": anything else, such as an offer, an order confirmation or a contract
- "total": the final amount paid or to be paid in euros, VAT included, as a number (12.5). After discounts. Not a subtotal, the VAT, the cash handed over or the change. Negative for a refund.
- "date": for a receipt the day it was paid (on an invoice marked as paid, the payment date, not the invoice date); for anything else the document's own date (not the due date). As YYYY-MM-DD. Finnish dates are day.month.year.
- "vendor": the name of the shop or company that sold the goods or service, as printed.
- "category": one of
${categories}
- "description": what was bought or done, in ${LANGUAGES[locale]}, in 2 to 6 words and at most 60 characters, such as a landlord would write in their own notes. Name the main item or work; with many items, what they have in common. Only what the document says: don't guess what it was for. No vendor, amount, date, address, person's name or product code.

Use null for every field you can't read or aren't sure about. A wrong value is worse than null. If the purchase is clearly not a cost of letting a flat (groceries, a restaurant, fuel), "category" is null.
Return only the JSON object.`
}
