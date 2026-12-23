// The test hook for payments: the fake provider's "payment page" and
// "management page" (billing-fake.server.ts). It exists only where PAYMENTS
// is `fake`; any other setting, production among them, gets a 404.
// A plain operator's page in English: its text is not the app's.
import { env } from 'cloudflare:workers'
import {
  changeFakeSubscription,
  fakeCheckout,
  type FakeChange,
} from './billing-fake.server'

const NO_STORE = { 'Cache-Control': 'no-store' }

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`)

const html = (body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fake payment provider</title></head><body style="font-family:sans-serif;max-width:32rem;margin:2rem auto;padding:0 1rem">${body}</body></html>`,
    {
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', ...NO_STORE },
    },
  )

const button = (name: string, value: string, label: string) =>
  `<button type="submit" name="${name}" value="${value}" style="display:block;width:100%;min-height:48px;margin:.5rem 0;font-size:1rem">${escape(label)}</button>`

const FAKE_CHANGES: readonly FakeChange[] = [
  'end_at_period_end',
  'fail_renewal',
  'recover',
  'give_up',
  'confirm',
]

const CHANGE_LABELS: Record<FakeChange, string> = {
  end_at_period_end: 'End the subscription at the end of the period',
  fail_renewal: 'The renewal payment fails',
  recover: 'The payment succeeds again',
  give_up: 'The provider gives up on the payment',
  confirm: 'Confirm the unconfirmed payment',
}

function see(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: location, ...NO_STORE },
  })
}

/**
 * GET /api/test/payments?session=<id> shows the payment page, and
 * ?portal=<id> the management page. POST does what a button says and
 * redirects, as the provider's pages do.
 */
export async function testPaymentsResponse(
  request: Request,
  payments: string = env.PAYMENTS,
): Promise<Response> {
  if (payments !== 'fake') {
    return new Response('Not found', { status: 404 })
  }
  const url = new URL(request.url)
  if (request.method === 'POST') {
    const form = await request.formData()
    return act(
      url.searchParams.get('session'),
      url.searchParams.get('portal'),
      form,
    )
  }
  const sessionId = url.searchParams.get('session')
  if (sessionId !== null) {
    const session = fakeCheckout.find(sessionId)
    if (!session?.open) {
      return html('<h1>This payment page has expired</h1>', 404)
    }
    return html(`<h1>Fake payment page</h1>
<p>Kotivalo Plus, ${session.interval === 'year' ? 'a year' : 'a month'}.</p>
<p>${escape(session.submitMessage ?? '')}</p>
<form method="post" action="?session=${escape(sessionId)}">
${button('action', 'pay', 'Pay')}
${button('action', 'unconfirmed', 'Pay, but leave the payment unconfirmed')}
${button('action', 'leave', 'Go back without paying')}
</form>`)
  }
  const portalId = url.searchParams.get('portal')
  const portal =
    portalId === null ? undefined : fakeCheckout.findPortal(portalId)
  if (portalId !== null && portal?.endSubscriptionId !== undefined) {
    return html(`<h1>Fake ending page</h1>
<form method="post" action="?portal=${escape(portalId)}">
${button('action', `end_at_period_end:${portal.endSubscriptionId}`, CHANGE_LABELS.end_at_period_end)}
${button('action', 'back', 'Return to Kotivalo')}
</form>`)
  }
  if (portalId !== null && portal) {
    const rows = fakeCheckout
      .subscriptionsOf(portal.customerId)
      .map(
        (subscription) =>
          `<fieldset><legend>${escape(subscription.id)}: ${subscription.status}</legend>${FAKE_CHANGES.map(
            (change) =>
              button(
                'action',
                `${change}:${subscription.id}`,
                CHANGE_LABELS[change],
              ),
          ).join('')}</fieldset>`,
      )
      .join('')
    return html(`<h1>Fake management page</h1>
<form method="post" action="?portal=${escape(portalId)}">
${rows}
${button('action', 'back', 'Return to Kotivalo')}
</form>`)
  }
  return html('<h1>Not found</h1>', 404)
}

function act(
  sessionId: string | null,
  portalId: string | null,
  form: FormData,
): Response {
  const raw = form.get('action')
  const action = typeof raw === 'string' ? raw : ''
  if (sessionId !== null) {
    const next =
      action === 'leave'
        ? fakeCheckout.leave(sessionId)
        : action === 'pay' || action === 'unconfirmed'
          ? fakeCheckout.pay(
              sessionId,
              action === 'pay' ? 'paid' : 'unconfirmed',
            )
          : undefined
    return next ? see(next) : html('<h1>Nothing to do</h1>', 400)
  }
  const portal =
    portalId === null ? undefined : fakeCheckout.findPortal(portalId)
  if (!portal) {
    return html('<h1>Not found</h1>', 404)
  }
  if (action !== 'back') {
    const separator = action.indexOf(':')
    const change = action.slice(0, separator)
    if (
      separator < 0 ||
      !FAKE_CHANGES.includes(change as FakeChange) ||
      !changeFakeSubscription(action.slice(separator + 1), change as FakeChange)
    ) {
      return html('<h1>Nothing to do</h1>', 400)
    }
  }
  return see(portal.returnUrl)
}
