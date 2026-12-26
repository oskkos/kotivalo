// Answering a tax question: the logic behind `askTaxQuestion` in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// tax-help; design.md decisions 2, 4 and 6). Nothing the user writes is stored
// or logged.
import { z } from 'zod'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import { AiError, type Ai } from '#/server/ai/ai'
import { countQuestion } from '#/server/ai/allowance'
import type { Logger } from '#/server/log/log'
import type { LimitResult, LimitRule } from '#/server/platform/limits.server'
import { checkAnswer, modelAnswer, type Quote } from './answer'
import { CATALOGUE } from './guidance/catalogue'
import { sectionsToSend } from './guidance/guidance.server'
import {
  ANSWER_MAX_TOKENS,
  ANSWER_TIMEOUT_MS,
  answerInput,
  answerInstructions,
  answerSchema,
  MAX_PICKED_SECTIONS,
  PICK_MAX_TOKENS,
  PICK_TIMEOUT_MS,
  pickInstructions,
  pickSchema,
  TOPICS,
} from './instructions'
import { taxQuestion } from './schemas'

export interface AskDeps {
  /** The signed-in user. */
  userId: string
  plans: Pick<PlanRepository, 'hasPlus'>
  /** `undefined` when AI is off. */
  ai: Ai | undefined
  consumeLimit: (
    key: string,
    rule: LimitRule,
    amount?: number,
  ) => Promise<LimitResult>
  log: Logger
  now: () => Date
}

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

const pick = z.object({
  aihe: z.enum(['vuokratulo', 'rajattu', 'muu']),
  kohdat: z.array(z.string()),
})

const unavailable = { ok: false, reason: 'tax_help_unavailable' } as const

export async function askTaxQuestion(
  deps: AskDeps,
  rawQuestion: string,
): Promise<AskResult> {
  const parsed = taxQuestion.safeParse(rawQuestion)
  if (!parsed.success) {
    const reason = parsed.error.issues[0]?.message
    return {
      ok: false,
      reason:
        reason === 'tax_question_too_long'
          ? 'tax_question_too_long'
          : 'tax_question_too_short',
    }
  }
  const question = parsed.data
  // The user's own Plus: a question isn't about a flat, so a co-owner's doesn't count.
  if (!(await deps.plans.hasPlus(deps.userId))) {
    return { ok: false, reason: 'tax_help_not_available' }
  }
  if (!deps.ai) {
    return unavailable
  }
  const counted = await countQuestion(deps)
  if (!counted.ok) {
    return counted
  }

  try {
    const picked = await deps.ai.ask({
      feature: 'tax_help_sections',
      model: 'small',
      instructions: pickInstructions(),
      input: question,
      schema: pickSchema(),
      maxTokens: PICK_MAX_TOKENS,
      timeoutMs: PICK_TIMEOUT_MS,
    })
    const topic = pick.safeParse(picked.answer)
    if (!topic.success) {
      deps.log.warn('tax_help.answer_invalid', { step: 'sections' })
      return unavailable
    }
    const outcome = TOPICS[topic.data.aihe]
    if (outcome !== 'rental') {
      return done(deps, outcome)
    }
    const ids = [...new Set(topic.data.kohdat)]
      .filter((id) => CATALOGUE.some((entry) => entry.id === id))
      .slice(0, MAX_PICKED_SECTIONS)
    if (ids.length === 0) {
      return done(deps, 'not_found')
    }

    const sent = sectionsToSend(ids)
    const answered = await deps.ai.ask({
      feature: 'tax_help_answer',
      model: 'large',
      instructions: answerInstructions,
      input: answerInput(
        sent.map(({ id, documentName, heading, sentences }) => ({
          id,
          document: documentName,
          heading,
          sentences,
        })),
        question,
      ),
      schema: answerSchema,
      maxTokens: ANSWER_MAX_TOKENS,
      timeoutMs: ANSWER_TIMEOUT_MS,
    })
    const answer = modelAnswer.safeParse(answered.answer)
    if (!answer.success) {
      deps.log.warn('tax_help.answer_invalid', { step: 'answer' })
      return unavailable
    }
    const checked = checkAnswer(
      answer.data,
      sent.map(({ id, documentName, heading, sentences, url }) => ({
        id,
        document: documentName,
        heading,
        sentences,
        url,
      })),
    )
    if (checked.outcome === 'not_found') {
      return done(deps, 'not_found')
    }
    deps.log.info('tax_help.question_answered', {
      userId: deps.userId,
      outcome: 'answered',
    })
    return {
      ok: true,
      outcome: 'answered',
      answer: checked.answer,
      quotes: checked.quotes,
    }
  } catch (error) {
    if (error instanceof AiError) {
      // The provider has logged it with its class.
      return unavailable
    }
    throw error
  }
}

function done(
  deps: Pick<AskDeps, 'log' | 'userId'>,
  outcome: Exclude<Outcome, 'answered'>,
): AskResult {
  deps.log.info('tax_help.question_answered', {
    userId: deps.userId,
    outcome,
  })
  return { ok: true, outcome }
}
