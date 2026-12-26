// What a tax question gets, as the server function answers and the page reads
// it (openspec: tax-help). Plain types: nothing here is server-only.
import type { Quote } from './answer'

/** What a question got: an answer, or why there is none. */
export type Outcome = 'answered' | 'not_found' | 'outside' | 'not_tax'

export type AskResult =
  | { ok: true; outcome: 'answered'; answer: string; quotes: Quote[] }
  | { ok: true; outcome: Exclude<Outcome, 'answered'> }
  | {
      ok: false
      reason:
        | 'tax_question_too_short'
        | 'tax_question_too_long'
        | 'tax_help_not_available'
        | 'tax_help_unavailable'
    }
  | {
      ok: false
      reason: 'tax_help_limit_reached'
      /** When the user's own limit ends, as an ISO instant. */
      availableAt: string
    }
