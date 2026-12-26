import { describe, expect, test } from 'vitest'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { AI_QUESTIONS_PER_DAY } from '#/lib/tax-help'
import type { LimitRule } from '#/server/platform/limits.server'
import {
  AI_QUESTIONS_ALL_PER_DAY,
  countQuestion,
  sharedQuestions,
  userAllowance,
  userQuestions,
} from './allowance'

/** `consumeLimit` over counters in memory: allowed up to each rule's max. */
function counters() {
  const counts = new Map<string, number>()
  return {
    counts,
    consumeLimit: (key: string, rule: LimitRule, amount = 1) => {
      const count = (counts.get(key) ?? 0) + amount
      counts.set(key, count)
      return Promise.resolve(
        count <= rule.max
          ? { allowed: true as const, count, retryAfterSeconds: 0 }
          : { allowed: false as const, count, retryAfterSeconds: 3600 },
      )
    },
  }
}

describe('The daily limit of tax questions', () => {
  const logged = createCaptureLogger()
  const deps = (consumeLimit: ReturnType<typeof counters>['consumeLimit']) => ({
    userId: 'u1',
    consumeLimit,
    log: logged.log,
    now: () => new Date('2027-01-04T15:00:00Z'),
  })

  test('the keys are apart from the pages', () => {
    expect(userQuestions('u1').key).not.toBe(userAllowance('u1').key)
    expect(sharedQuestions.key).toBe('ai:questions:all')
    expect(AI_QUESTIONS_PER_DAY).toBe(10)
    expect(AI_QUESTIONS_ALL_PER_DAY).toBe(300)
  })

  test('ten questions are counted and the eleventh is refused with the time', async () => {
    const { consumeLimit, counts } = counters()
    for (let n = 0; n < 10; n++) {
      expect(await countQuestion(deps(consumeLimit))).toEqual({ ok: true })
    }
    expect(await countQuestion(deps(consumeLimit))).toEqual({
      ok: false,
      reason: 'tax_help_limit_reached',
      availableAt: '2027-01-04T16:00:00.000Z',
    })
    // The refused one still counts, and the shared counter wasn't touched by it.
    expect(counts.get('ai:questions:user:u1')).toBe(11)
    expect(counts.get('ai:questions:all')).toBe(10)
    expect(logged.lines.at(-1)).toMatchObject({
      event: 'ai.allowance_reached',
      level: 'warn',
      userId: 'u1',
    })
  })

  test('the limit of all users refuses as unavailable and logs an error', async () => {
    const { consumeLimit, counts } = counters()
    counts.set('ai:questions:all', 300)
    expect(await countQuestion(deps(consumeLimit))).toEqual({
      ok: false,
      reason: 'tax_help_unavailable',
    })
    expect(logged.lines.at(-1)).toMatchObject({
      event: 'ai.allowance_exhausted',
      level: 'error',
    })
  })
})
