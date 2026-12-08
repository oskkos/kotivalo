// The daily reminder email (openspec: reminders, "The daily reminder
// email"): one email a user, their reminders grouped by flat, in the
// language stored on the account. Pure: the run sends what this builds.
import { formatDate, formatMoney, formatMonth } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { EmailMessage } from '#/server/email/email'
import {
  renderEmail,
  type EmailSection,
  type EmailSectionItem,
} from '#/server/email/layout'
import type { Reminder } from './due'

/** What the digest needs of the recipient. */
export interface DigestRecipient {
  email: string
  locale: Locale
}

/** A path in the app as an absolute link. */
function link(appUrl: string, path: string): string {
  return new URL(path, appUrl).href
}

/** `2027-01` as "tammikuu 2027", for the middle of a sentence. */
function monthText(month: string, locale: Locale): string {
  const [year, number] = month.split('-').map(Number) as [number, number]
  return formatMonth(year, number, locale).toLocaleLowerCase(locale)
}

function item(
  reminder: Reminder,
  locale: Locale,
  appUrl: string,
): EmailSectionItem {
  const { details, propertyId } = reminder
  const options = { locale }
  let text: string
  let label: string
  let path: string
  switch (details.kind) {
    case 'rent_late':
      text = m.reminder_email_rent_late(
        {
          name: details.tenantName,
          amount: formatMoney(details.missing, locale),
          month: monthText(details.month, locale),
          date: formatDate(details.dueDate, locale),
        },
        options,
      )
      label = m.reminder_email_rent_late_link({}, options)
      path = `/properties/${propertyId}/rent/${details.tenancyId}/${details.month}`
      break
    case 'tenancy_ending':
      text = m.reminder_email_tenancy_ending(
        {
          name: details.tenantName,
          date: formatDate(details.lastRentDay, locale),
        },
        options,
      )
      label = m.reminder_email_tenancy_ending_link({}, options)
      path = `/properties/${propertyId}/tenancy`
      break
    case 'deposit_return':
      text = m.reminder_email_deposit_return(
        {
          name: details.tenantName,
          amount: formatMoney(details.deposit, locale),
          deadline: formatDate(details.deadline, locale),
        },
        options,
      )
      label = m.reminder_email_deposit_return_link({}, options)
      path = `/properties/${propertyId}/tenancy/${details.tenancyId}/deposit`
      break
    case 'tax_season':
      text = m.reminder_email_tax_season(
        { year: String(details.year) },
        options,
      )
      label = m.reminder_email_tax_season_link({}, options)
      path = `/year-summary/${propertyId}?year=${String(details.year)}`
      break
  }
  return {
    text: reminder.repeat ? m.reminder_email_repeat({ text }, options) : text,
    link: { label, url: link(appUrl, path) },
  }
}

/**
 * The email with the user's reminders, which must not be empty: the flats in
 * the order their first reminder arose, each reminder with a link to the page
 * where it is handled, and a button to the account page, where reminders
 * are turned off.
 */
export function reminderEmail(
  recipient: DigestRecipient,
  reminders: readonly Reminder[],
  appUrl: string,
): EmailMessage {
  const { locale } = recipient
  const sections: EmailSection[] = []
  const byFlat = new Map<string, EmailSection>()
  for (const reminder of reminders) {
    let section = byFlat.get(reminder.propertyId)
    if (!section) {
      section = { heading: reminder.address, items: [] }
      byFlat.set(reminder.propertyId, section)
      sections.push(section)
    }
    section.items.push(item(reminder, locale, appUrl))
  }
  return renderEmail({
    to: recipient.email,
    locale,
    appUrl,
    subject: m.reminder_email_subject({ count: reminders.length }, { locale }),
    heading: m.reminder_email_heading({}, { locale }),
    paragraphs: [m.reminder_email_intro({}, { locale })],
    sections,
    action: {
      label: m.reminder_email_account_link({}, { locale }),
      url: link(appUrl, '/account'),
    },
  })
}
