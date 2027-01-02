## ADDED Requirements

### Requirement: The terms of sale
The terms of use (`/terms`) SHALL have a section *Kotivalo Plussan myyntiehdot*, at the anchor `myyntiehdot` in every language, followed by the withdrawal instructions and the withdrawal form at the anchor `peruuttaminen`. The terms of sale SHALL state:
- the seller ("The seller's details")
- that what Kotivalo Plus includes is told on the purchase page and in the order confirmation, that Plus starts when the payment is confirmed, and that Kotivalo needs an up-to-date browser and a connection
- that the price is the one shown on the purchase page and in the order confirmation, and that the price of a paid period doesn't change; the terms SHALL NOT name an amount
- when the price of a running subscription can be raised: only when the listed costs of providing Kotivalo Plus rise (hosting, AI, email and payment services, and value added tax or another tax on the sale), by no more than the rise and at most 10 % a year; that the price is lowered when those costs fall substantially; that a change and its reason are told by email at least a month ahead and take effect at the next renewal at the earliest; and that the buyer can end the subscription before it
- that the price is paid by card in advance, that the renewal is charged to the same card, and that a failed renewal is tried again while Plus stays, until the subscription ends
- that the subscription continues until it is ended, how to end it, that Plus then stays until the end of the paid period without a refund of the unused time, and that deleting the account ends it at once
- the right to withdraw within 14 days with a full refund
- that the seller has a statutory liability for defects in the service, and what the buyer can claim
- the reasons for which Kotivalo Plus can be changed, among them lowering the daily limits of the AI features when the costs of using AI rise substantially, that a change costs the buyer nothing, and that a change that harms the use more than slightly is told by email at least 30 days ahead and lets the buyer cancel the contract within 30 days of the notice or the change, whichever is later
- that a buyer who doesn't accept a new version of the terms can cancel the contract by writing to the support address before deleting the account, and gets the refund also when the account is already deleted
- that the price of the unused time is refunded when the buyer cancels for these reasons, when Kotivalo or Kotivalo Plus is closed down, and when the operator closes the account
- where a dispute can be taken: consumer advice and the Consumer Disputes Board

The withdrawal instructions and the form SHALL follow the models of the Ministry of Justice's decree 110/2014, and the instructions SHALL name *Peruuta osto* on the account page as the way to withdraw online.

#### Scenario: Reading the terms of sale
- **WHEN** a visitor who is not signed in, with Finnish as the language, opens `/terms`
- **THEN** the page has the heading *Kotivalo Plussan myyntiehdot* with `Oskari Kosonen`, `3675431-4`, the reasons for which the price of a running subscription can be raised, and the statutory liability for defects

#### Scenario: The withdrawal form can be read before buying
- **WHEN** a visitor with Finnish as the language opens `/terms#peruuttaminen`
- **THEN** the withdrawal instructions are in view, with *Peruuta osto*, and the form *Peruuttamislomake* follows them with the seller's name and no order date

#### Scenario: The terms limit a price rise
- **WHEN** a visitor with Finnish as the language opens `/terms#myyntiehdot`
- **THEN** the terms of sale say that a rise is at most 10 % a year, is told by email at least a month ahead, and that the buyer can end the subscription before it

#### Scenario: The terms of sale in Swedish
- **WHEN** a visitor whose language is `sv` opens `/terms#myyntiehdot`
- **THEN** the terms of sale are in Swedish

#### Scenario: The terms name no amount
- **WHEN** the terms of use are read in Finnish, Swedish and English
- **THEN** none of them has the price of a year or a month

## MODIFIED Requirements

### Requirement: Where Kotivalo Plus is sold
Two settings of the deployment SHALL decide what is possible:
- `PAYMENTS` picks the payment provider: `stripe` (staging, in Stripe's test mode), `fake` (local runs and tests, no network) or `off` (no provider).
- `PLUS_SALES` says whether new purchases can be started: `open` or `closed`.

Buying Kotivalo Plus SHALL be possible only when `PLUS_SALES` is `open` and `PAYMENTS` isn't `off`. In production `PLUS_SALES` SHALL be `open`. It can be `open` only while the terms of use have the terms of sale ("The terms of sale"), the privacy notice names Stripe, the seller's address and phone number are given ("The seller's details"), and the provider's secrets and product are set.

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

#### Scenario: Selling is open in production
- **WHEN** the production settings are read
- **THEN** `PAYMENTS` is `stripe`, `PLUS_SALES` is `open`, and the check of the settings finds nothing missing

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
- that the subscription renews until it is ended, that a change of its price is told by email at least a month ahead, that it can be ended at any time on the account page, and that the purchase can be withdrawn within 14 days with a full refund
- how it is paid: by card, also with Apple Pay or Google Pay, on the payment provider's page, and that Kotivalo doesn't see the card's details
- a checkbox for having read and accepting the terms of use, not ticked at first, with a link to them
- that the terms of use have the terms of sale, the withdrawal instructions and the withdrawal form, with a link to `/terms#myyntiehdot`, and that the statutory liability for defects applies to Kotivalo Plus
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

#### Scenario: The purchase page tells how a price change is told
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the page says above the button that a change of the price is told by email at least a month ahead, and doesn't say that the subscription renews at the same price

#### Scenario: The purchase page leads to the terms of sale
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus` and selects the link to the terms of sale
- **THEN** `/terms` opens at the heading *Kotivalo Plussan myyntiehdot*, and its back link returns to `/plus`

#### Scenario: The liability for defects is told before the order
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus`
- **THEN** the page says above the button *Hanki Kotivalo Plus* that the statutory liability for defects (*lakisääteinen virhevastuu*) applies to Kotivalo Plus

### Requirement: The order confirmation email
When a user's subscription starts, Kotivalo SHALL email them an order confirmation once, in the account's language. It SHALL state:
- what was bought, the price and the interval, and the date it started and next renews
- that it renews until ended, that a change of its price is told by email at least a month ahead, and how to end it
- the right to withdraw within 14 days with a full refund, the last day of the 14, and how to use it: in the app, or with a message to the support address, for which the withdrawal form can be used
- what Kotivalo Plus includes
- the seller's details ("The seller's details")
- that a dispute can be taken to the Consumer Disputes Board (*kuluttajariitalautakunta*), with its address `www.kuluttajariita.fi`
- the terms of sale and the withdrawal instructions as text, the same as on `/terms` in the account's language when the email is made ("The terms of sale")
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

#### Scenario: No promise of an unchanging price
- **WHEN** the order confirmation is made in Finnish
- **THEN** it says that a change of the price is told by email at least a month ahead, and doesn't say that the subscription renews at the same price

#### Scenario: The confirmation has the terms of sale as text
- **WHEN** Annika, with Finnish as her language, buys a year of Plus
- **THEN** the confirmation has, as text and not only as a link, *Kotivalo Plussan myyntiehdot* with the statutory liability for defects, and the withdrawal instructions, with the same words as `/terms`

#### Scenario: The confirmation has one withdrawal form
- **WHEN** the order confirmation of a purchase made on `2027-02-10` is made in Finnish
- **THEN** it has the withdrawal form once, with the order date `10.2.2027`

### Requirement: The seller's details
The purchase page and the order confirmation SHALL name the seller of Kotivalo Plus: the name `Oskari Kosonen`, the business ID `3675431-4`, the postal address, the phone number, and the support address in the reader's language. With them both SHALL say that a dispute can be taken to the Consumer Disputes Board (*kuluttajariitalautakunta*), with its address `www.kuluttajariita.fi`. The terms of sale SHALL name the same seller ("The terms of sale"). The address and the phone number SHALL come from the deployment's settings, and production's SHALL NOT be in the public repository. An address or a phone number that hasn't been given SHALL be left out, without an empty line or a placeholder; selling can't open in production then ("Where Kotivalo Plus is sold").

#### Scenario: The purchase page names the seller
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus`
- **THEN** the page names `Oskari Kosonen`, `3675431-4` and `tuki@kotivalo.app` as the seller, and says that a dispute can be taken to the Consumer Disputes Board at `www.kuluttajariita.fi`

#### Scenario: The seller's address and phone number are shown
- **WHEN** the seller has the address `Esimerkkikatu 1, 00100 Helsinki` and the phone number `+358 40 000 0000`, and the purchase page is shown
- **THEN** both are on the page with the name and the business ID

#### Scenario: A missing phone number leaves no gap
- **WHEN** the seller has no phone number, and the order confirmation is made
- **THEN** the confirmation has no line or label for a phone number

#### Scenario: The seller's address and phone number aren't in the repository
- **WHEN** production's settings in the repository are read
- **THEN** they have no address and no phone number of the seller, only the names of the two secrets that hold them
