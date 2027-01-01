## Context

`add-plus-subscription` (#185) built buying, managing and withdrawing behind one setting, `PAYMENTS`. In production it is `off`: the context's `billing` is `undefined` and every path that needs it is closed. #303 opens selling; this change is its first half.

Sources read on 2027-01-01, as the basis of the information requirements. This is our own reading, not legal advice:

- **Directive 2011/83/EU** (consolidated 27.9.2026). Article 6(1): before the order the consumer gets, among others, the trader's geographical address, telephone number and email address (c), the withdrawal conditions with the model form and the withdrawal function (h), and the out-of-court complaint body (t). Article 8(7): the confirmation on a durable medium has all of it. Article 10: without the withdrawal information the withdrawal period grows by 12 months.
- **The Consumer Authority's guidance for online shops** (KKV, *Kuluttajalle annettavat tiedot ja niiden esittäminen verkkokaupoissa*): the legal name as in the business register, the business ID, the address and the phone number; the Consumer Disputes Board as the complaints body; a checkbox the customer must tick for the terms, or opening them, before ordering; the payment methods at the start; the confirmation repeats what was told before the order.
- **Act 31/2026** amending the Consumer Protection Act: the withdrawal function (chapter 6, section 14 a), in force from 19.6.2026. Built already.
- **Stripe's documentation:** a failed refund sends `refund.failed`; the test card `4000000000005126` gives a refund that starts as `succeeded` and turns `failed` after some minutes. So #303's "`pending`" isn't the only start.

Constraints: every merge deploys; only `platform/` reads vars; staging sits behind Cloudflare Access, so Stripe's events don't reach it.

## Goals / Non-Goals

**Goals:**
- Selling can be stopped without touching the people who have already paid.
- A customer who is owed money is never lost from sight.
- After this change, opening is texts, settings and values.

**Non-Goals:**
- Opening selling, the terms of sale, the privacy notice, the price on the front page, the guide (proposal, "Left to the change that opens selling").
- Telling the user automatically that a refund failed. The operator writes, because what follows needs an account number or another card.
- Disputes, partial refunds and refunds the operator makes in Stripe's Dashboard, beyond alerting when one of those fails.

## Decisions

### 1. `PLUS_SALES` decides on new purchases, `PAYMENTS` on the provider

| `PAYMENTS` | `PLUS_SALES` | New purchases | Managing, ending, withdrawing, events |
| --- | --- | --- | --- |
| `off` | either | no | no |
| `fake` / `stripe` | `closed` | no | yes |
| `fake` / `stripe` | `open` | yes | yes |

`getRequestContext()` gets `plusForSale: boolean`, true only when there is a `billing` and the setting is `open`. `createBilling()` is unchanged. An unknown or missing `PLUS_SALES` throws and names the setting, as `PAYMENTS` does.

Today "sold" is read from `billing !== undefined` in several places. They split into two questions:

- **May a purchase start?** `startPurchase`, `/plus`, the card's button, the new flat page's link: `plusForSale`.
- **Is there a provider?** Everything else (portal, withdrawal, refresh, webhook, deletion, address change, `/plus/ready`): `billing`, as now.

`/plus/ready` today redirects by `forSale`; it must redirect by the provider, or someone who pays just as selling closes wouldn't see that they got Plus. A payment page opened before closing can still be paid for up to 24 hours, and that purchase is honoured.

*Alternative:* a third value of `PAYMENTS`, such as `stripe-closed`. It would put two questions in one setting, and the fake would need its own pair.

*Alternative:* deactivating the product in Stripe. The page would still offer buying and fail at the last step.

In tests, a header `x-test-sales: closed` closes new purchases for a request. Like `x-test-payments`, it is read only when `PAYMENTS` is `fake`, and it can only close.

### 2. The checks that keep production closed

The conditions in `wrangler-config.test.ts` become a pure function that lists what is missing, so the rules themselves are tested with made-up settings and not only with today's:

- `PAYMENTS` `stripe` in production needs both Stripe secrets on the required list and a product id.
- `PLUS_SALES` `open` in production needs that, and the privacy notice naming Stripe, the terms having a section of the terms of sale, and the seller's address and phone number.

So the live connection can be turned on with selling closed. No customer is created then, and no personal data goes to Stripe. It checks the settings and the webhook's signature, not the key, the product or the payment page: nothing calls Stripe before the first purchase, which the owner makes.

### 3. A refund is read by its own id

An event only says what to read (design decision 5 of `add-plus-subscription`). `customerOfEvent()` becomes `subjectOfEvent()`, which answers a customer or, when the event's object is a `refund`, the refund's id. Then:

1. `billing.refund(refundId)` reads the refund from the provider: its status and the subscription it was made for.
2. When the status is `failed` or `canceled`: log `plus.refund_failed` as an error with the refund's id, and empty `refunded_at` on the row with that subscription and a recorded withdrawal.
3. Otherwise nothing. When it can't be read, answer 500, and the provider sends the event again.

`refundAndEnd()` puts the subscription's id in the refund's `metadata` when it makes the refund. That ties the two together without walking invoices, and without the refund's `customer` field, which Stripe documents as nullable.

The alert doesn't depend on a stored row. A user may withdraw and delete the account the same day; their row is gone, and the money is still owed. A failed refund made by hand in the Dashboard raises it too, which is wanted.

`refund.updated` and `refund.failed` may both arrive for one failure. The second changes nothing, and two log lines are one alert, because the monitor opens one issue per event name. An event answered with a 2xx isn't sent again by itself. A new event about the same refund (an edit or a resend in the Dashboard) does empty what the operator has recorded since and raises the alert again, so the README has them check first that the refund hasn't been paid already.

*Alternative:* a daily job that reads the refunds of recent withdrawals. It needs no webhook, but it costs calls every day for something rare, and it would miss deleted accounts.

README gets the steps: refund in another way (a bank transfer), write to the user, record it.

### 4. The seller's details are a constant with two gaps

`src/lib/seller.ts` holds `SELLER`: name, business ID, `address` and `phone`, the last two `null` until the owner gives them. `SELLER_NAME` moves there. Both the purchase page and the email take the seller as a parameter with `SELLER` as the default, so tests can show a complete one. While a value is `null` its line is left out; decision 2 makes sure that this never reaches a buyer in production.

The owner agreed on 2027-01-01 that the address and the phone number may be in the public repository. They are public on the page anyway.

*Alternative:* settings in Cloudflare. It hides nothing and adds something to forget.

### 5. The checkbox is ours, and nothing new is stored

`/plus` has a checkbox, *Olen lukenut käyttöehdot ja hyväksyn ne*, with a link to the terms, above the button. It starts empty. Pressing the button without it shows the reason `terms_not_accepted` under it and doesn't leave the page; the button isn't disabled, so the reason can be found. The server requires `termsAccepted: true` in the input.

Which version was accepted is already on the account: nobody reaches a signed-in page without having accepted the current `TERMS_VERSION`. So the purchase adds no data.

*Alternative:* Stripe Checkout's own `consent_collection`. Its terms address is a setting of the whole Stripe account, one for three languages, and Stripe says that it can change which wallets are offered.

### 6. Cards only

Checkout is opened with `allowed_payment_method_types[0]` `card` and `wallet_options[link][display]` `never`. Apple Pay and Google Pay come with cards. This is decided in the code and not in the Dashboard, so that what the page states stays true, and because:

- the order button has to be judged for every method offered; Klarna and Link have steps of their own
- a renewal and a full refund work the same way for every purchase

Both parameters are from Stripe's documentation; the sandbox accepted them ("What the sandbox showed"). `submit_type` taught that the documentation isn't enough: they are tried on the sandbox (tasks, group 5) before this is called done. If the pinned API version refuses the first, `payment_method_types[0]` `card` does the same.

### 7. The withdrawal form is text in the email

The confirmation has the form's fields as text at its end, filled in where Kotivalo knows the answer (the seller, the service, the order date), since an email is the durable medium. The app's withdrawal function stays the first way, and a free-form message is enough too; the text says so.

The Finnish wording follows the model in the Ministry of Justice's decree. The source is under Open Questions.

The email becomes long. Order: what was bought and when it renews, how to end it, withdrawing, what Plus includes, the seller and the complaints body, the form.

## What the sandbox showed

Tried on 2027-01-01 against the sandbox *Kotivalo staging*, locally with `stripe listen --all-snapshot`:

- The API accepts both parameters of decision 6, and the payment page offers only a card, with no Link, in all three languages.
- The order button reads *Maksa ja tilaa*, *Betala och abonnera* and *Pay and subscribe*. The text above it is ours and says that ordering obliges to pay.
- With the card `4000000000005126` the refund was accepted at once and the withdrawal recorded as refunded. It failed about two minutes later, and two events about it arrived within 0.1 seconds. Both logged `plus.refund_failed` with the refund's id; `refunded_at` was emptied and `withdrawn_at` stayed. The refund's metadata led to the right purchase.
- Nothing differed from the documentation.
- Not tried: Apple Pay and Google Pay, which the test browser doesn't offer. They are to be looked at on a phone before selling opens.

## Risks / Trade-offs

- **The reading of the law may be wrong or incomplete** → the finished texts go to the KKV's advice for businesses before selling opens. I don't know whether they comment on single texts; if not, the owner decides again.
- **Two settings can be set in a wrong order** → every combination is safe: `off` wins over `open`, and the checks fail CI for an opening that lacks something.
- **The webhook could be set up without the refund events** → then a late failure goes unseen, as today. README lists the events, and the opening change checks them in the live account.
- **The failure can't be tried on staging**, where events don't arrive → it is tried locally against the sandbox with `stripe listen` and the failing test card.
- **A buyer with Link or Klarna only can't buy** → accepted; cards, Apple Pay and Google Pay cover most.

## Migration Plan

No database change. Merging deploys with `PAYMENTS` `off` and `PLUS_SALES` `closed`; production behaves as before, and a rollback needs nothing.

## Open Questions

- **The exact form: answered 2027-01-01.** Read through Finlex's open data: decree 110/2014, whose annex II (the form) is in force as amended by 754/2022, in Finnish and Swedish. Annex I (the instructions) was last amended by 165/2026, for the withdrawal function. The English form is from Directive 2011/83/EU, annex I(B), without the fax number that a later amendment dropped.
- **The address and the phone number.** The owner gives them before opening. The KKV asks for the address of the place of business, so a post-office box may not do. This doesn't block this change.
