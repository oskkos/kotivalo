// The daily reminder run (openspec: reminders; design.md, decisions 3 and 4):
// loads what the reminders are decided from with a fixed number of queries
// per 90 flats, asks `remindersDue` who gets what, sends one email a user
// within the provider's limits and records the accepted emails in a batch
// after every `RECORD_EVERY_EMAILS` of them and at the end, within D1's
// queries per invocation. The dependencies are passed in so Workers tests can
// drive it; the scheduled handler builds them.
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Period } from '#/features/ownership/periods'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import { loadPropertyData } from '#/features/properties/property-data.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { addDays, type IsoDate } from '#/lib/dates'
import { baseLocale, isLocale } from '#/paraglide/runtime.js'
import { EmailError, type SendEmail } from '#/server/email/email'
import type { Logger } from '#/server/log/log'
import { atomicallyAll, type Db } from '#/server/platform/db.server'
import { reminderEmail } from './digest'
import {
  remindersDue,
  type DueFlat,
  type Reminder,
  type UserReminders,
} from './due'
import {
  RECORD_EVERY_EMAILS,
  REMINDER_EMAILS_PER_RUN,
  REMINDER_RETRY_WAIT_MS,
  REMINDER_SEND_INTERVAL_MS,
  SENT_REMINDER_DAYS,
} from './limits'
import type { ReminderRepository } from './reminder.repository.server'

export interface RemindersDeps {
  db: Db
  reminders: ReminderRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  depositReturns: DepositReturnRepository
  tenancies: TenancyRepository
  payments: RentPaymentRepository
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
  sendEmail: SendEmail
  log: Logger
}

export interface RunOptions {
  /** The app's origin, for the logo and the links. */
  appUrl: string
  /** Only this account (the test hook), so tests don't use up each other's cap. */
  onlyUserId?: string
  /** Waits between sends; replaced in tests. */
  sleep?: (ms: number) => Promise<void>
  /** Emails at most; `REMINDER_EMAILS_PER_RUN` unless a test lowers it. */
  maxEmails?: number
}

/** What a run did, for the test hook and the log. */
export interface RunResult {
  /** Emails the provider accepted. */
  sent: number
  /** Users with reminders who were left for the next run by the cap. */
  leftOver: number
  /** Users whose email failed. */
  failed: number
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

/** The first day in April up to the last: the tax season reads ownership. */
const inApril = (today: IsoDate) => today.slice(5, 7) === '04'

/** What the decision is made of, read with a fixed number of queries per 90 flats. */
async function load(deps: RemindersDeps, today: IsoDate, onlyUserId?: string) {
  const recipients = await deps.reminders.recipients('email', onlyUserId)
  const propertyIds = [...new Set(recipients.map((r) => r.propertyId))]
  if (propertyIds.length === 0) {
    return { recipients, flats: {}, sent: [] }
  }
  const [addresses, data, returns, ownership, sent] = await Promise.all([
    deps.properties.addressesFor(propertyIds),
    loadPropertyData(deps, propertyIds),
    deps.depositReturns.forProperties(propertyIds),
    inApril(today)
      ? deps.ownership.rowsFor(propertyIds)
      : Promise.resolve<Partial<Record<string, Period[]>>>({}),
    deps.reminders.sentFor(
      'email',
      [...new Set(recipients.map((r) => r.userId))],
      onlyUserId,
    ),
  ])
  const flats: Record<string, DueFlat> = Object.fromEntries(
    propertyIds.map((id) => [
      id,
      {
        address: addresses[id] ?? '',
        data: { tenancies: data[id].tenancies, payments: data[id].payments },
        returned: new Set(
          returns.filter((r) => r.propertyId === id).map((r) => r.tenancyId),
        ),
        ownership: ownership[id] ?? [],
      },
    ]),
  )
  return { recipients, flats, sent }
}

/** Users with the oldest situation first, then by id. */
function inOrder(users: UserReminders[]): UserReminders[] {
  const first = (user: UserReminders) => user.reminders[0]?.arose ?? ''
  return [...users].sort(
    (a, b) =>
      first(a).localeCompare(first(b)) || a.userId.localeCompare(b.userId),
  )
}

function recordOf(reminders: readonly Reminder[], today: IsoDate) {
  return {
    firsts: reminders
      .filter((r) => !r.repeat)
      .map((r) => ({
        propertyId: r.propertyId,
        kind: r.kind,
        subject: r.subject,
        on: today,
      })),
    repeats: reminders
      .filter((r) => r.repeat)
      .map((r) => ({ kind: r.kind, subject: r.subject, on: today })),
  }
}

/**
 * Sends today's reminders: the old records are deleted, then each user with
 * something new gets one email, the users whose earliest situation arose
 * first going first, at most `maxEmails`. Never throws: a failure of the
 * run is logged as `reminders.run_failed`, so the cleanup that shares the
 * scheduled handler is not stopped by it.
 */
export async function runReminders(
  deps: RemindersDeps,
  today: IsoDate,
  options: RunOptions,
): Promise<RunResult> {
  const { log } = deps
  const sleep = options.sleep ?? wait
  const max = options.maxEmails ?? REMINDER_EMAILS_PER_RUN
  const result: RunResult = { sent: 0, leftOver: 0, failed: 0 }
  try {
    await deps.reminders.deleteOlderThan(
      'email',
      addDays(today, -SENT_REMINDER_DAYS),
      options.onlyUserId,
    )
    const { recipients, flats, sent } = await load(
      deps,
      today,
      options.onlyUserId,
    )
    const emails = new Map(recipients.map((r) => [r.userId, r.email]))
    const due = inOrder(remindersDue({ today, recipients, flats, sent }))
    result.leftOver = Math.max(0, due.length - max)

    // The accepted users not yet recorded: written together, so the run's
    // record writes stay within D1's queries per invocation.
    const accepted: UserReminders[] = []
    let first = true
    for (const user of due.slice(0, max)) {
      if (!first) {
        await sleep(REMINDER_SEND_INTERVAL_MS)
      }
      first = false
      const outcome = await send(deps, sleep, user.userId, () =>
        reminderEmail(
          {
            email: emails.get(user.userId) ?? '',
            locale: isLocale(user.locale) ? user.locale : baseLocale,
          },
          user.reminders,
          options.appUrl,
        ),
      )
      if (outcome === 'quota') {
        log.warn('reminders.quota_reached', { userId: user.userId })
        result.failed += 1
        // The quota is used up for everyone: the rest wait for tomorrow.
        result.leftOver += due.length - due.indexOf(user) - 1
        break
      }
      if (outcome === 'failed') {
        result.failed += 1
        continue
      }
      result.sent += 1
      log.info('reminders.sent', {
        userId: user.userId,
        count: user.reminders.length,
      })
      accepted.push(user)
      if (accepted.length >= RECORD_EVERY_EMAILS) {
        await record(deps, accepted.splice(0), today)
      }
    }
    await record(deps, accepted.splice(0), today)
    log.info('reminders.run_completed', { ...result })
  } catch (error) {
    log.error('reminders.run_failed', {}, error)
  }
  return result
}

/**
 * One email, built and sent: a rate limit is waited out once, a quota stops
 * the run, and an email that can't be built fails for this user only.
 */
async function send(
  deps: RemindersDeps,
  sleep: (ms: number) => Promise<void>,
  userId: string,
  build: () => Parameters<SendEmail>[0],
): Promise<'sent' | 'failed' | 'quota'> {
  let message: Parameters<SendEmail>[0]
  try {
    message = build()
  } catch (error) {
    // A bug, not the provider: an error raises an issue.
    deps.log.error('reminders.build_failed', { userId }, error)
    return 'failed'
  }
  let retried = false
  for (;;) {
    try {
      await deps.sendEmail(message)
      return 'sent'
    } catch (error) {
      const failure =
        error instanceof EmailError ? error.failure : 'unavailable'
      if (failure === 'quota') {
        return 'quota'
      }
      if (failure === 'rate_limited' && !retried) {
        retried = true
        await sleep(REMINDER_RETRY_WAIT_MS)
        continue
      }
      deps.log.warn('reminders.send_failed', { userId, failure })
      return 'failed'
    }
  }
}

/**
 * Records the accepted emails of `users` in one batch. A failure is logged
 * for each of them: the next run may repeat their reminders.
 */
async function record(
  deps: RemindersDeps,
  users: readonly UserReminders[],
  today: IsoDate,
): Promise<void> {
  try {
    await atomicallyAll(
      deps.db,
      users.flatMap((user) => {
        const { firsts, repeats } = recordOf(user.reminders, today)
        return deps.reminders.recordStatements(
          'email',
          user.userId,
          firsts,
          repeats,
        )
      }),
    )
  } catch (error) {
    for (const user of users) {
      deps.log.error('reminders.record_failed', { userId: user.userId }, error)
    }
  }
}
