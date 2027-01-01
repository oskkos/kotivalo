import { beforeEach, describe, expect, test } from 'vitest'
import {
  changeFakeSubscription,
  createFakeBilling,
  fakeCheckout,
  fakeProvider,
} from './billing-fake.server'
import { testPaymentsResponse } from './test-payments.server'

const billing = createFakeBilling()
const urls = {
  successUrl: 'https://app.test/plus/ready',
  cancelUrl: 'https://app.test/plus',
}

beforeEach(() => {
  fakeProvider.reset()
})

async function customer(userId = 'annika') {
  return (
    await billing.createCustomer({
      userId,
      email: `${userId}@example.com`,
      locale: 'fi',
    })
  ).customerId
}

describe('the fake provider', () => {
  test('gives one customer to a user however many times it is asked', async () => {
    expect(await customer()).toBe(await customer())
    expect(fakeProvider.customers()).toHaveLength(1)
  })

  test('does not use a customer id again after a restart', async () => {
    // The local database still has the earlier one.
    const before = await customer()
    fakeProvider.reset()

    expect(await customer('jussi')).not.toBe(before)
  })

  test('a started purchase gives nothing until it is paid', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })

    expect(await billing.subscriptions(customerId)).toEqual([])
  })

  test('paying gives an active subscription at the price of the interval', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId)

    expect(await billing.subscriptions(customerId)).toEqual([
      expect.objectContaining({
        status: 'active',
        interval: 'year',
        amount: 4900,
      }),
    ])
  })

  test('the monthly price is 490', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'month',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId)

    expect((await billing.subscriptions(customerId))[0]?.amount).toBe(490)
  })

  test('an unconfirmed payment leaves the subscription incomplete', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId, 'unconfirmed')

    expect((await billing.subscriptions(customerId))[0]?.status).toBe(
      'incomplete',
    )
  })

  test('opening a payment page closes the earlier one', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    const second = await billing.openCheckout({
      customerId,
      interval: 'month',
      locale: 'fi',
      ...urls,
    })

    const open = fakeProvider.openSessions(customerId)
    expect(open).toHaveLength(1)
    expect(second.url).toContain(open[0]?.id ?? 'missing')
    expect(open[0]?.interval).toBe('month')
  })

  test('refunds what was paid once and ends the subscription', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId)
    const [subscription] = await billing.subscriptions(customerId)

    await billing.refundAndEnd(subscription.id)
    await billing.refundAndEnd(subscription.id)

    const [after] = fakeProvider.subscriptions(customerId)
    expect(after).toMatchObject({ status: 'canceled', refunded: 4900 })
  })

  test('ending now refunds nothing', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId)
    const [subscription] = fakeProvider.subscriptions(customerId)

    await billing.endNow(subscription.id)

    expect(fakeProvider.subscriptions(customerId)[0]).toMatchObject({
      status: 'canceled',
      refunded: 0,
    })
  })

  test('changes the address of a customer', async () => {
    const customerId = await customer()

    await billing.updateCustomerEmail(customerId, 'annika.uusi@example.com')

    expect(fakeProvider.customers()[0]?.email).toBe('annika.uusi@example.com')
  })

  test.each([
    'unavailable',
    'rate_limited',
    'rejected',
    'unauthorized',
  ] as const)('can be set to fail with %s', async (failure) => {
    fakeProvider.fail(failure)

    await expect(billing.subscriptions('cus_x')).rejects.toMatchObject({
      failure,
    })
  })

  test('accepts the events it signs and refuses others', async () => {
    const customerId = await customer()
    const { body, signature } = await fakeProvider.eventFor(customerId)
    const wrong = await fakeProvider.eventFor(customerId, {
      secret: 'whsec_other',
    })

    expect(await billing.subjectOfEvent(body, signature)).toEqual({
      ok: true,
      subject: { kind: 'customer', customerId },
    })
    expect(await billing.subjectOfEvent(wrong.body, wrong.signature)).toEqual({
      ok: false,
      reason: 'invalid_signature',
    })
  })

  test('changes a subscription as the provider does without the app', async () => {
    const customerId = await customer()
    await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      ...urls,
    })
    fakeProvider.payOpenSession(customerId)
    const id = fakeProvider.subscriptions(customerId)[0]?.id ?? ''

    changeFakeSubscription(id, 'fail_renewal')
    expect((await billing.subscriptions(customerId))[0]?.status).toBe(
      'past_due',
    )
    changeFakeSubscription(id, 'end_at_period_end')
    expect((await billing.subscriptions(customerId))[0]?.endsAt).not.toBeNull()
    changeFakeSubscription(id, 'give_up')
    expect((await billing.subscriptions(customerId))[0]?.status).toBe(
      'canceled',
    )
    expect(changeFakeSubscription('sub_none', 'give_up')).toBe(false)
  })
})

describe('the fake payment page', () => {
  async function open() {
    const customerId = await customer()
    const { url } = await billing.openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      submitMessage: 'Renews every year',
      ...urls,
    })
    return { customerId, url }
  }

  const post = (url: string, action: string) =>
    testPaymentsResponse(
      new Request(url, {
        method: 'POST',
        body: new URLSearchParams({ action }),
      }),
    )

  test('shows the purchase and what stands by the button', async () => {
    const { url } = await open()

    const page = await testPaymentsResponse(new Request(url))

    expect(page.status).toBe(200)
    const text = await page.text()
    expect(text).toContain('Renews every year')
    expect(text).toContain('Pay')
  })

  test('paying goes back to the success address with a subscription', async () => {
    const { customerId, url } = await open()

    const response = await post(url, 'pay')

    expect(response.status).toBe(303)
    expect(response.headers.get('Location')).toBe(urls.successUrl)
    expect(fakeProvider.subscriptions(customerId)).toHaveLength(1)
  })

  test('leaving goes back to the cancel address and buys nothing', async () => {
    const { customerId, url } = await open()

    const response = await post(url, 'leave')

    expect(response.headers.get('Location')).toBe(urls.cancelUrl)
    expect(fakeProvider.subscriptions(customerId)).toEqual([])
  })

  test('a payment page that was closed cannot be paid', async () => {
    const { customerId, url } = await open()
    await billing.openCheckout({
      customerId,
      interval: 'month',
      locale: 'fi',
      ...urls,
    })

    expect((await post(url, 'pay')).status).toBe(400)
    expect((await testPaymentsResponse(new Request(url))).status).toBe(404)
    expect(fakeProvider.subscriptions(customerId)).toEqual([])
  })

  test('the management page changes a subscription and goes back', async () => {
    const { customerId, url } = await open()
    await post(url, 'pay')
    const id = fakeProvider.subscriptions(customerId)[0]?.id ?? ''
    const { url: portal } = await billing.openPortal({
      customerId,
      locale: 'fi',
      returnUrl: 'https://app.test/account?subscription=updated',
    })

    expect((await testPaymentsResponse(new Request(portal))).status).toBe(200)
    const response = await post(portal, `end_at_period_end:${id}`)

    expect(response.headers.get('Location')).toBe(
      'https://app.test/account?subscription=updated',
    )
    expect(fakeProvider.subscriptions(customerId)[0]?.endsAt).not.toBeNull()
  })

  test.each(['stripe', 'off'])(
    'is not found when payments are %s',
    async (payments) => {
      const { url } = await open()

      const response = await testPaymentsResponse(new Request(url), payments)

      expect(response.status).toBe(404)
    },
  )

  test('exposes the session it opened', async () => {
    const { url } = await open()
    const id = new URL(url).searchParams.get('session') ?? ''

    expect(fakeCheckout.find(id)?.submitMessage).toBe('Renews every year')
  })
})
