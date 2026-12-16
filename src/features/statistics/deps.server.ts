// The statistics page's dependencies: the session check and the request
// context. The logic is in statistics.server.ts.
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import type { StatisticsDeps } from './statistics.server'

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
export async function statisticsDeps(): Promise<StatisticsDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  const { db } = context
  return {
    userId: session.user.id,
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    tenancies: tenancyRepository(db),
    payments: rentPaymentRepository(db),
    depositReturns: depositReturnRepository(db),
    transactions: transactionRepository(db),
    amounts: recurringAmountRepository(db),
    usageCharges: usageChargeRepository(db),
    plans: planRepository(db),
    now: () => new Date(),
  }
}
