## 1. The table and the subscription's state

- [x] 1.1 `src/server/db/schema.ts`: `plusBilling` (`plus_billing`) per design.md, decision 4, and `stripe` in `PLUS_SOURCES`. Run `pnpm db:generate` and check that the migration only adds the table.
- [x] 1.2 `src/lib/plus-price.ts`: the two prices in cents and the yearly saving, with Vitest.
- [x] 1.3 `src/server/billing/billing.ts`: the `Billing` interface, its types and `BillingError` (decision 2).
- [x] 1.4 `features/plus-subscription/state.ts`, pure, with Vitest: whether a status gives Plus, which of several subscriptions counts, and whether withdrawing is open (18 days, Finland's time, the boundaries of the spec's scenarios across the daylight saving change).
- [x] 1.5 `features/plus-subscription/billing.repository.server.ts`: the user's row, the user of a customer, storing a customer, and the statements of a sync, a withdrawal and the confirmation's claim. The sync writes `plus_billing` and `plus_subscriptions` in one `atomicBatch()`, guarded by `synced_at`.
- [x] 1.6 Workers tests: the sync's cases, `An older reading doesn't replace a newer one`, `Plus granted by hand outlives the subscription`, and the claims under two parallel calls.
- [x] 1.7 `anonymiseStatements` deletes the `plus_billing` row, with a Workers test.

## 2. The payment provider in the platform

- [x] 2.1 `wrangler.jsonc`: `PAYMENTS` (`fake`, staging `stripe`, production `off`) and `STRIPE_PRODUCT_ID` in all three places, `STRIPE_SECRET_KEY` in staging's required secrets. Run `pnpm cf-typegen`. `.dev.vars.example`: how to try Stripe's test mode locally.
- [x] 2.2 `platform/billing.server.ts`: `createStripeBilling()` with `fetch`, the pinned API version and idempotency keys, per decisions 2, 3, 6 and 7. Before writing, read the current reference for Checkout Sessions, refunds and invoice payments.
- [x] 2.3 The event signature over Web Crypto: `v1` only, constant time, 5 minutes, several signatures while a secret is changed.
- [x] 2.4 `createFakeBilling()` and its page `GET|POST /api/test/payments` (decision 10), 404 unless `PAYMENTS` is `fake`; the `x-test-payments: off` header.
- [x] 2.5 The context's `billing`, `undefined` when nothing is sold. `scripts/docs/layers.ts`: `src/server/billing/` in the server core's files.
- [x] 2.6 Workers tests: the adapter's requests and answers with an injected `fetch`, each failure's `BillingError`, the signature cases, and the key checks (`A live key is refused outside production`). `wrangler-config.test.ts`: `Selling is closed in production`, and that `PAYMENTS` opens there only with the legal texts (decision 1).
- [x] 2.7 README, "Payments": what the settings are, setting up Stripe's test mode (the product, the portal with ending at the period's end and without changing plans, failed payments ending the subscription after the retries), `stripe listen`, and the staging secret. **By hand (the user):** create the Stripe account and its test mode product and portal, and set `STRIPE_SECRET_KEY` on staging before the PR is marked ready.

## 3. Terms and shared texts

- [x] 3.1 With the `translate` skill, add to `i18n/terms.json` the terms for the subscription (_tilaus_), withdrawing from the purchase (_osto_, _peruuttaminen_, kept apart from ending the subscription), renewal and refund, each in three languages with sources. The `term-critic` agent reviews the diff.
- [x] 3.2 `src/lib/reasons.ts`: `plus_not_for_sale`, `plus_already_active`, `payment_unavailable` and `withdrawal_closed` as alert reasons, with messages in fi, sv and en.

## 4. Buying and following the subscription on the server

- [x] 4.1 `features/plus-subscription/subscription.server.ts`: `startPurchase`, `syncSubscription`, `openManagement` and `getSubscription`, with their limits. Log `plus.purchase_started`, `plus.subscription_started`, `plus.subscription_ended` and `plus.payment_failed` (`info`), `plus.purchase_refused` (`warn`), `plus.payment_provider_failed` and `plus.double_subscription` (`error`), with ids only.
- [x] 4.2 The order confirmation email with `renderEmail()`, in three languages, claimed as in decision 8, with a test of its content per language.
- [x] 4.3 `POST /api/stripe/webhook`: the raw body with `readAtMost()` (512 KB), the signature, the sync; 400, 404 and 500 as in the spec. Add it to the routes the developer reference lists, if it lists them by hand.
- [x] 4.4 `functions.ts`: the server functions with the session check and the Zod schema of the interval.
- [x] 4.5 Workers tests: every scenario of `Plus follows the paid subscription`, and the server's scenarios of `Where Kotivalo Plus is sold`, `Paying for Kotivalo Plus` and `The order confirmation email`, asserting the log events.

## 5. The purchase page and the page after buying

- [x] 5.1 `/plus`: `PurchasePage.tsx` with the benefits, the price as two radio choices, the terms above the button and the card of what is coming. Its messages in fi, then sv and en with the `translate` skill.
- [x] 5.2 `/plus/ready`: `PlusReadyPage.tsx` with what to turn on and what works already, and the state of a payment being confirmed. Notifications on this device reuse the reminders feature's check.
- [x] 5.3 The links: _Hanki Kotivalo Plus_ on the free tier's card and _Tutustu Kotivalo Plussaan_ on `FreeLimitNotice`, only where Plus is sold.
- [x] 5.4 `e2e/support/payments.ts`: paying, leaving and changing the subscription on the fake's page, listed in the helpers' README.
- [x] 5.5 Playwright `e2e/plus-subscription.spec.ts`: the scenarios of `The purchase page`, `Paying for Kotivalo Plus`, `The page after buying`, `The order confirmation email` and `Where Kotivalo Plus is sold`, and the new scenario of `The Kotivalo Plus card on the account page`, with axe scans in both colour schemes.

## 6. Managing and withdrawing

- [x] 6.1 `PlusCard.tsx`: the price, the renewal, end or failed payment line, _Hallitse tilausta_ and _Peruuta osto_. The return from the portal syncs and then drops the search parameter.
- [x] 6.2 `withdrawPurchase` on the server, in decision 7's order, with the confirmation email. Log `plus.purchase_withdrawn` (`info`) and `plus.withdrawal_refund_failed` (`error`). README, "Payments": finishing a failed refund by hand.
- [x] 6.3 `/plus/withdraw`: `WithdrawPage.tsx`, with its messages in three languages.
- [x] 6.4 Workers tests: the server's scenarios of `Withdrawing from the purchase` (the boundaries, the failure, twice at once). Component tests of the card's states.
- [x] 6.5 Playwright: the browser's scenarios of `Managing the subscription` and `Withdrawing from the purchase`, with an axe scan.

## 7. The account's deletion, address and export

- [x] 7.1 `deleteAccount` ends the subscription first (decision 9), and `/account/delete` tells about it. Workers tests and Playwright of `The subscription ends with the account`.
- [x] 7.2 `changeAccountEmail` updates the customer through `afterResponse`; `plus.customer_email_failed` is logged as an error. Workers tests of `The payment provider has the current email address`.
- [x] 7.3 The subscription's fields in the export's account file, in three languages, with Vitest of `The subscription in the data export`.

## 8. Documentation and trying it on staging

- [x] 8.1 `docs/guide/not-in-guide.json`: the new requirements, with the reason that Plus isn't on sale yet. `docs/guide/capture/base-config.ts` sends `x-test-payments: off`. Update the citations of the changed `plus` requirements, and pass `pnpm guide:check`.
- [x] 8.2 CONCEPT.md (§4.6, §5.2), CLAUDE.md (payments among the constraints, the test hook and the header), `docs/agents/current-state.md` and README ("Granting Plus by hand" beside bought Plus).
- [x] 8.3 Open an issue for the change that opens selling, with the list from proposal.md, and correct #185's point on the waiver.
- [x] 8.4 Mark the PR ready, and on staging with Stripe's test cards try: a yearly and a monthly purchase, a card that needs confirming, a declined card, ending in the portal, withdrawing with its refund in the Dashboard, and deleting the account. Locally with `stripe listen`: a renewal that fails and one that succeeds. Record what was tried in the PR.
- [x] 8.5 Run the `pr-review` skill, and take its questions and spec decisions to the user.

- [x] 8.6 Found on staging: the payment page without `submit_type`, _Päätä tilaus_ and the return with the back button (design decision 11), with Workers, component and Playwright tests.

## 9. Archive

- [x] 9.1 CI is green on the last push.
- [x] 9.2 `openspec archive add-plus-subscription` as the PR's last commit (`docs(openspec): archive add-plus-subscription`).
