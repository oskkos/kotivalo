// Which reminders each user gets today (openspec: reminders). Pure: one
// function over loaded data, as the year summary is, so it runs in Vitest
// with no database. Each kind finds a flat's situations on the day; one
// shared step applies the recipients' rule, the windows and the records of
// what was already sent (design.md, decisions 1 and 2).
import { addDays, type IsoDate } from '#/lib/dates'
import type { Tenant } from '#/lib/tenant-names'
import { returnDeadline, pendingReturns } from '#/features/deposits/deposit'
import type { Period } from '#/features/ownership/periods'
import { monthOf } from '#/features/recurring-amounts/periods'
import {
  rentMonths,
  type PaymentOfMonth,
  type TenancyWithAmounts,
} from '#/features/rent-payments/status'
import type { PropertyRole, ReminderKind } from '#/server/db/schema'
import {
  REPEAT_AFTER_DAYS,
  RENT_LATE_WINDOW_DAYS,
  SENT_REMINDER_DAYS,
  TAX_SEASON,
  TENANCY_ENDING_DAYS,
} from './limits'

/** A user's access to a flat that Plus covers, with the user's language. */
export interface Recipient {
  userId: string
  propertyId: string
  role: PropertyRole
  /**
   * A member with recording rights: gets the flat's reminders as an owner
   * does (openspec: reminders, "Who gets a flat's reminders").
   */
  recording: boolean
  /** The user has archived the flat. */
  archived: boolean
  /** The account's language. */
  locale: string
  /** The address the email goes to; not used by the decision. */
  email: string
}

/** A reminder already sent. */
export interface SentReminder {
  userId: string
  kind: ReminderKind
  subject: string
  firstSentOn: IsoDate
  repeatedOn: IsoDate | null
}

/** A tenancy with its periods, as the reminders read it. */
export type DueTenancy = TenancyWithAmounts & {
  tenants: Tenant[]
  deposit?: number | null
}

/** What a reminder is about, for the email. */
export type ReminderDetails =
  | {
      kind: 'rent_late'
      tenancyId: string
      tenants: Tenant[]
      /** `YYYY-MM`. */
      month: string
      /** Cents still missing. */
      missing: number
      dueDate: IsoDate
    }
  | {
      kind: 'tenancy_ending'
      tenancyId: string
      tenants: Tenant[]
      lastRentDay: IsoDate
    }
  | {
      kind: 'deposit_return'
      tenancyId: string
      tenants: Tenant[]
      /** Cents. */
      deposit: number
      deadline: IsoDate
    }
  | { kind: 'tax_season'; year: number }

export interface Reminder {
  kind: ReminderKind
  /** What it is about, as recorded: `<tenancyId>:<YYYY-MM>` and so on. */
  subject: string
  propertyId: string
  address: string
  /** The day its situation arose, for the order of the run. */
  arose: IsoDate
  /** Sent a second time. */
  repeat: boolean
  details: ReminderDetails
}

export interface UserReminders {
  userId: string
  locale: string
  /** Oldest situation first. */
  reminders: Reminder[]
}

/** A flat's data for the reminders. */
export interface DueFlat {
  address: string
  data: {
    tenancies: readonly DueTenancy[]
    payments: readonly PaymentOfMonth[]
  }
  /** Ids of the tenancies whose deposit return is recorded. */
  returned: ReadonlySet<string>
  /** Ownership periods; needed only in the tax season. */
  ownership: readonly Period[]
}

export interface DueInput {
  today: IsoDate
  /** Access rows of covered flats, live accounts with the switch on. */
  recipients: readonly Recipient[]
  flats: Readonly<Record<string, DueFlat | undefined>>
  sent: readonly SentReminder[]
}

/** A flat's situation on the day, before windows and records. */
interface Situation {
  kind: ReminderKind
  subject: string
  arose: IsoDate
  /** The last day it may be sent for the first time. */
  firstUntil: IsoDate
  mayRepeat: boolean
  details: ReminderDetails
  /** Only these users, when not every owner. */
  holders?: ReadonlySet<string>
}

/** A month's rent not fully paid the day after its due date. */
export function rentLate(flat: DueFlat, today: IsoDate): Situation[] {
  const rows = rentMonths({
    tenancies: flat.data.tenancies,
    payments: flat.data.payments,
    // The record's length reaches every month a repeat can still be due for.
    from: monthOf(addDays(today, -SENT_REMINDER_DAYS)),
    to: monthOf(today),
    today,
  })
  return rows
    .filter(
      (row) =>
        today > row.dueDate &&
        (row.status.kind === 'late' || row.status.kind === 'partly_paid') &&
        row.missing !== undefined,
    )
    .map((row) => ({
      kind: 'rent_late',
      subject: `${row.tenancy.id}:${row.month}`,
      arose: addDays(row.dueDate, 1),
      firstUntil: addDays(row.dueDate, RENT_LATE_WINDOW_DAYS),
      mayRepeat: true,
      details: {
        kind: 'rent_late',
        tenancyId: row.tenancy.id,
        tenants: row.tenancy.tenants,
        month: row.month,
        missing: row.missing ?? 0,
        dueDate: row.dueDate,
      },
    }))
}

/** A tenancy whose last rent day is 14 days away or nearer. */
export function tenancyEnding(flat: DueFlat): Situation[] {
  return flat.data.tenancies.flatMap((tenancy) =>
    tenancy.validTo === null
      ? []
      : [
          {
            kind: 'tenancy_ending' as const,
            subject: `${tenancy.id}:${tenancy.validTo}`,
            arose: addDays(tenancy.validTo, -TENANCY_ENDING_DAYS),
            firstUntil: tenancy.validTo,
            mayRepeat: false,
            details: {
              kind: 'tenancy_ending' as const,
              tenancyId: tenancy.id,
              tenants: tenancy.tenants,
              lastRentDay: tenancy.validTo,
            },
          },
        ],
  )
}

/** An ended tenancy with a deposit and no return recorded. */
export function depositReturn(flat: DueFlat, today: IsoDate): Situation[] {
  return pendingReturns(flat.data.tenancies, flat.returned, today).flatMap(
    (tenancy) => {
      const lastRentDay = tenancy.validTo
      if (lastRentDay === null || lastRentDay >= today) {
        return []
      }
      return [
        {
          kind: 'deposit_return' as const,
          subject: tenancy.id,
          arose: addDays(lastRentDay, 1),
          firstUntil: returnDeadline(lastRentDay),
          mayRepeat: true,
          details: {
            kind: 'deposit_return' as const,
            tenancyId: tenancy.id,
            tenants: tenancy.tenants,
            deposit: tenancy.deposit ?? 0,
            deadline: returnDeadline(lastRentDay),
          },
        },
      ]
    },
  )
}

const two = (n: number) => String(n).padStart(2, '0')

/** A share above 0 on some day of the year. */
function holdersIn(periods: readonly Period[], year: number): Set<string> {
  const first = `${String(year)}-01-01`
  const last = `${String(year)}-12-31`
  const holders = new Set<string>()
  for (const period of periods) {
    if (period.validFrom <= last && (period.validTo ?? last) >= first) {
      for (const share of period.shares) {
        if (share.share > 0) {
          holders.add(share.userId)
        }
      }
    }
  }
  return holders
}

/** The previous year's form 7H figures, from 1 April to 30 April. */
export function taxSeason(
  flat: DueFlat,
  propertyId: string,
  today: IsoDate,
): Situation[] {
  const thisYear = Number(today.slice(0, 4))
  const year = thisYear - 1
  return [
    {
      kind: 'tax_season',
      subject: `${propertyId}:${String(year)}`,
      arose: `${String(thisYear)}-${two(TAX_SEASON.from.month)}-${two(TAX_SEASON.from.day)}`,
      firstUntil: `${String(thisYear)}-${two(TAX_SEASON.to.month)}-${two(TAX_SEASON.to.day)}`,
      mayRepeat: false,
      details: { kind: 'tax_season', year },
      holders: holdersIn(flat.ownership, year),
    },
  ]
}

/** The reminders each user gets on `today`. */
export function remindersDue(input: DueInput): UserReminders[] {
  const { today } = input
  const sent = new Map(
    input.sent.map((s) => [`${s.userId}|${s.kind}|${s.subject}`, s]),
  )
  const situations = new Map<string, Situation[]>()
  const situationsOf = (propertyId: string, flat: DueFlat): Situation[] => {
    let found = situations.get(propertyId)
    if (!found) {
      found = [
        ...rentLate(flat, today),
        ...tenancyEnding(flat),
        ...depositReturn(flat, today),
        ...taxSeason(flat, propertyId, today),
      ]
      situations.set(propertyId, found)
    }
    return found
  }

  const byUser = new Map<string, UserReminders>()
  for (const recipient of input.recipients) {
    const flat = input.flats[recipient.propertyId]
    if (!flat || recipient.archived) {
      continue
    }
    for (const situation of situationsOf(recipient.propertyId, flat)) {
      const wanted = situation.holders
        ? situation.holders.has(recipient.userId)
        : recipient.role === 'owner' || recipient.recording
      if (!wanted || today < situation.arose) {
        continue
      }
      const record = sent.get(
        `${recipient.userId}|${situation.kind}|${situation.subject}`,
      )
      let repeat = false
      if (record) {
        repeat =
          situation.mayRepeat &&
          record.repeatedOn === null &&
          today >= addDays(record.firstSentOn, REPEAT_AFTER_DAYS)
        if (!repeat) {
          continue
        }
      } else if (today > situation.firstUntil) {
        continue
      }
      const entry = byUser.get(recipient.userId) ?? {
        userId: recipient.userId,
        locale: recipient.locale,
        reminders: [],
      }
      entry.reminders.push({
        kind: situation.kind,
        subject: situation.subject,
        propertyId: recipient.propertyId,
        address: flat.address,
        arose: situation.arose,
        repeat,
        details: situation.details,
      })
      byUser.set(recipient.userId, entry)
    }
  }
  for (const entry of byUser.values()) {
    entry.reminders.sort(
      (a, b) =>
        a.arose.localeCompare(b.arose) || a.subject.localeCompare(b.subject),
    )
  }
  return [...byUser.values()]
}
