// Scoring one question of the evaluation (openspec: tax-help, design.md
// decision 7): was the topic right, was a needed section picked, and does the
// answer quote it. Pure, so a test can check it without the provider.
import { CATALOGUE } from '../../src/features/tax-help/guidance/catalogue.ts'
import type { EvalQuestion } from './questions.ts'

/** What happened to a question, as the evaluation saw it. */
export interface Observed {
  /** The outcome of `askTaxQuestion`, or `failed` for a refusal. */
  outcome: 'answered' | 'not_found' | 'outside' | 'not_tax' | 'failed'
  /** The section ids the first call picked. */
  picked: string[]
  /** The sentence numbers of the answer's quotes, such as `K14.3`. */
  quotes: string[]
}

export interface Score {
  topic: boolean
  picked: boolean
  quoted: boolean
  pass: boolean
}

/** The sections the second call gets whatever the first one picks. */
const ALWAYS_SENT = CATALOGUE.filter(({ always }) => always).map(({ id }) => id)

const sectionOf = (quote: string) => quote.split('.')[0] ?? quote

/** Every group has one of its sections among `have`. */
const coversEach = (groups: string[][], have: string[]) =>
  groups.every((group) => group.some((id) => have.includes(id)))

export function score(question: EvalQuestion, seen: Observed): Score {
  if (question.topic !== 'rental') {
    const topic =
      seen.outcome === question.topic ||
      (question.mayAnswer === true && seen.outcome === 'answered')
    return { topic, picked: true, quoted: true, pass: topic }
  }
  const topic = seen.outcome === 'answered'
  const picked = coversEach(question.needed, [...seen.picked, ...ALWAYS_SENT])
  const quoted = coversEach(question.needed, seen.quotes.map(sectionOf))
  return { topic, picked, quoted, pass: topic && picked && quoted }
}

/** The answer's cost in US dollars, with a margin of 10 % for the exchange rate. */
export function cost(
  calls: { model: 'small' | 'large'; tokensIn: number; tokensOut: number }[],
): number {
  const price = { small: [0.15, 0.6], large: [0.7, 2.1] } as const
  const usd = calls.reduce(
    (sum, call) =>
      sum +
      (call.tokensIn * price[call.model][0] +
        call.tokensOut * price[call.model][1]) /
        1e6,
    0,
  )
  return usd * 1.1
}
