## Why

Buying Kotivalo Plus is built but closed in production (#303). Three things in the code stand in the way of opening it: closing selling again would also stop subscribers from managing, ending and withdrawing; a refund that fails after Stripe first accepted it is never noticed; and the purchase page and the order confirmation lack information that distance selling requires (the seller's postal address and phone number, the withdrawal form, the complaints body, accepting the terms before ordering). All of it can be built and tested while selling stays closed.

## What Changes

- **Selling has a switch of its own.** A new setting `PLUS_SALES` (`open` or `closed`) decides whether anyone can start a purchase. `PAYMENTS` only picks the payment provider. With `closed` and a provider, subscribers still manage, end, renew and withdraw, and Plus still follows their subscription. It also lets the live settings and the webhook be set up in production before anyone can buy.
- **A refund that fails later raises an alert.** Stripe can report a refund as failed days after it was `pending` or even `succeeded`. Kotivalo then no longer counts the purchase as refunded, and the operator gets an alert and written steps for finishing it. This works also when the user has deleted their account since.
- **The seller's details** (name, business ID, postal address, phone number, support address) are on the purchase page and in the order confirmation. The address and the phone number are given later; a test keeps selling closed in production until both are filled in.
- **The order confirmation has the rest of what it must have:** what Plus includes, how to withdraw with the withdrawal form, and that a dispute can be taken to the Consumer Disputes Board (*kuluttajariitalautakunta*).
- **The terms are accepted on the purchase page** with a checkbox before paying. Everyone has accepted them for using Kotivalo, but the Consumer Authority's guidance (KKV) asks for it in the order path.
- **Payment by card only** (also Apple Pay and Google Pay), stated on the purchase page. Link, Klarna and other methods stay out, whatever the Stripe account has turned on, so the order button to check before opening is always Stripe's card page.
- **The card *Tulossa Plussaan* is removed from the purchase page.** A page where someone pays for a year sells only what Plus has now. The front page keeps its *Tulossa* list unchanged.

Selling stays closed in production: no user sees a difference.

### Left to the change that opens selling

A later, small change, `open-plus-sales`, once the steps only the owner can take are done:

- the terms of sale in the terms of use, with the withdrawal instructions and form, and `TERMS_VERSION` raised. To settle there: the rules for changing the price (KKV: stated grounds and a month's notice), and how the present "as is" clause fits a paid service that the law makes the seller liable for
- the Consumer Disputes Board where the customer sees it before ordering (now only in the order confirmation), and whether the confirmation must carry the terms of sale as text instead of a link
- Stripe in the privacy notice, the subprocessors and the record of processing
- the price on the public front page; the guide's page on buying, managing and withdrawing; the entry in *Mitä uutta*
- the live Stripe account's product, portal, webhook and secrets, then `PAYMENTS` `stripe` and last `PLUS_SALES` `open`
- before the switch: the finished texts and the order path to the KKV's advice for businesses, the order button checked in three languages, one real purchase and refund, and the VAT registration for purchases (#183)

## What's new

**Size:** none: selling is closed in production, so no user can see any of it

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plus-subscription`: where Plus is sold (the two settings), the purchase page (seller, terms checkbox, payment method, no coming features), paying (cards only), the order confirmation's content, and two new requirements: the seller's details and a refund that fails later.

## Impact

- **Tables:** none added or altered. A refund that fails later empties `plus_billing.refunded_at`.
- **Settings:** the var `PLUS_SALES` in all four environments of `wrangler.jsonc`: `open` locally and on staging, `closed` in production and the demo. No new secret.
- **Code:** `server/billing/` and `server/platform/` (the setting, the refund, the fake), `features/plus-subscription/` (purchase, webhook, order email, purchase page), a new `src/lib/seller.ts`, `src/wrangler-config.test.ts`.
- **Webhook:** the events to subscribe to now include `refund.updated` and `refund.failed`.
- **UI:** the purchase page `/plus`. The Design canvas has no board for it; it follows the layout agreed in #185, without the *Tulossa Plussaan* card.
- **Test hook:** a header `x-test-sales: closed`, honoured only with the fake provider.
- **Privacy:** no new personal data and no new recipient, so neither the privacy notice nor `TERMS_VERSION` changes here. The seller's own address and phone number become public, also in the repository (agreed 2027-01-01).
- **Messages:** new texts on the purchase page and in the order email in three languages; the `plus_coming_*` messages go.
- **Docs:** README "Payments", CLAUDE.md, CONCEPT.md §4.6, `docs/agents/current-state.md`, `docs/guide/not-in-guide.json`. No guide page changes, because selling is closed.
