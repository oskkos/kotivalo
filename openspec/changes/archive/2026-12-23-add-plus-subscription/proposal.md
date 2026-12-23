## Why

Kotivalo Plus works, but the only way to get it is an operator adding a row by hand (#184). Users need to buy it themselves (#185). The business side (#183: VAT registration, the Stripe account, the terms of sale) is still open, so this change builds and tests buying in Stripe's test mode and keeps selling closed in production until a later, small change opens it.

## What Changes

- **Buying**: a purchase page, `/plus`, with the benefits and two prices (€49 a year, selected first, or €4.90 a month). Paying happens on Stripe's hosted Checkout page, so card details never reach Kotivalo.
- **Plus follows the subscription**: a paid subscription gives Plus, and Plus stays while Stripe retries a failed renewal. When the subscription ends, the free tier's rules apply as they do today (nothing is deleted). Plus granted by hand keeps working and is never removed by Stripe.
- **After buying**: a page that says Plus is in use and links to what still needs the user (the rent account, notifications on this device), and an order confirmation by email.
- **Managing**: the account page's Plus card shows the price, the renewal or end date and a failed payment, and opens Stripe's customer portal for the card, the receipts and ending the subscription.
- **Withdrawing within 14 days**: a withdrawal function in the app, with a full refund and an emailed confirmation. The law has required the function of online sellers since 19 June 2026.
- **Deleting the account** ends the subscription first, so nobody is charged for a deleted account.
- **Selling is closed in production** by a setting (`PAYMENTS` is `off`): no purchase page, no buy button, no call to Stripe. A test checks the setting. Staging uses Stripe's test mode, and local runs and tests a fake that needs no network.

**This departs from #185 in one point.** The issue planned an express consent to waive the right of withdrawal at checkout. According to the Consumer Authority's guidance, the right to withdraw from a service is lost only once the service has been performed in full within the 14 days, which a subscription never is. This change therefore asks for no waiver and refunds in full (design.md, decision 7).

### Left to the change that opens selling

These would be wrong, or ask something of users, while nothing is on sale:

- the terms of sale in the terms of use, and raising `TERMS_VERSION`
- Stripe in the privacy notice, `PRIVACY_DATE`, the subprocessors and `docs/privacy/record-of-processing.md`
- the price on the public front page, and what of the coming features will be part of Plus
- the user guide's page on buying, managing and withdrawing
- `PAYMENTS` set to `stripe` in production, with its secrets and the live product, portal and webhook

## Capabilities

### New Capabilities
- `plus-subscription`: buying Kotivalo Plus, how Plus follows the subscription, managing and withdrawing from it, its emails, what happens to it when the account is deleted, and where selling is open.

### Modified Capabilities
- `plus`: "Holding Kotivalo Plus" (Plus also comes from a paid subscription) and "The Kotivalo Plus card on the account page" (buying and managing).
- `data-export`: a new requirement, the user's subscription in the account file.

## Impact

- **Tables**: a new table `plus_billing` (one row per user who has started a purchase: Stripe's customer and subscription ids, the status, the price, the dates). `plus_subscriptions` is unchanged in the database; its `source` gets the value `stripe` in the schema's enum.
- **UI screens**: new pages `/plus`, `/plus/ready` and `/plus/withdraw`; changed: the account page's Plus card (canvas: _Tili_, the _Tilaus_ card), the flat limit notice and `/account/delete`. The new pages have no Design canvas screen; their layout was agreed as a sketch in #185.
- **Code**: `src/server/billing/` (the interface), `src/server/platform/billing.server.ts` (Stripe over `fetch`, and the fake), `POST /api/stripe/webhook`, `src/features/plus-subscription/`, account deletion and email change.
- **Dependencies**: none. Stripe's SDK is not used.
- **Settings**: the vars `PAYMENTS` and `STRIPE_PRODUCT_ID` in all three environments; the secrets `STRIPE_SECRET_KEY` on staging, and in production only when selling opens.
- **Personal data**: a new kind (the subscription and its Stripe ids), but none is collected in production while selling is closed. The privacy notice, the record of processing and `TERMS_VERSION` change when selling opens, and a test stops `PAYMENTS` from being opened before that.
- **By hand, once**: a Stripe account in test mode with a product and a portal configuration (README). It needs no business verification.
- **Free plans**: no new cron and no new Cloudflare product. Stripe has no monthly fee.
