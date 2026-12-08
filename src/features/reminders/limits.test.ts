import { describe, expect, test } from 'vitest'
import {
  LONGEST_REMINDER_DAYS,
  REMINDER_EMAILS_PER_RUN,
  RESEND_FREE_EMAILS_PER_DAY,
  SENT_REMINDER_DAYS,
  WORKERS_FREE_SUBREQUESTS,
} from './limits'

describe('the limits of the reminders', () => {
  test('the record outlives every window plus the repeat', () => {
    expect(LONGEST_REMINDER_DAYS).toBe(37)
    expect(SENT_REMINDER_DAYS).toBeGreaterThan(LONGEST_REMINDER_DAYS)
  })

  test('a run stays below the Free plan’s outgoing requests and Resend’s day', () => {
    expect(REMINDER_EMAILS_PER_RUN).toBeLessThan(WORKERS_FREE_SUBREQUESTS)
    expect(REMINDER_EMAILS_PER_RUN).toBeLessThan(RESEND_FREE_EMAILS_PER_DAY)
  })
})
