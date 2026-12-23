// Server functions for buying and managing Kotivalo Plus (openspec:
// plus-subscription).
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { userRepository } from '#/features/authentication/user.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { billingRepository } from './billing.repository.server'
import { startPurchaseInput } from './schemas'
import {
  getSubscription,
  openManagement,
  refreshSubscription,
  startPurchase,
  type SubscriptionDeps,
} from './subscription.server'

/** The signed-in user's dependencies; without a session this throws. */
async function subscriptionDeps(): Promise<SubscriptionDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    email: session.user.email,
    locale: session.user.locale,
    billing: context.billing,
    subscriptions: billingRepository(context.db),
    plans: planRepository(context.db),
    users: userRepository(context.db),
    sendEmail: context.sendEmail,
    log: context.log,
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule),
    appUrl: new URL(getRequest().url).origin,
    now: () => new Date(),
  }
}

/** Whether Plus is sold here, and the user's own subscription. */
export const getOwnSubscription = createServerFn({ method: 'GET' }).handler(
  async () => getSubscription(await subscriptionDeps()),
)

/** Starts a purchase: the address of the payment page, or why not. */
export const startPlusPurchase = createServerFn({ method: 'POST' })
  .validator(startPurchaseInput)
  .handler(async ({ data }) =>
    startPurchase(await subscriptionDeps(), data.interval),
  )

/** The address of the provider's page for managing the subscription. */
export const openSubscriptionManagement = createServerFn({
  method: 'POST',
}).handler(async () => openManagement(await subscriptionDeps()))

/** Reads the state from the provider after returning from its pages. */
export const refreshOwnSubscription = createServerFn({
  method: 'POST',
}).handler(async () => {
  const deps = await subscriptionDeps()
  const result = await refreshSubscription(deps)
  return { result, state: await getSubscription(deps) }
})
