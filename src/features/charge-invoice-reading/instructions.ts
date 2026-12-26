// What the model is asked to read from a housing company paper (an invoice,
// a notice, an invitation, minutes or financial statements), and the shape of
// its answer (openspec: charge-invoice-reading, design decision 3). The prompt and the schema are the ones tested on 2026-12-25
// (61 of 63 documents right, reported on #133); a field the suggestion doesn't
// use (`premises`) stays, because the tested accuracy came with it. The
// financing charge treatment (openspec: add-treatment-reading) is read in the
// same call, with the prompt and schema tested in `~/kuittitesti/yhdistetty.ts`.
// The summary and the dates (openspec: add-paper-summary) are read in it too:
// tested 2026-12-26 in `~/kuittitesti/yksikutsu.ts` and `yksikutsu2.ts`.
// The prompt is in English whatever the user's language: names are taken as
// printed. Pure.
import { z } from 'zod'
import type { JsonSchema } from '#/server/ai/ai'
import { DOCUMENT_CATEGORIES } from '#/server/db/schema'
import {
  LINE_TYPES,
  POINT_STATUSES,
  PRICE_BASES,
  READING_KINDS,
} from './stored-reading'

const PREMISES = [
  'residential',
  'commercial',
  'storage',
  'garage',
  'any',
] as const

/** What the model says of the financing charges' treatment, as tested. */
const TREATMENT_WORDS = ['income', 'fund', 'not_stated'] as const

/**
 * Text in the answer so that one point with another word fails its own check
 * (`toStoredReading`) and not the whole list; the schema lists the words.
 */
const pointStatus = z.string()

const answerPoint = z.object({
  text: z.string(),
  status: pointStatus,
  page: z.number().int(),
})

const answerDate = z.object({
  date: z.string().nullable(),
  time: z.string().nullable(),
  what: z.string(),
  page: z.number().int(),
})

/** The answer, as the model gives it: euros, not yet checked by `toStoredReading`. */
export const chargeInvoiceAnswer = z.object({
  kind: z.enum(READING_KINDS),
  // Unknown rather than an unreadable answer: the paper is then uncategorised.
  category: z.enum(DOCUMENT_CATEGORIES).nullable().catch(null),
  company: z.string().nullable(),
  unit: z.string().nullable(),
  periods: z.array(
    z.object({
      start: z.string().nullable(),
      end: z.string().nullable(),
      monthly_total: z.number().nullable(),
      lines: z.array(
        z.object({
          type: z.enum(LINE_TYPES),
          name: z.string(),
          premises: z.enum(PREMISES),
          unit_price: z.number().nullable(),
          // Unknown rather than an unreadable answer: only a new water charge uses it.
          basis: z.enum(PRICE_BASES).nullable().catch(null),
          quantity: z.number().nullable(),
          monthly_amount: z.number().nullable(),
        }),
      ),
    }),
  ),
  financing_treatment: z.object({
    treatment: z.enum(TREATMENT_WORDS),
    decided: z.boolean().nullable(),
    from: z.string().nullable(),
    quote: z.string().nullable(),
  }),
  // What the paper says to a landlord (openspec: add-paper-summary). A list of
  // the wrong shape is none and doesn't spoil the rest of the answer.
  summary: z.array(answerPoint).nullable().catch(null),
  dates: z.array(answerDate).nullable().catch(null),
  // What fills in the document form (openspec: read-paper-on-file-choice). A
  // value that isn't text is none, and doesn't spoil the rest of the answer.
  name: z.string().nullable().catch(null),
  date: z.string().nullable().catch(null),
  about_date: z.string().nullable().catch(null),
})
export type ChargeInvoiceAnswer = z.infer<typeof chargeInvoiceAnswer>

/** The answer's JSON Schema, strict: every property required, none extra. */
export function chargeInvoiceSchema(): JsonSchema {
  const schema: JsonSchema = z.toJSONSchema(chargeInvoiceAnswer, {
    target: 'draft-7',
    // What `catch` falls back to is ours, not part of what the model is asked.
    override: ({ zodSchema, jsonSchema }) => {
      delete jsonSchema.default
      if (zodSchema === pointStatus) {
        jsonSchema.enum = [...POINT_STATUSES]
      }
    },
  })
  delete schema.$schema
  return schema
}

/** The prompt. */
export const CHARGE_INVOICE_INSTRUCTIONS = `Read this document from a Finnish housing company (asunto-osakeyhtiö) or its property manager. It is usually in Finnish, sometimes in Swedish or English.

Return a JSON object with exactly these fields:
- "kind":
  - "charge_invoice": an invoice of the monthly charges (vastikkeet) of one flat or space, for one month or many. If the file also holds a notice, it is still a charge_invoice.
  - "charge_notice": tells the charges that have been decided or confirmed, usually after a general meeting, with no invoice.
  - "charge_proposal": an invitation to a general meeting, a budget or another document where the charges are only proposed and not yet decided.
  - "other": anything that states no charges.
- "category": what the document as a whole is, by its own title and purpose. A file with attachments is what its first document is:
  - "charges": an invoice of the monthly charges, or a letter whose only purpose is to tell the new charges
  - "notice": a notice or bulletin (tiedote) to shareholders or residents, also one that tells what a general meeting decided
  - "meeting_invitation": an invitation to a general meeting (yhtiökokouskutsu), with or without its attachments
  - "minutes": the minutes of a general meeting (yhtiökokouksen pöytäkirja)
  - "financial_statement": the financial statements or the annual report (tilinpäätös, toimintakertomus)
  - null: none of these, or not clear
- "company": the housing company's name as printed, not the property manager's.
- "unit": the flat or space an invoice is for, as printed, such as "A 6". Not the payer's home address. Null for a document sent to all shareholders.
- "periods": one item for each period the document gives charges for, in its order. An empty list for "other". When old and new prices are side by side, give only the new ones.
  - "start", "end": the first and the last day the charges are for, as YYYY-MM-DD. A period of months starts on the first day of its first month and ends on the last day of its last month. An invoice for one month without a stated period is for the month it falls due. Null if the document doesn't say.
  - "monthly_total": what is paid in one month in that period, in euros, as printed, or null.
  - "lines": every charge or fee of that period, in its order, each once:
    - "type": "maintenance" (hoitovastike, yhtiövastike, asuinhuoneistovastike), "extra_maintenance" (ylimääräinen hoitovastike), "financing" (pääomavastike, rahoitusvastike), "water", "telecom" (tietoliikenne, laajakaista, kaapeli-tv), "sauna", "parking" (autopaikka, autohalli, autokatos), "project" (hankeosuus) or "other"
    - "name": as printed, with its number
    - "premises": whose charge it is when the document has separate prices for flats, business premises, storage rooms or garages, otherwise "any"
    - "unit_price": the price of one unit as printed
    - "basis": what the price is for: "area" (m2, jm2), "shares" (osake), "person" (hlö), "flat" (huoneisto, asunto), "piece" (kpl, autopaikka), "cubic_metre" (m3), or null
    - "quantity": as printed, or null
    - "monthly_amount": the flat's charge for one month in euros as printed, or null when the document gives only the unit price
- "financing_treatment": how the company books the monthly financing charges (pääomavastike, rahoitusvastike) the shareholders pay:
  - "treatment": "income" (tuloutetaan), "fund" (rahastoidaan) or "not_stated". Don't confuse it with the one-off loan share payments (lainaosuussuoritukset), which are often booked in another way in the same sentence.
  - "decided": true if the general meeting has decided it, false if it is only proposed, as always in an invitation to a meeting ("hallitus esittää", "päätetään"), null only when "treatment" is "not_stated".
  - "from": the first day of the financial year the decision is for, as YYYY-MM-DD, only when the document prints that year's dates; otherwise null.
  - "quote": the sentence it is from, word for word, or null.
- "name": a short name for the document in a list, at most 60 characters, in the document's own language: what it is, and the time or the matter it is about.
  - An invoice of charges: the months it covers, such as "Vastikelasku 7/2026–6/2027" or "Vastikelasku 1/2026".
  - An invitation, the minutes or a notice of a general meeting: the day of the meeting, such as "Yhtiökokouskutsu 7.4.2023", "Yhtiökokouksen pöytäkirja 7.4.2023" or "Yhtiökokoustiedote 7.4.2023".
  - Financial statements: the financial year, such as "Tilinpäätös 2022".
  - Another notice: its subject, such as "Vesikatkotiedote 3.2.2026" or "Pihatalkoot 9.5.2026".
  - Never a person's name, an invoice or reference number, a flat's number or the housing company's name.
- "date": the document's own date as printed, as YYYY-MM-DD: the date of the invoice (laskun päiväys), the letter, the notice or the invitation, or the date the financial statements were signed. Null if none is printed. Never a due date (eräpäivä), the first day of a charge, the day of a meeting or another event, or how long the document must be kept.
- "about_date": as YYYY-MM-DD, only for these two, otherwise null:
  - minutes, or a notice of a general meeting that has been held: the day of that meeting
  - financial statements: the last day of the financial year they are for
- "summary": what a landlord who owns a flat in the building and rents it out needs to know and doesn't see in the fields above, in the document's own language: at most 8 points, the most important first, each one short plain sentence. Fewer is better: leave out a point rather than fill the list.
  - Choose only: renovations and repairs that are planned, decided or done, and what they cost; permission to collect extra charges; what the landlord or the tenant must do, and by when; visits to the flats; changes to keys, access or the manager; a coming general meeting.
  - Always leave out: the monthly charges, their prices and that they change or stay the same; how the financing charges or loan share payments are booked; the result of the year, dividends, confirming the financial statements and discharge from liability; contact details and reference numbers; general advice and seasonal reminders (recycling, waste, Christmas trees, candles, fireworks, fire alarms). A notice with only such advice has an empty list.
  - Never write a person's name, also not as the one to contact: write "isännöitsijä" or "the property manager" in the document's language, or leave it out.
  - An empty list for a charge_invoice with no notice in it.
  - "text": the sentence. Say only what the document says, with its own verb: what was decided is not yet done ("päätettiin uusia", not "uusittiin"), and what is proposed or on a meeting's agenda is not decided ("ehdotetaan", not "päätetään"). Never conclude that a renovation is coming from the name of a charge or a loan.
  - "status": "decided" (the meeting or the board has decided it), "proposed" (only proposed, planned or on the agenda of a coming meeting) or "info"
  - "page": the page it is on, from 1
- "dates": the days still ahead when the document was written on which something happens or must be done, otherwise an empty list. Only days printed in the document, never worked out from a week number. Not the document's own date, a due date of the charges or the first day of a charge.
  - "date" as YYYY-MM-DD, "time" as HH:MM or null, "what" in the document's own language, "page" from 1

Never calculate or guess a missing value: use null. Return only the JSON object.`
