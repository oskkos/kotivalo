// Runs the daily reminders for one account on a chosen day (the test hook in
// platform/test-inbox.server.ts), so a test doesn't wait for the Cron
// Trigger. Open only while capturing, like the test inbox.
import { expect, type APIRequestContext } from '@playwright/test'
import { inbox } from './sign-in'

export interface ReminderRun {
  /** Emails the provider accepted, or users a push reached. */
  sent: number
  /** Users with reminders left for the next run by the cap. */
  leftOver: number
  /** Users whose email or push failed. */
  failed: number
  /** Push only: devices the push services accepted. */
  devices?: number
}

/**
 * Runs the reminders of `email`'s account for `today` (`YYYY-MM-DD`), by
 * email unless `channel` is `push`.
 */
export async function runReminders(
  request: APIRequestContext,
  email: string,
  today: string,
  channel: 'email' | 'push' = 'email',
): Promise<ReminderRun> {
  const query = new URLSearchParams({ email, today, channel })
  const response = await request.post(`/api/test/reminders?${query}`)
  expect(response.ok()).toBe(true)
  return (await response.json()) as ReminderRun
}

/** The reminder emails `email` has received, oldest first. */
export async function reminderEmails(
  request: APIRequestContext,
  email: string,
) {
  return (await inbox(request, email)).filter((message) =>
    /^Kotivalo: \d+ reminders?$/.test(message.subject),
  )
}

/** The links of an email's text, as paths with their search. */
export function linkPaths(text: string): string[] {
  return [...text.matchAll(/https?:\/\/[^\s]+/g)].map((match) => {
    const url = new URL(match[0])
    return `${url.pathname}${url.search}`
  })
}
