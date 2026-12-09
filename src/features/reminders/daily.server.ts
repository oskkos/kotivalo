// The daily reminder job's wiring: builds the repositories the run reads and
// writes through, from the pieces the scheduled handler or the test hook
// gives it (openspec: reminders). The decisions are in reminders.server.ts.
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import type { IsoDate } from '#/lib/dates'
import type { SendEmail } from '#/server/email/email'
import type { SendPush } from '#/server/push/message'
import type { Logger } from '#/server/log/log'
import type { Db } from '#/server/platform/db.server'
import { pushSubscriptionRepository } from './push-subscription.repository.server'
import { reminderRepository } from './reminder.repository.server'
import {
  runReminders,
  type RunOptions,
  type RunResult,
} from './reminders.server'

/** What the job runs with. */
export interface DailyReminders {
  db: Db
  sendEmail: SendEmail
  /** The push sender, built on use; needed for `options.channel: 'push'`. */
  createSendPush?: () => SendPush
  log: Logger
  /** The date in Finland. */
  today: IsoDate
  options: RunOptions
}

/** Sends the day's reminders. Never throws; see `runReminders`. */
export async function runDailyReminders(
  job: DailyReminders,
): Promise<RunResult> {
  const { db } = job
  let sendPush: SendPush | undefined
  if (job.options.channel === 'push') {
    try {
      sendPush = job.createSendPush?.()
    } catch (error) {
      // A missing or wrong key: the run can't start, email goes on.
      job.log.error('reminders.push_run_failed', {}, error)
      return { sent: 0, leftOver: 0, failed: 0, devices: 0 }
    }
  }
  return runReminders(
    {
      db,
      reminders: reminderRepository(db),
      properties: propertyRepository(db),
      ownership: ownershipRepository(db),
      depositReturns: depositReturnRepository(db),
      tenancies: tenancyRepository(db),
      payments: rentPaymentRepository(db),
      amounts: recurringAmountRepository(db),
      usageCharges: usageChargeRepository(db),
      sendEmail: job.sendEmail,
      sendPush,
      pushSubscriptions: pushSubscriptionRepository(db),
      log: job.log,
    },
    job.today,
    job.options,
  )
}
