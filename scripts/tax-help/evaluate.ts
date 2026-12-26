// `pnpm tax-help:evaluate`: runs the questions of questions.ts through the
// tax help's own server code with the real provider, and prints for each the
// topic, the sections picked, the sentences quoted and the answer, for a
// person to read (openspec: tax-help, design.md decision 7). Not in CI, and it
// costs money, so it says what it will cost and runs only with
// EVAL_CONFIRM=yes. Settings, all optional environment variables:
//   MISTRAL_API_KEY  the key (required)
//   EVAL_CONFIRM     `yes` to run after reading the cost
//   EVAL_RUNS        how many times to run each question (default 1)
//   EVAL_PARALLEL    how many questions to ask at once (default 8)
//   EVAL_ONLY        ids of questions, separated by commas
// Run it when a prompt, a model, the catalogue or the guidance changes.
import { setTimeout as wait } from 'node:timers/promises'
import { describe, expect, test } from 'vitest'
import { askTaxQuestion } from '#/features/tax-help/ask-tax-question.server'
import { AiError, type Ai, type Asked } from '#/server/ai/ai'
import { createMistralAi } from '#/server/platform/ai.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { inParallel } from './in-parallel.ts'
import { QUESTIONS } from './questions.ts'
import { cost, score, type Observed } from './score.ts'

/** A rough upper bound of one question's cost in US dollars, for the warning. */
const USD_PER_QUESTION = 0.02

const runs = Number(process.env.EVAL_RUNS ?? '1')
const parallel = Number(process.env.EVAL_PARALLEL ?? '8')
const only = process.env.EVAL_ONLY?.split(',')
const questions = QUESTIONS.filter(({ id }) => only?.includes(id) ?? true)
const estimate = questions.length * runs * USD_PER_QUESTION

/** Waits out a rate limit, which the parallel calls cause and a user's don't. */
async function patiently(ask: () => Promise<Asked>): Promise<Asked> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await ask()
    } catch (error) {
      const limited =
        error instanceof AiError && error.failure === 'rate_limited'
      if (!limited || attempt === 6) {
        throw error
      }
      await wait(2000 * attempt)
    }
  }
}

describe('The tax help evaluation', () => {
  test.runIf(Boolean(process.env.MISTRAL_API_KEY))(
    `${String(questions.length)} questions, ${String(runs)} run(s)`,
    async () => {
      console.log(
        `\n${String(questions.length * runs)} questions will cost up to about $${estimate.toFixed(2)}.`,
      )
      if (process.env.EVAL_CONFIRM !== 'yes') {
        console.log('Not run. Set EVAL_CONFIRM=yes to run it.')
        return
      }
      const calls: Parameters<typeof cost>[0] = []
      let passed = 0
      const failed: string[] = []
      const asks = Array.from({ length: runs }, (_, index) =>
        questions.map((item) => ({ item, run: index + 1 })),
      ).flat()
      await inParallel(asks, parallel, async ({ item, run }) => {
        const picked: string[] = []
        const real = createMistralAi({
          apiKey: process.env.MISTRAL_API_KEY ?? '',
          log: createCaptureLogger().log,
        })
        const ai: Ai = {
          ...real,
          ask: async (request) => {
            const asked: Asked = await patiently(() => real.ask(request))
            calls.push({
              model: request.model,
              tokensIn: asked.tokensIn,
              tokensOut: asked.tokensOut,
            })
            if (request.feature === 'tax_help_sections') {
              const answer = asked.answer as { kohdat?: string[] }
              picked.push(...(answer.kohdat ?? []))
            }
            return asked
          },
        }
        const started = Date.now()
        const result = await askTaxQuestion(
          {
            userId: 'evaluation',
            plans: { hasPlus: () => Promise.resolve(true) },
            ai,
            consumeLimit: () =>
              Promise.resolve({
                allowed: true,
                count: 1,
                retryAfterSeconds: 0,
              }),
            log: createCaptureLogger().log,
            now: () => new Date(),
          },
          item.question,
        )
        const seen: Observed = result.ok
          ? {
              outcome: result.outcome,
              picked,
              quotes:
                result.outcome === 'answered'
                  ? result.quotes.map(({ id }) => id)
                  : [],
            }
          : { outcome: 'failed', picked, quotes: [] }
        const scored = score(item, seen)
        if (scored.pass) {
          passed += 1
        } else {
          failed.push(`${item.id} (run ${String(run)})`)
        }
        console.log(
          `\n[${item.id}] run ${String(run)}, ${String(Date.now() - started)} ms: ${scored.pass ? 'PASS' : 'FAIL'}` +
            ` (topic ${String(scored.topic)}, picked ${String(scored.picked)}, quoted ${String(scored.quoted)})` +
            `\n  expected (${item.topic}): ${item.core}` +
            `\n  outcome: ${seen.outcome}, picked: ${picked.join(' ')}, quotes: ${seen.quotes.join(' ')}`,
        )
        if (result.ok && result.outcome === 'answered') {
          console.log(`  A: ${result.answer}`)
          for (const quote of result.quotes) {
            console.log(`  L ${quote.id}: ${quote.text.slice(0, 160)}`)
          }
        } else if (!result.ok) {
          console.log(`  refused: ${result.reason}`)
        }
      })
      console.log(
        `\nFailed: ${failed.length === 0 ? 'none' : failed.sort().join(', ')}`,
      )
      console.log(
        `\n${String(passed)} of ${String(questions.length * runs)} passed, cost $${cost(calls).toFixed(3)}`,
      )
      expect(passed).toBeGreaterThan(0)
    },
  )
})
