# plus-subscription Specification

## Purpose
Buying Kotivalo Plus by the year or the month, managing and ending the subscription, and withdrawing from the purchase within 14 days for a full refund. The payment provider takes the payment and keeps the card details; Plus follows the subscription as the provider reports it. Selling is open in production, with the terms of sale as part of the terms of use.
## Requirements
### Requirement: Where Kotivalo Plus is sold
Two settings of the deployment SHALL decide what is possible:
- `PAYMENTS` picks the payment provider: `stripe` (production, and staging in Stripe's test mode), `fake` (local runs and tests, no network) or `off` (no provider).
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

### Requirement: Plus follows the paid subscription
A user SHALL have Plus while their subscription at the provider is active or its renewal payment is being retried. Plus SHALL end when the subscription has ended, or when the provider has given up on the payment. A first payment that hasn't succeeded SHALL NOT give Plus.

The status SHALL be read from the provider, never from what the browser says or from an event's own content:
- when an event about the customer arrives at `POST /api/stripe/webhook`
- when the user returns from the payment page or from managing the subscription

An event SHALL be accepted only with a valid signature that is at most 5 minutes old; any other SHALL be answered 400 and change nothing. Events SHALL have the same result in any order and when repeated, and an older reading of the status SHALL NOT replace a newer one. When the status can't be read or saved, the webhook SHALL answer 500 so that the provider sends the event again. An event about a customer Kotivalo doesn't know SHALL be answered 200 and change nothing.

A subscription's end SHALL NOT remove Plus granted by hand.

**No Playwright test:** the events come from the payment provider's servers; Workers tests sign them as the provider does, and the browser tests of "Paying for Kotivalo Plus" and "Managing the subscription" cover the returns.

#### Scenario: A paid subscription gives Plus
- **WHEN** Annika's subscription is active at the provider and a signed event about it arrives
- **THEN** Annika has Plus on her next request

#### Scenario: Plus stays while the payment is retried
- **WHEN** Annika's renewal payment fails, the subscription is past due, and an event arrives
- **THEN** Annika still has Plus

#### Scenario: Plus ends when the retries run out
- **WHEN** the provider ends Annika's subscription after the last retry and an event arrives
- **THEN** Annika is on the free tier on her next request, and none of her data is deleted

#### Scenario: An unfinished first payment gives no Plus
- **WHEN** Annika's first payment needs a confirmation she hasn't given and the subscription is incomplete
- **THEN** Annika is on the free tier

#### Scenario: Events in the wrong order
- **WHEN** Annika's subscription has ended, and the event of its end arrives before the event of its last renewal
- **THEN** Annika is on the free tier after both

#### Scenario: An older reading doesn't replace a newer one
- **WHEN** a reading started at 12:00:00 is saved after a reading started at 12:00:01
- **THEN** the status of 12:00:01 stays

#### Scenario: A wrong signature is refused
- **WHEN** an event signed with another secret arrives
- **THEN** it is answered 400, and nothing changes

#### Scenario: An old signature is refused
- **WHEN** an event arrives with a valid signature made 6 minutes ago
- **THEN** it is answered 400, and nothing changes

#### Scenario: A failed reading is tried again
- **WHEN** a signed event arrives and the provider can't be reached to read the status
- **THEN** the webhook answers 500, and Annika's Plus is unchanged

#### Scenario: Plus granted by hand outlives the subscription
- **WHEN** Annika's subscription ends and an operator has granted her Plus by hand
- **THEN** Annika still has Plus

### Requirement: The page after buying
After paying, the user SHALL land on `/plus/ready`, headed *Kotivalo Plus on käytössäsi*, with:
- *Ota vielä käyttöön*: what needs the user, each with a link to where it is done: the account for rent invoices (when the user owns a flat with a current tenancy that has none) and notifications on this device
- *Toimii jo*: what works without doing anything: reminders by email, the statistics, the change history and no flat limit, with links to the statistics and to adding a flat
- the button *Valmis*, which opens the flats list

While the payment is still being confirmed, the page SHALL say so instead and offer checking again. A user without Plus and without such a payment SHALL be sent to `/plus`.

#### Scenario: What to turn on after buying
- **WHEN** Annika has just bought Plus and owns `Kuusikuja 3 B 12`, where `Aino Koski` lives and no rent account is set
- **THEN** `/plus/ready` lists the rent account with a link to the Tenancy page of `Kuusikuja 3 B 12`, notifications on this device, and under *Toimii jo* the statistics

#### Scenario: Nothing to set up for rent invoices
- **WHEN** Annika has just bought Plus and has no flats
- **THEN** `/plus/ready` doesn't list the rent account, and links to adding a flat

#### Scenario: The payment is still being confirmed
- **WHEN** Annika returns from the payment page and her subscription is incomplete
- **THEN** the page says that the payment is being confirmed, and doesn't say that Plus is in use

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

### Requirement: Managing the subscription
For a user with a paid subscription, the *Kotivalo Plus* card on the account page SHALL show the price and the interval, and one of:
- the date it next renews
- the date it ends, when the user has ended it: Plus stays until then
- that the last payment failed and the card needs updating

*Hallitse tilausta* SHALL open the provider's own page in the user's language, for the payment card, the receipts and ending the subscription at the end of the paid period. *Päätä tilaus* SHALL open the provider's page for only ending it, which sends the user back to `/account` once the subscription is ended; the card of a subscription that has been ended SHALL NOT have it. Returning from either page, also with the browser's back button, SHALL show the current state; when the state can't be read, the card SHALL say that its details may be out of date and that the changes made at the provider are in effect. A user whose Plus was granted by hand SHALL see neither a price nor *Hallitse tilausta*. A user SHALL only ever get the management page of their own subscription.

#### Scenario: The card shows the renewal date
- **WHEN** Annika bought a year of Plus on `2027-01-10` and opens `/account`
- **THEN** the card shows `49,00 €` a year and that it renews on `10.1.2028`

#### Scenario: Ending the subscription keeps Plus until the period ends
- **WHEN** Annika selects *Päätä tilaus* and confirms it on the provider's page
- **THEN** she is back on `/account`, the card shows the date Plus ends, and she still has Plus

#### Scenario: Going back with the browser shows the current state
- **WHEN** Annika selects *Hallitse tilausta*, ends the subscription there and comes back with the browser's back button
- **THEN** the card shows the date Plus ends

#### Scenario: The state can't be read after returning
- **WHEN** Annika ends the subscription on the provider's page and returns while the provider can't be reached
- **THEN** the card says that its details may be out of date, and reloading the page reads the state again

#### Scenario: A failed payment is shown
- **WHEN** Annika's renewal payment has failed and she opens `/account`
- **THEN** the card says that the payment failed and offers *Hallitse tilausta*, and she still has Plus

#### Scenario: Plus granted by hand has nothing to manage
- **WHEN** Annika has Plus granted by hand and opens `/account`
- **THEN** the card shows *Kotivalo Plus* without a price and without *Hallitse tilausta*

### Requirement: Withdrawing from the purchase
A user who has bought Plus SHALL be able to withdraw from the purchase in the app, without giving a reason, and get back everything they paid for that subscription. The right lasts 14 days from the day after the purchase. The function SHALL stay available through the 18th day after the purchase, in Finland's time, so that a last day on a weekend or a holiday is covered. A renewal SHALL NOT start a new period; a new subscription bought after the earlier one ended SHALL.

While it is available, the *Kotivalo Plus* card SHALL have the link *Peruuta osto*, which opens `/plus/withdraw`. The page SHALL:
- show the purchase (Kotivalo Plus, the interval, the price, the date), the user's name, which can be edited, and the address the confirmation goes to
- say that Plus ends at once, that the whole price is refunded to the card, and what happens to the flats over the free tier's limit
- have the button *Vahvista peruutus*, which sends the notice, and *Palaa*, which changes nothing

Sending the notice SHALL record it with its time first, then refund the payment, end the subscription and Plus at once, and email a confirmation with the content of the withdrawal and the date and time it was sent. When the provider can't be reached or the payment can't be refunded, the notice SHALL stay recorded and confirmed, the user SHALL be told that the refund follows, and the failure SHALL raise an alert to the operator. Sending it again SHALL NOT refund twice.

After the function has closed, `/plus/withdraw` SHALL send the user to `/account`, and a notice sent to the server SHALL be refused with the reason `withdrawal_closed`.

#### Scenario: Withdrawing refunds and ends Plus
- **WHEN** Annika bought a year of Plus today, opens *Peruuta osto* on `/account` and selects *Vahvista peruutus*
- **THEN** `4900` cents are refunded, she is on the free tier, and `annika@example.com` gets a confirmation with the purchase and the date and time of the withdrawal

#### Scenario: Going back withdraws nothing
- **WHEN** Annika opens `/plus/withdraw` and selects *Palaa*
- **THEN** she is on `/account`, still has Plus, and nothing is refunded

#### Scenario: The last day of the withdrawal function
- **WHEN** Annika bought Plus on `2027-01-10` and sends the notice on `2027-01-28` at 23:30 in Finland
- **THEN** it is accepted

#### Scenario: The withdrawal function has closed
- **WHEN** Annika bought Plus on `2027-01-10` and sends the notice on `2027-01-29` at 00:30 in Finland
- **THEN** it is refused with the reason `withdrawal_closed`, and nothing is refunded

#### Scenario: A renewal can't be withdrawn from
- **WHEN** Annika's monthly subscription started on `2027-01-10` and renewed on `2027-02-10`, and she opens `/account` on `2027-02-11`
- **THEN** the card has no *Peruuta osto*

#### Scenario: The refund fails at first
- **WHEN** Annika sends the notice and the provider can't be reached
- **THEN** the notice is stored with its time, the confirmation is sent, she is told that the refund follows, and `plus.withdrawal_refund_failed` is logged as an error

#### Scenario: Withdrawing twice refunds once
- **WHEN** Annika's notice is sent twice at the same time
- **THEN** `4900` cents are refunded once

### Requirement: The subscription ends with the account
Deleting the account SHALL end the user's subscription at the provider at once, before anything is deleted, and SHALL remove its stored data. For a user with a paid subscription, `/account/delete` SHALL say that the subscription ends at once without a refund of the time left, and, while withdrawing is possible, link to it. When the provider can't be reached, the deletion SHALL be refused with the reason `payment_unavailable`, and nothing SHALL be deleted.

#### Scenario: The deletion page tells about the subscription
- **WHEN** Annika bought Plus today and opens `/account/delete`
- **THEN** the page says that the subscription ends at once without a refund, and links to `/plus/withdraw`

#### Scenario: Deleting the account ends the subscription
- **WHEN** Annika has a paid subscription and deletes her account
- **THEN** the subscription has ended at the provider, and no customer or subscription id is stored for her

#### Scenario: The account stays when the subscription can't be ended
- **WHEN** Annika deletes her account and the provider can't be reached
- **THEN** it is refused with the reason `payment_unavailable`, and her account, flats and subscription are unchanged

### Requirement: The payment provider has the current email address
When a user with a customer at the provider changes the account's email address ("Confirming the new email address"), the customer's address SHALL be changed too, so that receipts and notices of a failed payment reach them. A failure SHALL be logged and SHALL NOT undo the change of the account's address.

**No Playwright test:** the address at the provider isn't visible in the app; Workers tests cover it.

#### Scenario: The address changes at the provider
- **WHEN** Annika has a paid subscription and changes her address to `annika.uusi@example.com`
- **THEN** her customer at the provider has the address `annika.uusi@example.com`

#### Scenario: The account's change stays when the provider fails
- **WHEN** Annika changes her address and the provider can't be reached
- **THEN** her account has the new address, and `plus.customer_email_failed` is logged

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

