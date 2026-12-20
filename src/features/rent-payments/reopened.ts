// The paid months a fee change would reopen (openspec: tenancies, "Adding a
// tenant fee", "Changing a tenant fee"): months with a payment that are paid
// in full with the periods before the change and not after it. Pure: the
// months' expected rent comes from `expectedRent()`, so proration, one-off
// rents and occupants count as everywhere else.
import type { Month } from '#/features/recurring-amounts/periods'
import type { TenancyPeriods } from '#/features/tenancies/month'
import { expectedRent, type RentTenancy } from './status'

/** Cents paid for each month of a tenancy that has a payment. */
export type PaidByMonth = Partial<Record<Month, number>>

/** The number of months marked as paid that `after` makes partly paid. */
export function paidMonthsReopened(data: {
  tenancy: RentTenancy
  before: TenancyPeriods
  after: TenancyPeriods
  paid: PaidByMonth
}): number {
  let reopened = 0
  for (const [month, paid = 0] of Object.entries(data.paid)) {
    const before = expectedRent(data.before, data.tenancy, month)
    const after = expectedRent(data.after, data.tenancy, month)
    if (
      before !== null &&
      after !== null &&
      paid >= before.total &&
      paid < after.total
    ) {
      reopened += 1
    }
  }
  return reopened
}
