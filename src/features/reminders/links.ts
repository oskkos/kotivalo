// The page each reminder is handled on, shared by the email's links and the
// notification's click (openspec: reminders), so the two can't drift.
import type { Reminder } from './due'

/** The path in the app where `reminder` is handled. */
export function reminderPath(
  reminder: Pick<Reminder, 'propertyId' | 'details'>,
): string {
  const { details, propertyId } = reminder
  switch (details.kind) {
    case 'rent_late':
      return `/properties/${propertyId}/rent/${details.tenancyId}/${details.month}`
    case 'tenancy_ending':
      return `/properties/${propertyId}/tenancy`
    case 'deposit_return':
      return `/properties/${propertyId}/tenancy/${details.tenancyId}/deposit`
    case 'tax_season':
      return `/year-summary/${propertyId}?year=${String(details.year)}`
  }
}
