// The reminders' numbers in one place (openspec: reminders; design.md,
// decisions 1 and 4).

/**
 * Emails one run sends at most. It leaves 10 of the Workers Free plan's 50
 * outgoing requests for the rest of the invocation, and 60 of Resend's 100
 * emails a day for sign-in codes.
 */
export const REMINDER_EMAILS_PER_RUN = 40

/** The Workers Free plan's outgoing requests per invocation. */
export const WORKERS_FREE_SUBREQUESTS = 50

/**
 * D1's queries per Worker invocation on the Free plan; a batch counts as
 * one. The cron run shares it with the cleanup.
 */
export const D1_FREE_QUERIES_PER_INVOCATION = 50

/**
 * The accepted emails whose records are written in one batch: at most
 * `REMINDER_EMAILS_PER_RUN / RECORD_EVERY_EMAILS` record batches a run. If
 * the run dies midway, at most this many people get a reminder twice.
 */
export const RECORD_EVERY_EMAILS = 10

/**
 * The queries a run's load makes for up to 90 flats (`MAX_IDS_PER_QUERY`)
 * in April, when it reads the ownership too: the old records' delete is not
 * in it. Checked against a real run in reminders.server.test.ts.
 */
export const REMINDER_LOAD_QUERIES = 16

/** Resend's free plan: emails a day, shared with every other email. */
export const RESEND_FREE_EMAILS_PER_DAY = 100

/** Wait between two sends, under Resend's 2 requests a second. */
export const REMINDER_SEND_INTERVAL_MS = 600

/** Wait before the one retry of a rate-limited send. */
export const REMINDER_RETRY_WAIT_MS = 2000

/** How long a record of a sent reminder is kept, in days. */
export const SENT_REMINDER_DAYS = 60

/** A rent late reminder is first sent no later than this many days after the due date. */
export const RENT_LATE_WINDOW_DAYS = 30

/** A tenancy ending reminder starts this many days before the last rent day. */
export const TENANCY_ENDING_DAYS = 14

/** The deposit return window is the law's 14 days (`returnDeadline`). */
export const DEPOSIT_RETURN_WINDOW_DAYS = 14

/** A rent late or deposit return reminder still open is repeated this many days after the first. */
export const REPEAT_AFTER_DAYS = 7

/** The tax season: from 1 April to 30 April, the previous year's figures. */
export const TAX_SEASON = {
  from: { month: 4, day: 1 },
  to: { month: 4, day: 30 },
} as const

/**
 * The longest a reminder can stay open before its first send plus the
 * repeat: the record must outlive it.
 */
export const LONGEST_REMINDER_DAYS =
  Math.max(
    RENT_LATE_WINDOW_DAYS,
    DEPOSIT_RETURN_WINDOW_DAYS + 1,
    TENANCY_ENDING_DAYS,
    TAX_SEASON.to.day - TAX_SEASON.from.day,
  ) + REPEAT_AFTER_DAYS

/** Devices with push reminders a user keeps; a sixth replaces the oldest. */
export const MAX_PUSH_DEVICES = 5

/**
 * Push messages (devices) one run sends at most. Encrypting 40 took about
 * 7 ms of the Free plan's 10 ms of CPU in workerd (design.md, decision 13),
 * so 20; read the real CPU time after a deploy before raising it.
 */
export const PUSH_MESSAGES_PER_RUN = 20

/**
 * How long a push service holds an undelivered notification: 20 hours, so it
 * is gone before the next day's run sends a new one.
 */
export const PUSH_TTL_SECONDS = 20 * 60 * 60
