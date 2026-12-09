import { describe, expect, test } from 'vitest'
import {
  D1_FREE_QUERIES_PER_INVOCATION,
  LONGEST_REMINDER_DAYS,
  PUSH_MESSAGES_PER_RUN,
  RECORD_EVERY_EMAILS,
  REMINDER_EMAILS_PER_RUN,
  REMINDER_LOAD_QUERIES,
  RESEND_FREE_EMAILS_PER_DAY,
  SENT_REMINDER_DAYS,
  WORKERS_FREE_SUBREQUESTS,
} from './limits'

describe('the limits of the reminders', () => {
  test('the record outlives every window plus the repeat', () => {
    expect(LONGEST_REMINDER_DAYS).toBe(37)
    expect(SENT_REMINDER_DAYS).toBeGreaterThan(LONGEST_REMINDER_DAYS)
  })

  test('a push run stays below the Free plan’s outgoing requests', () => {
    expect(PUSH_MESSAGES_PER_RUN).toBeLessThan(WORKERS_FREE_SUBREQUESTS)
  })

  test('a push run stays below the Free plan’s D1 queries per invocation', () => {
    const deleteOldRecords = 1
    const subscriptions = 1
    const recordBatches = Math.ceil(PUSH_MESSAGES_PER_RUN / RECORD_EVERY_EMAILS)
    const deleteGone = 1
    expect(
      deleteOldRecords +
        REMINDER_LOAD_QUERIES +
        subscriptions +
        recordBatches +
        deleteGone,
    ).toBeLessThan(D1_FREE_QUERIES_PER_INVOCATION)
  })

  test('a run stays below the Free plan’s outgoing requests and Resend’s day', () => {
    expect(REMINDER_EMAILS_PER_RUN).toBeLessThan(WORKERS_FREE_SUBREQUESTS)
    expect(REMINDER_EMAILS_PER_RUN).toBeLessThan(RESEND_FREE_EMAILS_PER_DAY)
  })

  test('a run stays below the Free plan’s D1 queries per invocation', () => {
    const cleanup = 1
    const deleteOldRecords = 1
    const recordBatches = Math.ceil(
      REMINDER_EMAILS_PER_RUN / RECORD_EVERY_EMAILS,
    )
    expect(recordBatches).toBe(4)
    expect(
      cleanup + deleteOldRecords + REMINDER_LOAD_QUERIES + recordBatches,
    ).toBeLessThan(D1_FREE_QUERIES_PER_INVOCATION)
  })
})
