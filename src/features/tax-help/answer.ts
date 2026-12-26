// Checking the answering model's answer (openspec: tax-help, "How an answer is
// made from the guidance"; design.md decision 4). Pure: the model names its
// quotes by the sentences' numbers, and the server takes each quote's text,
// heading and link from the guidance, so no quote is the model's own.
import { z } from 'zod'
import type { SentSection } from './instructions'

/** An answer longer than this is treated as not found. */
export const MAX_ANSWER_LENGTH = 1200

/** The most quotes an answer shows. */
export const MAX_QUOTES = 4

/** The answer as the model's schema gives it. */
export const modelAnswer = z.object({
  answerable: z.boolean(),
  quotes: z.array(z.string()),
  answer: z.string(),
})

/** A sentence of the guidance, with where it is from. */
export interface Quote {
  /** The sentence's number, `K14.3`. */
  id: string
  /** The section's heading and the document it is in. */
  heading: string
  document: string
  /** The section's address on vero.fi. */
  url: string
  text: string
}

export type Checked =
  | { outcome: 'answered'; answer: string; quotes: Quote[] }
  | { outcome: 'not_found' }

/** A sentence number somewhere in the model's text: it may add `[` or text of its own. */
const NUMBER = /K\d+\.\d+/

/**
 * `sent` is what the model was given, with each section's address. An answer
 * left without a valid quote, an empty one and one that is too long are not
 * found; so is one the model says it can't give.
 */
export function checkAnswer(
  answer: z.infer<typeof modelAnswer>,
  sent: readonly (SentSection & { url: string })[],
): Checked {
  const text = answer.answer.trim()
  if (!answer.answerable || text === '' || text.length > MAX_ANSWER_LENGTH) {
    return { outcome: 'not_found' }
  }
  const quotes: Quote[] = []
  for (const raw of answer.quotes) {
    const id = NUMBER.exec(raw)?.[0]
    if (id === undefined || quotes.some((quote) => quote.id === id)) {
      continue
    }
    const [sectionId = '', number = ''] = id.split('.')
    const section = sent.find((entry) => entry.id === sectionId)
    const sentence = section?.sentences[Number(number) - 1]
    if (section === undefined || sentence === undefined) {
      continue
    }
    quotes.push({
      id,
      heading: section.heading,
      document: section.document,
      url: section.url,
      text: sentence,
    })
    if (quotes.length === MAX_QUOTES) {
      break
    }
  }
  return quotes.length === 0
    ? { outcome: 'not_found' }
    : { outcome: 'answered', answer: text, quotes }
}
