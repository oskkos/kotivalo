## ADDED Requirements

### Requirement: The seller's details
The purchase page and the order confirmation SHALL name the seller of Kotivalo Plus: the name `Oskari Kosonen`, the business ID `3675431-4`, the postal address, the phone number, and the support address in the reader's language. With them both SHALL say that a dispute can be taken to the Consumer Disputes Board (*kuluttajariitalautakunta*), with its address `www.kuluttajariita.fi`. An address or a phone number that hasn't been given SHALL be left out, without an empty line or a placeholder; selling can't open in production then ("Where Kotivalo Plus is sold").

#### Scenario: The purchase page names the seller
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus`
- **THEN** the page names `Oskari Kosonen`, `3675431-4` and `tuki@kotivalo.app` as the seller, and says that a dispute can be taken to the Consumer Disputes Board at `www.kuluttajariita.fi`

#### Scenario: The seller's address and phone number are shown
- **WHEN** the seller has the address `Esimerkkikatu 1, 00100 Helsinki` and the phone number `+358 40 000 0000`, and the purchase page is shown
- **THEN** both are on the page with the name and the business ID

#### Scenario: A missing phone number leaves no gap
- **WHEN** the seller has no phone number, and the order confirmation is made
- **THEN** the confirmation has no line or label for a phone number

### Requirement: A refund that fails later
A refund that the payment provider first accepted can fail afterwards. When a signed event about a refund arrives at `POST /api/stripe/webhook`, Kotivalo SHALL read the refund from the provider, never from the event's own content. When it has failed or been cancelled:
- `plus.refund_failed` SHALL be logged as an error with the refund's id and without amounts or names, so that the operator gets an alert; also when Kotivalo no longer knows the customer, because the account has been deleted
- a withdrawn purchase that the refund was made for SHALL no longer count as refunded; its notice stays recorded, and Plus stays ended

A refund that hasn't failed SHALL change nothing. When the refund can't be read, the webhook SHALL answer 500 so that the provider sends the event again.

**No Playwright test:** the event comes from the payment provider's servers, and nothing of it shows in the app; Workers tests sign it as the provider does.

#### Scenario: A refund fails after it was accepted
- **WHEN** Annika withdrew from her purchase on `2027-02-10` and it was recorded as refunded, and a signed event arrives on `2027-02-13` about its refund, which has the status `failed` at the provider
- **THEN** the event is answered 200, the purchase isn't recorded as refunded, its withdrawal still is, `plus.refund_failed` is logged as an error with the refund's id, and Annika is on the free tier

#### Scenario: A refund that goes through changes nothing
- **WHEN** a signed event arrives about Annika's refund, which has the status `succeeded` at the provider
- **THEN** the event is answered 200, the purchase is still recorded as refunded, and no error is logged

#### Scenario: A refund fails after the account was deleted
- **WHEN** Annika withdrew from her purchase and deleted her account, and a signed event arrives about her refund, which has failed
- **THEN** the event is answered 200, and `plus.refund_failed` is logged as an error with the refund's id

#### Scenario: The failed refund can't be read
- **WHEN** a signed event about a refund arrives and the provider can't be reached
- **THEN** the webhook answers 500, and nothing changes

#### Scenario: The same failure twice
- **WHEN** two signed events arrive about the same failed refund
- **THEN** both are answered 200, and the purchase's withdrawal is still recorded and isn't recorded as refunded

## MODIFIED Requirements

### Requirement: Where Kotivalo Plus is sold
Two settings of the deployment SHALL decide what is possible:
- `PAYMENTS` picks the payment provider: `stripe` (staging, in Stripe's test mode), `fake` (local runs and tests, no network) or `off` (no provider).
- `PLUS_SALES` says whether new purchases can be started: `open` or `closed`.

Buying Kotivalo Plus SHALL be possible only when `PLUS_SALES` is `open` and `PAYMENTS` isn't `off`. In production `PLUS_SALES` SHALL be `closed` until the terms of use have the terms of sale, the privacy notice names Stripe, the seller's address and phone number are given ("The seller's details"), and the provider's secrets and product are set.

While nothing can be bought:
- no page SHALL offer buying
- `/plus` SHALL send a signed-in user to `/account`
- starting a purchase SHALL be refused with the reason `plus_not_for_sale`

While `PLUS_SALES` is `closed` and there is a provider, a user who already has a paid subscription SHALL keep everything else: it renews, its events are handled ("Plus follows the paid subscription"), and it can be managed, ended and withdrawn from. A payment page opened before the closing SHALL still give Plus when it is paid.

While `PAYMENTS` is `off`, in addition:
- `/plus/ready` and `/plus/withdraw` SHALL send a signed-in user to `/account`
- the payment provider's webhook SHALL answer 404
- no request SHALL be made to Stripe

A live key SHALL be refused outside production, and a test key in production.

#### Scenario: Selling is closed in production
- **WHEN** the production settings are read
- **THEN** `PLUS_SALES` is `closed`

#### Scenario: Selling can't open in production without the seller's details
- **WHEN** production's settings have `PAYMENTS` `stripe` with its secrets and product and `PLUS_SALES` `open`, the legal texts are in place, and the seller has no phone number
- **THEN** the check of the settings fails and names the phone number

#### Scenario: The provider can be connected before selling opens
- **WHEN** production's settings have `PAYMENTS` `stripe` with its secrets and product and `PLUS_SALES` `closed`, and the terms have no terms of sale
- **THEN** the check of the settings passes

#### Scenario: The purchase page is closed when nothing is sold
- **WHEN** payments are `off` and Annika, without Plus, opens `/plus`
- **THEN** she is on `/account`, and the *Kotivalo Plus* card has no *Hanki Kotivalo Plus*

#### Scenario: New purchases are closed
- **WHEN** `PLUS_SALES` is `closed`, payments are on, and Annika, without Plus, opens `/plus`
- **THEN** she is on `/account`, and the *Kotivalo Plus* card has no *Hanki Kotivalo Plus*

#### Scenario: A subscriber manages and withdraws while new purchases are closed
- **WHEN** Annika bought a year of Plus today, `PLUS_SALES` is then `closed`, and she opens `/account`
- **THEN** the card shows `49,00 €` a year with *Hallitse tilausta*, *Päätä tilaus* and *Peruuta osto*, and confirming the withdrawal refunds `4900` cents and ends Plus

#### Scenario: A payment page opened before the closing is honoured
- **WHEN** Annika opens the payment page, `PLUS_SALES` is then `closed`, and she pays
- **THEN** she lands on `/plus/ready`, and she has Plus

#### Scenario: A purchase is refused when nothing is sold
- **WHEN** payments are `off` and Annika sends the start of a yearly purchase to the server
- **THEN** it is refused with the reason `plus_not_for_sale`, and no customer is created

#### Scenario: A purchase is refused when new purchases are closed
- **WHEN** `PLUS_SALES` is `closed`, payments are on, and Annika sends the start of a yearly purchase to the server
- **THEN** it is refused with the reason `plus_not_for_sale`, and no customer is created

#### Scenario: The webhook is closed when nothing is sold
- **WHEN** payments are `off` and an event is sent to `POST /api/stripe/webhook`
- **THEN** it answers 404

#### Scenario: A renewal is followed while new purchases are closed
- **WHEN** `PLUS_SALES` is `closed`, payments are on, and a signed event arrives about Annika's renewed subscription
- **THEN** it is answered 200, and her next renewal date is the new period's end

#### Scenario: A live key is refused outside production
- **WHEN** the environment is `staging` and the secret key starts with `sk_live_`
- **THEN** using payments fails with an error that names the setting and not the key

### Requirement: The purchase page
A signed-in user without Plus SHALL have a purchase page at `/plus`, the same for everyone whatever their number of flats. It SHALL show, in this order:
- the heading *Kotivalo Plus* and one line under it
- seven benefits, each a bold title with a line of explanation: no flat limit; reminders; reading receipts and charge invoices, a photo or PDF filling in an expense's amount, date and category, and a charge invoice suggesting the changes to the flat's charges, with the limit of 20 pages a day ("The daily AI allowance"); rent invoices with a reference number and a barcode; answers to one's own tax questions from the Tax Administration's guidance, with the limit of 10 questions a day ("The daily limit of tax questions"); one Plus covering all of a flat's owners, with the change history and change notifications; the statistics and 5 GB of storage
- the price as two choices: *Vuosi* 4900 cents, selected at first, with what it saves against twelve months (980 cents), and *Kuukausi* 490 cents
- that the subscription renews at the same price until it is ended, that it can be ended at any time on the account page, and that the purchase can be withdrawn within 14 days with a full refund
- how it is paid: by card, also with Apple Pay or Google Pay, on the payment provider's page, and that Kotivalo doesn't see the card's details
- a checkbox for having read and accepting the terms of use, not ticked at first, with a link to them
- the button *Hanki Kotivalo Plus*
- the seller ("The seller's details")

The page SHALL describe only what Kotivalo Plus has now, and no coming feature.

Selecting *Hanki Kotivalo Plus* without ticking the checkbox SHALL show the reason `terms_not_accepted` under it and SHALL NOT open the payment page. The server SHALL refuse a start that doesn't say that the terms were accepted.

The benefits SHALL say that a reminder means a payment isn't recorded, not that it is unpaid, as Kotivalo doesn't see the bank account.

The page SHALL be reached from the *Kotivalo Plus* card of a user without Plus, and from the new flat page at the free tier's limit ("The free tier's flat limit"). A user who has Plus SHALL be sent from `/plus` to `/account`.

#### Scenario: The purchase page shows both prices
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus`
- **THEN** the page shows *Vuosi* with `49,00 €` selected, a saving of `9,80 €`, *Kuukausi* with `4,90 €`, and above the button *Hanki Kotivalo Plus* the renewal and withdrawal terms, the payment by card and the checkbox for the terms, not ticked

#### Scenario: Opening the purchase page from the account page
- **WHEN** Annika, without Plus, selects *Hanki Kotivalo Plus* on `/account`
- **THEN** `/plus` opens

#### Scenario: Opening the purchase page at the flat limit
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, opens the new flat page and selects *Tutustu Kotivalo Plussaan*
- **THEN** `/plus` opens

#### Scenario: A Plus user is not sold a second Plus
- **WHEN** Annika has Plus and opens `/plus`
- **THEN** she is on `/account`

#### Scenario: The purchase page needs a signed-in user
- **WHEN** a visitor who is not signed in opens `/plus`
- **THEN** they are redirected to `/sign-in`

#### Scenario: Receipt reading is a benefit
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the benefits include reading receipts and charge invoices with the limit of 20 pages a day

#### Scenario: Tax questions are a benefit
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the benefits include answers to one's own tax questions from the Tax Administration's guidance, with the limit of 10 questions a day

#### Scenario: Buying needs accepting the terms
- **WHEN** Annika, without Plus, selects *Hanki Kotivalo Plus* on `/plus` without ticking the checkbox
- **THEN** she stays on `/plus`, the reason is shown under the checkbox, and ticking it and selecting the button again opens the payment page

#### Scenario: No coming features on the purchase page
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the page has no *Tulossa Plussaan*, and mentions neither a form filled in from the lease nor a view for tenants

#### Scenario: A start without accepting the terms is refused
- **WHEN** Annika sends the start of a yearly purchase to the server without saying that she accepts the terms
- **THEN** it is refused, and no payment page is opened

### Requirement: Paying for Kotivalo Plus
*Hanki Kotivalo Plus*, once the terms are accepted ("The purchase page"), SHALL open the payment provider's own payment page in the user's language, for the chosen price. Kotivalo SHALL NOT ask for, receive or store card details. The payment page SHALL state by its order button that ordering obliges to pay, the price, the renewal and the 14-day withdrawal.

The payment page SHALL take payment cards, also through Apple Pay and Google Pay, and no other payment method, whatever the provider's account has turned on.

The price SHALL be decided on the server from the chosen interval, never taken from the browser. A user SHALL have one customer at the provider however many times they start, and at most one open payment page: starting again SHALL close the earlier one. Starting SHALL be refused with:
- `plus_already_active` when the user has Plus
- `limit_reached` after 10 starts in an hour
- `payment_unavailable` when the provider can't be reached, leaving everything unchanged

Leaving the payment page without paying SHALL bring the user back to `/plus` with nothing bought.

#### Scenario: Buying a year of Plus
- **WHEN** Annika, without Plus, selects *Hanki Kotivalo Plus* on `/plus` with *Vuosi* selected and the terms accepted, and pays on the payment page
- **THEN** she lands on `/plus/ready`, she has Plus, and `/account` shows `49,00 €` a year

#### Scenario: Buying by the month
- **WHEN** Annika chooses *Kuukausi* and pays
- **THEN** she has Plus, and `/account` shows `4,90 €` a month

#### Scenario: Leaving the payment page buys nothing
- **WHEN** Annika opens the payment page and goes back without paying
- **THEN** she is on `/plus` and is on the free tier

#### Scenario: Only cards are offered
- **WHEN** Annika starts a yearly purchase
- **THEN** the request for the payment page allows cards only and hides the provider's own wallet Link

#### Scenario: A user with Plus can't start a purchase
- **WHEN** Annika has Plus granted by hand and sends the start of a purchase to the server
- **THEN** it is refused with the reason `plus_already_active`, and no payment page is opened

#### Scenario: Starting again closes the earlier payment page
- **WHEN** Annika starts a yearly purchase, goes back and starts a monthly one
- **THEN** both have the same customer, and only the monthly payment page can be paid

#### Scenario: The eleventh start in an hour is refused
- **WHEN** Annika has started 10 purchases within an hour and starts another
- **THEN** it is refused with the reason `limit_reached`

#### Scenario: The payment provider can't be reached
- **WHEN** Annika starts a purchase and the provider doesn't answer
- **THEN** it is refused with the reason `payment_unavailable`, and she is on the free tier

### Requirement: The order confirmation email
When a user's subscription starts, Kotivalo SHALL email them an order confirmation once, in the account's language. It SHALL state:
- what was bought, the price and the interval, and the date it started and next renews
- that it renews until ended, and how to end it
- the right to withdraw within 14 days with a full refund, the last day of the 14, and how to use it: in the app, or with a message to the support address, for which the withdrawal form can be used
- what Kotivalo Plus includes
- the seller's details ("The seller's details")
- that a dispute can be taken to the Consumer Disputes Board (*kuluttajariitalautakunta*), with its address `www.kuluttajariita.fi`
- a link to the terms of use
- the withdrawal form as text, with the seller, the service and the order's date filled in

A renewal SHALL NOT send it again. When sending fails, it SHALL be tried again with the provider's next delivery of the event. An event that arrives while the confirmation is still being sent SHALL be answered so that the provider delivers it again.

#### Scenario: The confirmation arrives after buying
- **WHEN** Annika, with Finnish as her language, buys a year of Plus
- **THEN** `annika@example.com` gets one email with `49,00 €`, the renewal date, how to end the subscription, and how to withdraw within 14 days

#### Scenario: The confirmation is sent once
- **WHEN** Annika's return from the payment page and two events about the same new subscription are handled
- **THEN** one confirmation is sent

#### Scenario: A failed confirmation is sent later
- **WHEN** sending the confirmation fails while an event is handled, and the provider delivers the event again
- **THEN** Annika has Plus after the first, and the confirmation is sent on the second

#### Scenario: An event during a failing send is delivered again
- **WHEN** Annika's return from the payment page is sending the confirmation, an event arrives, and the sending then fails
- **THEN** the event is answered 409, and the confirmation is sent when the provider delivers it again

#### Scenario: The confirmation has what the law asks for
- **WHEN** Annika, with Finnish as her language, buys a year of Plus on `2027-02-10`, and the seller has an address and a phone number
- **THEN** the confirmation has the seller's name, business ID, address, phone number and `tuki@kotivalo.app`, the last day to withdraw `24.2.2027`, `www.kuluttajariita.fi`, what Plus includes, and the withdrawal form with the order date `10.2.2027`
