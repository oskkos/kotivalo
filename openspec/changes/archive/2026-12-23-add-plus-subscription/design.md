## Context

A row in `plus_subscriptions` means the user has Plus; every rule (`server/db/plan.ts`, `standing.ts`, reminders, statistics) reads only that. Today an operator adds the row by hand. #185 decided on Stripe directly, with Checkout, the customer portal and webhooks, called with `fetch` from the Worker.

Constraints:

- Every merge deploys to production, and #183 (VAT registration, Stripe account, terms of sale) is open. Merged code must not be able to sell.
- Only `src/server/platform/` reads vars and secrets.
- Staging sits behind Cloudflare Access, so Stripe's servers can't reach it.
- CI and local runs must need no network and no Stripe account.

Checked in Stripe's documentation on 2026-12-23:

- The current API version is `2026-12-16.endive`, pinned per request with `Stripe-Version`.
- Events come in no guaranteed order and may repeat; they are retried for up to three days in live mode and three times over a few hours in test mode.
- New subscriptions use the billing mode `flexible` by default, where a planned end shows in `cancel_at`, not in `cancel_at_period_end`.
- The period's end is on the subscription's item (`items.data[].current_period_end`), not on the subscription.
- Cancelling a subscription refunds nothing by itself; a refund is made on a payment intent or a charge.
- The order button of a subscription Checkout can't say "Pay": Stripe answers 400 to `submit_type` `pay` in `subscription` mode (tried on staging on 2026-12-23; the documentation doesn't say so).

## Goals / Non-Goals

**Goals:**
- Buying, managing, withdrawing and ending work end to end in Stripe's test mode, on staging, on a phone.
- The existing Plus rule stays the only rule.
- Opening selling is a small change of texts and settings, not of code.

**Non-Goals:**
- The terms of sale, the privacy texts, the front page's price and the guide's pages (proposal, "Left to the change that opens selling").
- Changing between the monthly and the yearly price. The user ends one and buys the other when it runs out.
- Trials, discount codes, gifts, several currencies, Stripe Tax.
- Bookkeeping. Stripe's reports serve #183's spreadsheet.
- Partial refunds and disputes. The operator handles them in Stripe's Dashboard, and the resulting status reaches the app as any other.

## Decisions

### 1. `PAYMENTS` picks the provider, as `EMAIL_TRANSPORT` does

| Value    | Where                 | What it does                                             |
| -------- | --------------------- | -------------------------------------------------------- |
| `off`    | production, for now   | The context's `billing` is `undefined`; nothing is sold  |
| `fake`   | local runs, tests, CI | Keeps customers and subscriptions in the isolate's memory |
| `stripe` | staging; later production | Calls Stripe                                         |

`createBilling()` throws when `stripe` lacks its key, when a live key (`sk_live_`, `rk_live_`) is used outside production, and when a test key is used in it. The error names the variable, never the value.

`wrangler-config.test.ts` checks that production is `off` until `privacy.fi.ts` names Stripe and `terms.fi.ts` has a section of the terms of sale. It also checks that the two Stripe secrets are required for the deploy and that the product id is set. Opening selling without them then fails CI, not just a checklist.

With the fake, a request header `x-test-payments: off` closes selling for that request. The user guide's capture sends it (`base-config.ts`), so its screenshots don't show a button that production doesn't have. Playwright uses it for the closed scenarios. The header is read only when `PAYMENTS` is `fake`.

*Alternative:* a feature flag in the database. It would allow opening without a deploy, but it adds a state that no test can check.

### 2. A `Billing` interface in the server core, Stripe in the platform

`src/server/billing/billing.ts` holds the interface and its types; `platform/billing.server.ts` has `createStripeBilling()` and `createFakeBilling()`:

- `createCustomer({ userId, email, locale })`, `updateCustomerEmail(customerId, email)`
- `openCheckout({ customerId, interval, locale, successUrl, cancelUrl })` → `url`
- `openPortal({ customerId, locale, returnUrl, endSubscriptionId? })` → `url`
- `subscriptions(customerId)` → every subscription with its status, interval, amount, start, period end and planned end
- `refundAndEnd(subscriptionId)`, `endNow(subscriptionId)`
- `customerOfEvent(rawBody, signature)` → the customer's id, or why it was refused

A failure is a `BillingError` with `failure`: `unavailable`, `rate_limited`, `rejected`, `unauthorized`, as `PushError` is.

Stripe's SDK isn't used: a handful of form-encoded calls and one HMAC over Web Crypto don't justify its size in a Worker with a 3 MB limit.

### 3. Prices live in the code

`src/lib/plus-price.ts` has 490 and 4900 cents. Checkout gets them as `line_items[0][price_data]` with the product's id (`STRIPE_PRODUCT_ID`), so what the page shows and what is charged can't differ. An existing subscriber keeps the price they bought at, and the account card shows the amount stored from Stripe, not the constant.

*Alternative:* price ids from the Dashboard. They would have to match the page's text by hand in two Stripe modes.

### 4. A table of its own for the payment side

`plus_billing`: 

| Column | |
| --- | --- |
| `user_id` | primary key, references `user`, `ON DELETE CASCADE` |
| `customer_id` | text, unique |
| `subscription_id`, `status`, `interval`, `amount` | null until the first subscription; `amount` with `cents()` |
| `started_at`, `period_end`, `ends_at` | `instant()`, nullable; `ends_at` is when it ended, or the planned end |
| `withdrawn_at`, `refunded_at` | `instant()`, nullable |
| `confirmed_subscription_id` | the subscription whose order confirmation is sent, or being sent |
| `confirmation_claimed_at` | `instant()`: when the sending was claimed; null once it is sent |
| `synced_at` | `instant()`: when the reading behind the row started |

`plus_subscriptions` stays the one answer to "has Plus". The sync writes both tables in one `atomically()`:

- entitled (`active`, `trialing`, `past_due`): insert the Plus row with `source` `stripe`, and do nothing if one exists
- otherwise: delete the Plus row only where `source` is `stripe`

So Plus granted by hand is never removed by a payment, and no reader of Plus changes.

*Alternative:* the status columns in `plus_subscriptions`. Then "a row means Plus" would no longer hold, and every condition in `plan.ts` would have to know the statuses.

### 5. One way in: read the state from Stripe

Everything that may have changed something calls `syncSubscription(customerId)`, which lists the customer's subscriptions and writes the result. An event only tells *whom* to read. This makes order and repetition harmless without a table of handled events.

Two readings can still finish in the wrong order. Each carries the time it started, and the write applies only when the stored `synced_at` is older.

It is called from:

- the webhook
- `/plus/ready` and the return from the portal (`/account?subscription=updated`), through a POST server function limited to 20 calls an hour per user

The returns matter for more than speed: they are the only way on staging, where Access stops Stripe's requests. Opening a path in Access and in `withAccess()` was rejected, because it would weaken the rule that only the owner reaches staging. Webhooks against real test events are tried locally with `stripe listen` (README).

If a customer has two entitling subscriptions, the newest is stored and `plus.double_subscription` is logged as an error, so the operator can refund one. Decision 6 makes it unlikely.

### 6. One customer and one open payment page per user

The customer is created before the first Checkout and stored at once, with the idempotency key `customer-<user id>`. The webhook can then always map a customer to a user, and the user id never has to come back from the browser.

After opening a new Checkout, the customer's open ones are listed and all but the newest expired, so a forgotten tab can't buy a second subscription. Listing after creating means that two starts at the same time see each other and leave the same one open, without a lock. The button is Stripe's default, "Subscribe", because Stripe refuses `pay` for a subscription. `custom_text[submit]`, shown by the button, says that ordering obliges to pay and repeats the price, the renewal and the withdrawal right. The law wants the order button itself to say that it obliges to pay, so whether this is enough is open and has to be settled before selling opens (#303).

### 7. Withdrawal: a full refund and no waiver

The Consumer Authority's guidance (kkv.fi, read 2026-12-23) says:

- For a service, the right is lost only when the service has been performed **in full** within the 14 days, at the consumer's request.
- For digital content, it can be waived with consent. The guidance doesn't say which one cloud software is.
- If a service starts during the period at the consumer's express request, the seller may keep a proportional part.
- If the information on the right is missing or wrong, the period grows by 12 months.
- Since 19 June 2026 the seller must offer a withdrawal function where the contract was made, easy to find for the whole period, with a separate confirming step and a confirmation by email that has the content and the date and time.

A waiver would thus rest on Plus being digital content, and being wrong would cost the 12 months. A full refund is right under either reading. It costs at most €49 for one user, and keeping the proportional part of 14 days (under €2) isn't worth the consent step it needs. The purchase page becomes simpler as well.

The function stays available through day 18, while the texts promise 14. A last day that falls on a weekend or a holiday moves to the next working day, and four extra days cover Easter without a holiday calendar.

The wording keeps two things apart: *Peruuta osto* (withdrawal, money back) and ending the subscription in the portal (no more renewals).

Order of the writes: `withdrawn_at` is claimed first with a guarded update, because the notice counts when it is sent. Then the refund with the idempotency key `withdraw-<subscription id>`, `refunded_at`, ending the subscription, the sync and the email. If Stripe fails, shows no payment that can be refunded, or answers that the refund failed, the notice is kept, the user is told, and the error line raises an alert (README gets the steps to finish by hand).

The full, automatic refund without a waiver was agreed with the owner on 2026-12-23 and replaces #185's decision. It rests on a reading of the authority's guidance, not on legal advice (Open Questions).

### 8. The order confirmation is claimed, then sent

The sync that finds a subscription not in `confirmed_subscription_id` claims it with a guarded update, sends the email and releases the claim if sending fails. The webhook then answers 500, and Stripe's next delivery sends it. A successful send clears `confirmation_claimed_at`. An event that meets a claim still being sent is answered 409, so Stripe delivers it again in case that send fails; it isn't a 5xx, because the overlap with the user's return is ordinary and a 5xx raises an alert. A claim unfinished for 5 minutes (the Worker stopped) is taken over; the email's idempotency key keeps that from sending it twice within 24 hours. Plus itself was saved before, so a full email quota never delays what was paid for.

### 9. Deleting the account ends the subscription first

After the code is checked and before the batch: the customer's open payment pages are closed, then every live subscription at the provider is ended with `endNow()`. If that fails, the deletion is refused; the opposite order could keep charging a person who no longer has an account to end it from. `anonymiseStatements` deletes the `plus_billing` row. The customer stays at Stripe, because its receipts are bookkeeping material that must be kept.

### 10. The fake is a small provider, not a stub

`createFakeBilling()` answers the same interface from memory, as the capture mailer does. Its "payment page" is `GET /api/test/payments`, a plain operator's page in English with buttons for paying, leaving, a payment left unconfirmed, a failed renewal and ending. It responds 404 unless `PAYMENTS` is `fake`. Playwright walks the same redirects as with Stripe.

The Stripe adapter is tested in Workers tests with an injected `fetch`: the exact requests, the parsing of recorded test mode answers, and signatures made with a known secret. What only Stripe can show is tried by hand on staging (tasks, group 8).

### 12. Ending has a link of its own, and coming back is noticed

Tried on staging on 2026-12-23: Stripe's portal showed no link back to Kotivalo, on the confirmation or on its first page, although the session had a `return_url` and the portal's settings a default redirect link. So nothing relies on that link:

- _Päätä tilaus_ opens the portal's `subscription_cancel` flow with `after_completion` `redirect`, so Stripe itself sends the user back once the subscription is ended.
- From the whole portal (the card, the receipts) users come back with the browser's back button. Leaving is remembered in the tab's `sessionStorage`, and the account page then reads the state again, also when the browser shows the page as it was left.

*Alternative:* opening the portal in a new tab. The address is known only after a server call, and browsers block a tab opened that late.

## Risks / Trade-offs

- **The fake and Stripe can drift apart** → the adapter's tests use answers recorded from test mode, and a walk on staging is a task before archiving.
- **A missed event leaves Plus on for someone whose subscription ended** → Stripe retries for three days, a failing webhook logs an error that raises an alert, and opening the portal reads the state again. The opposite error, a payer without Plus, is covered by the return from Checkout. A daily check was left out until there are subscribers.
- **Staging deploys fail until its secret is set** → `STRIPE_SECRET_KEY` is on staging's required list, so it must be set before this PR is marked ready (tasks, 2.7). The deploy fails before the new version is live.
- **Staging's database is emptied on every deploy** → its test customers stay in Stripe's test mode without an owner. Harmless.
- **The purchase page names coming features to a person paying for a year** → they stand apart with a note, as agreed in #185. The terms of sale decide whether the card stays.
- **Merged code that nobody can use yet** → it is reachable on staging and covered by tests; `off` is one branch in one place.

## Migration Plan

1. The migration adds `plus_billing`. It changes nothing existing, so the previous version keeps working and a rollback is safe.
2. Merging deploys to production with `PAYMENTS` `off`. The account page looks as before.
3. A later change opens selling (proposal). To close it again, the setting goes back to `off`; that also closes managing and withdrawing, so with subscribers a way to stop only new purchases is needed first. That change decides it.

## Open Questions

- **Should a lawyer or the Consumer Authority's advice for businesses check the withdrawal and the terms of sale?** It isn't needed for this change, but it is before selling opens.
- **Does the purchase page need a checkbox for the terms?** The guidance recommends one. Users accept the terms of use at sign-up and again when they change, which may be enough once the terms of sale are in them. For the change that opens selling.
