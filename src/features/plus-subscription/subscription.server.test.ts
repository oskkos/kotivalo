import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { userRepository } from '#/features/authentication/user.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { sellerFrom } from '#/lib/seller'
import { EmailError } from '#/server/email/email'
import {
  changeFakeSubscription,
  fakeCheckout,
  createFakeBilling,
  fakeProvider,
} from '#/server/platform/billing-fake.server'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  billingRepository,
  CONFIRMATION_CLAIM_MS,
} from './billing.repository.server'
import {
  getSubscription,
  openEnding,
  openManagement,
  refreshSubscription,
  startPurchase,
  type SubscriptionDeps,
} from './subscription.server'
import { withdrawPurchase } from './withdrawal.server'
import { MAX_EVENT_BYTES, webhookResponse } from './webhook.server'

const db = createDb(env.DB)
const subscriptions = billingRepository(db)
const plans = planRepository(db)
let clock = 0
let lines: LogLine[] = []
let deps: SubscriptionDeps

/** Each look at the clock is a second later, as readings are in real life. */
const now = () => new Date((clock += 1000))

beforeEach(async () => {
  await emptyTables('rate_limit', 'plus_billing', 'plus_subscriptions', 'user')
  await addTestUser('annika')
  capturedEmails.clear()
  fakeProvider.reset()
  clock = Date.UTC(2027, 0, 10, 12, 0, 0)
  fakeProvider.setClock(() => new Date(clock))
  const capture = createCaptureLogger()
  lines = capture.lines
  deps = {
    userId: 'annika',
    email: 'annika@example.com',
    locale: 'fi',
    billing: createFakeBilling(),
    plusForSale: true,
    subscriptions,
    plans,
    users: userRepository(db),
    sendEmail: createCaptureSender(),
    seller: sellerFrom(env),
    log: capture.log,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule),
    appUrl: 'https://app.test',
    now,
  }
})

const events = () => lines.map((line) => line.event)
const customerId = () => fakeProvider.customerOf('annika')?.id ?? 'missing'
const subscriptionId = () =>
  fakeProvider.subscriptions(customerId()).at(-1)?.id ?? 'missing'
const orderEmails = () =>
  capturedEmails.all().filter((email) => email.to === 'annika@example.com')

/** An event about the customer reaches the webhook. */
async function deliver(
  options: { secret?: string; at?: Date; customer?: string } = {},
  overrides: Partial<SubscriptionDeps> = {},
): Promise<number> {
  const { body, signature } = await fakeProvider.eventFor(
    options.customer ?? customerId(),
    options,
  )
  const response = await webhookResponse(
    new Request('https://app.test/api/stripe/webhook', {
      method: 'POST',
      body,
      headers: { 'stripe-signature': signature },
    }),
    { ...deps, ...overrides },
  )
  return response.status
}

/** Annika starts a purchase and pays; nothing has told the app yet. */
async function pay(outcome: 'paid' | 'unconfirmed' = 'paid') {
  expect(await startPurchase(deps, 'year')).toMatchObject({ ok: true })
  fakeProvider.payOpenSession(customerId(), outcome)
}

describe('Where Kotivalo Plus is sold', () => {
  test('A purchase is refused when nothing is sold', async () => {
    const result = await startPurchase({ ...deps, billing: undefined }, 'year')

    expect(result).toEqual({ ok: false, reason: 'plus_not_for_sale' })
    expect(await subscriptions.findByUser('annika')).toBeUndefined()
    expect(fakeProvider.customers()).toEqual([])
    expect(events()).toEqual(['plus.purchase_refused'])
  })

  test('The webhook is closed when nothing is sold', async () => {
    await pay()

    expect(await deliver({}, { billing: undefined })).toBe(404)
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  /** Annika's deps while new purchases are closed and the provider is there. */
  const salesClosed = () => ({ ...deps, plusForSale: false })

  test('A purchase is refused when new purchases are closed', async () => {
    const result = await startPurchase(salesClosed(), 'year')

    expect(result).toEqual({ ok: false, reason: 'plus_not_for_sale' })
    expect(await subscriptions.findByUser('annika')).toBeUndefined()
    expect(fakeProvider.customers()).toEqual([])
    expect(events()).toEqual(['plus.purchase_refused'])
  })

  test('A renewal is followed while new purchases are closed', async () => {
    await pay()
    await deliver()
    const [subscription] = fakeProvider.subscriptions(customerId())
    subscription.periodEnd = new Date('2029-01-10T12:00:00Z')

    expect(await deliver({}, { plusForSale: false })).toBe(200)

    expect(await getSubscription(salesClosed())).toMatchObject({
      forSale: false,
      hasPlus: true,
      subscription: { renewsOn: '2029-01-10' },
    })
  })

  test('a subscriber withdraws while new purchases are closed', async () => {
    await pay()
    await deliver()

    expect(await openManagement(salesClosed())).toMatchObject({ ok: true })
    expect(await withdrawPurchase(salesClosed(), 'Annika')).toEqual({
      ok: true,
      refunded: true,
    })
    expect(fakeProvider.subscriptions(customerId())[0].refunded).toBe(4900)
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('a closed sale shows and refreshes nothing', async () => {
    const closed = { ...deps, billing: undefined }

    expect(await getSubscription(closed)).toEqual({
      forSale: false,
      hasPlus: false,
      subscription: null,
      confirming: false,
    })
    expect(await refreshSubscription(closed)).toEqual({ ok: true })
    expect(await openManagement(closed)).toEqual({
      ok: false,
      reason: 'plus_not_for_sale',
    })
  })
})

describe('Paying for Kotivalo Plus', () => {
  test("A user with Plus can't start a purchase", async () => {
    await grantPlus('annika')

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'plus_already_active',
    })
    expect(fakeProvider.customers()).toEqual([])
  })

  test('Starting again closes the earlier payment page', async () => {
    await startPurchase(deps, 'year')
    await startPurchase(deps, 'month')

    expect(fakeProvider.customers()).toHaveLength(1)
    const open = fakeProvider.openSessions(customerId())
    expect(open.map((session) => session.interval)).toEqual(['month'])
    expect(open[0].submitMessage).toContain('4,90')
  })

  test('The eleventh start in an hour is refused', async () => {
    for (let start = 0; start < 10; start++) {
      expect(await startPurchase(deps, 'year')).toMatchObject({ ok: true })
    }

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'limit_reached',
    })
  })

  test("The payment provider can't be reached", async () => {
    fakeProvider.fail('unavailable')

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'payment_unavailable',
    })
    expect(await plans.hasPlus('annika')).toBe(false)
    expect(await subscriptions.findByUser('annika')).toBeUndefined()
    expect(events()).toEqual(['plus.payment_provider_failed'])
  })

  test('a payment whose event has not arrived is not made twice', async () => {
    await pay()

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'plus_already_active',
    })
    expect(await plans.hasPlus('annika')).toBe(true)
    expect(fakeProvider.openSessions(customerId())).toEqual([])
  })

  test('the return from the payment page gives Plus without an event', async () => {
    await pay()

    expect(await refreshSubscription(deps)).toEqual({ ok: true })
    expect(await getSubscription(deps)).toEqual({
      forSale: true,
      hasPlus: true,
      confirming: false,
      subscription: {
        interval: 'year',
        amount: 4900,
        startedOn: '2027-01-10',
        renewsOn: '2028-01-10',
        endsOn: null,
        paymentFailed: false,
        canWithdraw: true,
      },
    })
  })

  test('the twenty-first return in an hour is refused', async () => {
    await pay()
    for (let visit = 0; visit < 20; visit++) {
      expect(await refreshSubscription(deps)).toEqual({ ok: true })
    }

    expect(await refreshSubscription(deps)).toEqual({
      ok: false,
      reason: 'limit_reached',
    })
  })
})

describe('Plus follows the paid subscription', () => {
  test('A paid subscription gives Plus', async () => {
    await pay()

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.subscription_started')
  })

  test('Plus stays while the payment is retried', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'fail_renewal')

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.payment_failed')
    expect((await getSubscription(deps)).subscription?.paymentFailed).toBe(true)
  })

  test('Plus ends when the retries run out', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'give_up')

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(false)
    expect(events()).toContain('plus.subscription_ended')
    expect((await getSubscription(deps)).subscription).toBeNull()
  })

  test('An unfinished first payment gives no Plus', async () => {
    await pay('unconfirmed')

    expect(await deliver()).toBe(200)

    expect(await getSubscription(deps)).toMatchObject({
      hasPlus: false,
      confirming: true,
    })
    expect(orderEmails()).toEqual([])
  })

  test('Events in the wrong order', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'give_up')

    // Both events read the same state, whichever arrives first.
    expect(await deliver()).toBe(200)
    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('A wrong signature is refused', async () => {
    await pay()

    expect(await deliver({ secret: 'whsec_other' })).toBe(400)
    expect(await plans.hasPlus('annika')).toBe(false)
    expect(events()).toContain('plus.event_refused')
  })

  test('An old signature is refused', async () => {
    await pay()

    expect(await deliver({ at: new Date(clock - 6 * 60 * 1000) })).toBe(400)
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('A failed reading is tried again', async () => {
    await pay()
    await deliver()
    fakeProvider.fail('unavailable')

    expect(await deliver()).toBe(500)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.payment_provider_failed')
  })

  test('an event about an unknown customer is answered and changes nothing', async () => {
    expect(await deliver({ customer: 'cus_unknown' })).toBe(200)
    expect(lines).toEqual([])
  })

  test('an event that is too large is refused unread', async () => {
    const response = await webhookResponse(
      new Request('https://app.test/api/stripe/webhook', {
        method: 'POST',
        body: 'x'.repeat(MAX_EVENT_BYTES + 1),
      }),
      deps,
    )

    expect(response.status).toBe(400)
  })

  test('two subscriptions raise an error for the operator', async () => {
    await pay()
    const { url } = (await deps.billing?.openCheckout({
      customerId: customerId(),
      interval: 'month',
      locale: 'fi',
      successUrl: 'https://app.test/plus/ready',
      cancelUrl: 'https://app.test/plus',
    })) ?? { url: '' }
    expect(url).not.toBe('')
    clock += 60_000
    fakeProvider.payOpenSession(customerId())

    await deliver()

    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'plus.double_subscription',
      }),
    )
    // The newest one is kept.
    expect((await getSubscription(deps)).subscription?.interval).toBe('month')
  })

  test('no line holds an address or an amount', async () => {
    await pay()
    await deliver()

    expect(JSON.stringify(lines)).not.toMatch(/@|4900/)
  })
})

describe('The order confirmation email', () => {
  test('The confirmation is sent once', async () => {
    await pay()

    await refreshSubscription(deps)
    await deliver()
    await deliver()

    expect(orderEmails()).toHaveLength(1)
    // With this deployment's details of the seller.
    expect(orderEmails()[0]?.text).toContain(env.SELLER_ADDRESS)
  })

  test('A failed confirmation is sent later', async () => {
    await pay()
    const failing = {
      sendEmail: () => Promise.reject(new EmailError('quota', 'Used up')),
    }

    expect(await deliver({}, failing)).toBe(500)
    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.confirmation_failed')

    expect(await deliver()).toBe(200)
    expect(orderEmails()).toHaveLength(1)
  })

  /** Annika returns; the confirmation is being sent until `fail` is called. */
  async function returnWithHeldSend() {
    let fail: (error: Error) => void = () => undefined
    const sending = new Promise<void>((_, reject) => {
      fail = reject
    })
    let returning: ReturnType<typeof refreshSubscription> | undefined
    await new Promise<void>((started) => {
      returning = refreshSubscription({
        ...deps,
        sendEmail: () => {
          started()
          return sending
        },
      })
    })
    return { fail, returning }
  }

  test('An event during a failing send is delivered again', async () => {
    await pay()
    const { fail, returning } = await returnWithHeldSend()

    // Not a 5xx: an overlap with the user's return is no fault to alert about.
    expect(await deliver()).toBe(409)
    fail(new EmailError('quota', 'Used up'))
    expect(await returning).toEqual({ ok: true })
    expect(orderEmails()).toEqual([])

    expect(await deliver()).toBe(200)
    expect(orderEmails()).toHaveLength(1)
  })

  test('a send that never finished is taken over', async () => {
    await pay()
    await returnWithHeldSend()
    expect(await deliver()).toBe(409)

    clock += CONFIRMATION_CLAIM_MS

    expect(await deliver()).toBe(200)
    expect(orderEmails()).toHaveLength(1)
  })

  test('a renewal sends nothing', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'fail_renewal')
    await deliver()
    changeFakeSubscription(subscriptionId(), 'recover')
    await deliver()

    expect(orderEmails()).toHaveLength(1)
  })
})

describe('Managing the subscription', () => {
  test('opens the management page of the own subscription only', async () => {
    await addTestUser('jussi')
    await pay()
    await deliver()

    expect(await openManagement(deps)).toMatchObject({ ok: true })
    await expect(openManagement({ ...deps, userId: 'jussi' })).rejects.toThrow(
      'no subscription',
    )
  })

  test('opens the ending of the own subscription only', async () => {
    await addTestUser('jussi')
    await pay()
    await deliver()

    const page = await openEnding(deps)

    const portal = page.ok
      ? fakeCheckout.findPortal(
          new URL(page.url).searchParams.get('portal') ?? '',
        )
      : undefined
    expect(portal?.endSubscriptionId).toBe(subscriptionId())
    await expect(openEnding({ ...deps, userId: 'jussi' })).rejects.toThrow(
      'no subscription',
    )
  })

  test('a planned end is shown and Plus stays', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'end_at_period_end')
    await refreshSubscription(deps)

    expect(await getSubscription(deps)).toMatchObject({
      hasPlus: true,
      subscription: { endsOn: '2028-01-10' },
    })
  })
})

describe('Withdrawing from the purchase', () => {
  /** Annika has bought Plus; returns how many refunds are asked for later. */
  async function buy(interval: 'year' | 'month' = 'year') {
    await startPurchase(deps, interval)
    fakeProvider.payOpenSession(customerId())
    await refreshSubscription(deps)
    capturedEmails.clear()
    lines.length = 0
    const { billing } = deps
    if (!billing) {
      throw new Error('Nothing is sold')
    }
    const refunds: string[] = []
    deps = {
      ...deps,
      billing: {
        ...billing,
        refundAndEnd: (id) => {
          refunds.push(id)
          return billing.refundAndEnd(id)
        },
      },
    }
    return refunds
  }
  const refunded = () => fakeProvider.subscriptions(customerId())[0].refunded
  /** The clock at a Finnish winter time. */
  const at = (local: string) => {
    clock = Date.parse(`${local}+02:00`)
  }

  test('Withdrawing refunds and ends Plus', async () => {
    await buy()

    expect(await withdrawPurchase(deps, 'Annika <b>V</b>')).toEqual({
      ok: true,
      refunded: true,
    })

    expect(refunded()).toBe(4900)
    expect(await plans.hasPlus('annika')).toBe(false)
    const row = await subscriptions.findByUser('annika')
    expect(row?.status).toBe('canceled')
    expect(row?.withdrawnAt).not.toBeNull()
    expect(row?.refundedAt).not.toBeNull()
    const [email] = orderEmails()
    expect(orderEmails()).toHaveLength(1)
    const text = email.text.replaceAll('\u00a0', ' ')
    expect(text).toContain('Annika <b>V</b> ilmoitti')
    expect(text).toMatch(/10\.1\.2027 klo 14[.:]0\d/)
    expect(text).toContain('49,00 € vuodessa')
    expect(email.html).not.toContain('<b>V</b>')
    expect(events()).toEqual([
      'plus.purchase_withdrawn',
      'plus.subscription_ended',
    ])
    expect(JSON.stringify(lines)).not.toMatch(/Annika|example\.com|4900/)
  })

  test('The last day of the withdrawal function', async () => {
    await buy()
    at('2027-01-28T23:30:00')

    expect(await withdrawPurchase(deps, 'Annika')).toMatchObject({ ok: true })
    expect(refunded()).toBe(4900)
  })

  test('The withdrawal function has closed', async () => {
    const refunds = await buy()
    at('2027-01-29T00:30:00')

    expect(await withdrawPurchase(deps, 'Annika')).toEqual({
      ok: false,
      reason: 'withdrawal_closed',
    })
    expect(refunds).toEqual([])
    expect(await plans.hasPlus('annika')).toBe(true)
    expect((await subscriptions.findByUser('annika'))?.withdrawnAt).toBeNull()
  })

  test("A renewal can't be withdrawn from", async () => {
    await buy('month')
    expect((await getSubscription(deps)).subscription?.canWithdraw).toBe(true)
    at('2027-02-11T12:00:00')

    expect((await getSubscription(deps)).subscription?.canWithdraw).toBe(false)
    expect(await withdrawPurchase(deps, 'Annika')).toEqual({
      ok: false,
      reason: 'withdrawal_closed',
    })
  })

  test('The refund fails at first', async () => {
    await buy()
    fakeProvider.fail('unavailable')

    expect(await withdrawPurchase(deps, 'Annika')).toEqual({
      ok: true,
      refunded: false,
    })

    const row = await subscriptions.findByUser('annika')
    expect(row?.withdrawnAt).not.toBeNull()
    expect(row?.refundedAt).toBeNull()
    expect(orderEmails()).toHaveLength(1)
    expect(lines.at(-1)).toMatchObject({
      level: 'error',
      event: 'plus.withdrawal_refund_failed',
      failure: 'unavailable',
    })
  })

  test('Withdrawing twice refunds once', async () => {
    const refunds = await buy()

    const results = await Promise.all([
      withdrawPurchase(deps, 'Annika'),
      withdrawPurchase(deps, 'Annika'),
    ])

    expect(results.every((result) => result.ok)).toBe(true)
    expect(refunds).toHaveLength(1)
    expect(refunded()).toBe(4900)
    expect(orderEmails()).toHaveLength(1)
    expect(await withdrawPurchase(deps, 'Annika')).toEqual({
      ok: true,
      refunded: true,
    })
    expect(refunds).toHaveLength(1)
  })

  test('a failed confirmation email does not undo the withdrawal', async () => {
    await buy()
    const failing = {
      ...deps,
      sendEmail: () => Promise.reject(new EmailError('quota', 'Full')),
    }

    expect(await withdrawPurchase(failing, 'Annika')).toEqual({
      ok: true,
      refunded: true,
    })
    expect(events()).toContain('plus.withdrawal_email_failed')
  })

  test('Plus granted by hand has no purchase to withdraw from', async () => {
    await grantPlus('annika')

    expect(await withdrawPurchase(deps, 'Annika')).toEqual({
      ok: false,
      reason: 'withdrawal_closed',
    })
    expect(await plans.hasPlus('annika')).toBe(true)
  })
})

describe('A refund that fails later', () => {
  /** Annika has bought, withdrawn and been refunded; returns the refund's id. */
  async function refunded(): Promise<string> {
    await pay()
    await deliver()
    await withdrawPurchase(deps, 'Annika')
    lines.length = 0
    const refund = fakeProvider.refundOf(subscriptionId())
    if (!refund) {
      throw new Error('Nothing was refunded')
    }
    return refund.id
  }

  /** A signed event about the refund reaches the webhook. */
  async function deliverRefund(refundId: string): Promise<number> {
    const { body, signature } = await fakeProvider.refundEventFor(refundId)
    const response = await webhookResponse(
      new Request('https://app.test/api/stripe/webhook', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body,
      }),
      { ...deps, billing: createFakeBilling() },
    )
    return response.status
  }

  const row = () => subscriptions.findByUser('annika')
  const alerts = () => lines.filter((line) => line.level === 'error')

  test('A refund fails after it was accepted', async () => {
    const refundId = await refunded()
    expect((await row())?.refundedAt).not.toBeNull()
    fakeProvider.failRefund(refundId)

    expect(await deliverRefund(refundId)).toBe(200)

    expect((await row())?.refundedAt).toBeNull()
    expect((await row())?.withdrawnAt).not.toBeNull()
    expect(alerts()).toMatchObject([{ event: 'plus.refund_failed', refundId }])
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('A refund is cancelled after it was accepted', async () => {
    const refundId = await refunded()
    fakeProvider.failRefund(refundId, 'canceled')

    expect(await deliverRefund(refundId)).toBe(200)

    expect((await row())?.refundedAt).toBeNull()
    expect(alerts()).toMatchObject([{ event: 'plus.refund_failed', refundId }])
  })

  test('A refund that goes through changes nothing', async () => {
    const refundId = await refunded()

    expect(await deliverRefund(refundId)).toBe(200)

    expect((await row())?.refundedAt).not.toBeNull()
    expect(alerts()).toEqual([])
  })

  test('A refund fails after the account was deleted', async () => {
    const refundId = await refunded()
    fakeProvider.failRefund(refundId)
    await emptyTables('plus_billing', 'plus_subscriptions', 'user')

    expect(await deliverRefund(refundId)).toBe(200)

    expect(alerts()).toMatchObject([{ event: 'plus.refund_failed', refundId }])
  })

  test("The failed refund can't be read", async () => {
    const refundId = await refunded()
    fakeProvider.failRefund(refundId)
    fakeProvider.fail('unavailable')

    expect(await deliverRefund(refundId)).toBe(500)

    expect((await row())?.refundedAt).not.toBeNull()
    expect(alerts()).toMatchObject([{ event: 'plus.payment_provider_failed' }])
  })

  test('The same failure twice', async () => {
    const refundId = await refunded()
    fakeProvider.failRefund(refundId)

    expect(await deliverRefund(refundId)).toBe(200)
    expect(await deliverRefund(refundId)).toBe(200)

    expect((await row())?.refundedAt).toBeNull()
    expect((await row())?.withdrawnAt).not.toBeNull()
  })
})
