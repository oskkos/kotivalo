// The server function of the data export (openspec: data-export). The rows
// are read here; the browser fetches the files and builds the ZIP.
import { changeRepository } from '#/features/change-history/change.repository.server'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { createServerFn } from '@tanstack/react-start'
import { userRepository } from '#/features/authentication/user.repository.server'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { buildingInfoRepository } from '#/features/building-info/building-info.repository.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { rentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { loadExportData } from './export.server'

/**
 * The signed-in user's data. Pages are protected by the signed-in layout,
 * endpoints are not: without a session this throws.
 */
export const getExportData = createServerFn({ method: 'GET' }).handler(
  async () => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    const { db } = context
    return loadExportData({
      userId: session.user.id,
      users: userRepository(db),
      pushSubscriptions: pushSubscriptionRepository(db),
      changes: changeRepository(db),
      plans: planRepository(db),
      subscriptions: billingRepository(db),
      properties: propertyRepository(db),
      ownership: ownershipRepository(db),
      tenancies: tenancyRepository(db),
      increaseTerms: rentIncreaseTermsRepository(db),
      payments: rentPaymentRepository(db),
      depositReturns: depositReturnRepository(db),
      transactions: transactionRepository(db),
      amounts: recurringAmountRepository(db),
      usageCharges: usageChargeRepository(db),
      documents: documentRepository(db),
      buildingInfo: buildingInfoRepository(db),
      now: () => new Date(),
    })
  },
)
