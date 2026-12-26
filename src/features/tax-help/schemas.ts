// The question's input, shared by the form and the server function (openspec:
// tax-help, "Asking a tax question"). Errors are reason codes, never text.
import { z } from 'zod'
import type { FieldReason } from '#/lib/reasons'

/** The shortest and the longest question, in characters once trimmed. */
export const MIN_QUESTION_LENGTH = 10
export const MAX_QUESTION_LENGTH = 500

export const taxQuestion = z
  .string()
  .trim()
  .min(MIN_QUESTION_LENGTH, {
    error: 'tax_question_too_short' satisfies FieldReason,
  })
  .max(MAX_QUESTION_LENGTH, {
    error: 'tax_question_too_long' satisfies FieldReason,
  })

export const taxQuestionInput = z.object({ question: taxQuestion })
