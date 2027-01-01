The PR is a draft until group 5. Selling stays closed in production throughout (`PAYMENTS` `off`, `PLUS_SALES` `closed`).

## 1. A switch for new purchases

- [x] 1.1 `PLUS_SALES` in all four environments of `wrangler.jsonc` (`open` locally and on staging, `closed` in production and the demo), `pnpm cf-typegen`. `plusForSale` in the request context (design decision 1): an unknown or missing value throws and names the setting; the header `x-test-sales: closed`, read only when `PAYMENTS` is `fake`.
- [x] 1.2 `startPurchase`, `getSubscription().forSale`, `/plus`, the account card and the new flat page ask `plusForSale`; the portal, the withdrawal, the refresh, the webhook, the deletion and the address change keep asking for the provider. `/plus/ready` redirects to `/account` only without a provider.
- [x] 1.3 The conditions for production as a pure function that lists what is missing (design decision 2), with tests over made-up settings and over `wrangler.jsonc`. The seller's address and phone number join in group 3.
- [x] 1.4 Workers tests: a purchase refused with no customer created, a renewal's event followed, a withdrawal, all with new purchases closed.
- [x] 1.5 `closeNewPurchases(page)` in `e2e/support/payments.ts` and its README. Playwright in `e2e/plus-subscription.spec.ts`: new purchases are closed; a subscriber manages and withdraws; a payment page opened before the closing is honoured.
- [x] 1.6 README "Payments" (the two settings and the order of using them), CLAUDE.md "Payments", CONCEPT.md §4.6, `docs/agents/current-state.md`. Update the reason of the `plus-subscription` rows in `docs/guide/not-in-guide.json` only where it is no longer true.

## 2. A refund that fails later

- [x] 2.1 `subjectOfEvent()` in place of `customerOfEvent()`: a customer, or the id of a refund (design decision 3). `refundAndEnd()` puts the subscription's id in the refund's metadata. `billing.refund(refundId)` in the Stripe adapter, tested with an injected `fetch`, and in the fake, with a way to make a refund fail later and to sign an event about it.
- [x] 2.2 `markRefundFailed(subscriptionId)` in the billing repository: empties `refunded_at` only where a withdrawal is recorded. Workers tests.
- [x] 2.3 The webhook reads the refund, logs `plus.refund_failed` as an error with the refund's id, and answers 500 when it can't be read. Workers tests for the five scenarios, with the log lines asserted.
- [x] 2.4 README: "A refund that failed later" beside "Finishing a failed refund" (pay in another way, write to the user, record it), and the list of events the webhook subscribes to, with `refund.updated` and `refund.failed`. `docs/agents/current-state.md`. `docs/guide/not-in-guide.json`: the new requirement, with the reason that nothing of it shows in the app.

## 3. The seller and the order confirmation

- [ ] 3.1 `src/lib/seller.ts`: `SELLER` with the name, the business ID, and `address` and `phone` as `null`; `SELLER_NAME` moves there. The check of 1.3 asks for both before `PLUS_SALES` may be `open` in production.
- [ ] 3.2 Read the model withdrawal form in the Ministry of Justice's decree (Finlex). If it can't be read from here, ask the owner to paste it. Don't write it from memory.
- [ ] 3.3 The order confirmation with what Plus includes, how to withdraw, the seller, the Consumer Disputes Board and the withdrawal form (design decision 7), with its messages in Finnish, Swedish and English through the `translate` skill (new terms in the term bank if needed: the withdrawal form, the Consumer Disputes Board). Unit tests with a complete seller and with a missing phone number, in all three languages.
- [ ] 3.4 Playwright: "The confirmation arrives after buying" reads the new parts from the test inbox.

## 4. The purchase page

- [ ] 4.1 `termsAccepted: true` in `startPurchaseInput`; the reason `terms_not_accepted` in `src/lib/reasons.ts` with its messages.
- [ ] 4.2 The checkbox with the link to the terms, the line about paying by card, and the seller's section on `/plus`; the *Tulossa Plussaan* card and the `plus_coming_*` messages removed. Messages in three languages through the `translate` skill. Component tests: the seller's address and phone number; the reason under the checkbox, tied to it for a screen reader.
- [ ] 4.3 Checkout opened with cards only and without Link (design decision 6); adapter test "Only cards are offered".
- [ ] 4.4 `openPayment()` in `e2e/support/payments.ts` ticks the checkbox. Playwright: buying needs accepting the terms, no coming features, the seller named, both prices; the axe scan of `/plus` in both colour schemes. Look at the page at 390 × 844 and 1280 × 800.
- [ ] 4.5 `docs/agents/current-state.md`, and `docs/guide/not-in-guide.json` for "The seller's details" (not on sale yet; the change that opens selling writes the guide's page). `pnpm guide:check`.

## 5. Try it against Stripe's sandbox

- [ ] 5.1 With the owner's sandbox key in `.dev.vars` and `stripe listen --all-snapshot` (README, "Webhooks on your own machine"): the payment page offers only cards and wallets that use them, in all three languages; write down each language's order button. If the API refuses a parameter, fix it (design decision 6).
- [ ] 5.2 Buy with `4000000000005126`, withdraw, and wait for `refund.failed`: the purchase stops counting as refunded and `plus.refund_failed` is logged. Remove `.dev.vars` afterwards.
- [ ] 5.3 Write in design.md what the sandbox showed, where it differs from the documentation.

## 6. Review and archive

- [ ] 6.1 CI green on the last push; the `pr-review` skill, its findings fixed, CI green again.
- [ ] 6.2 `openspec archive prepare-plus-sales` as the PR's last commit.
