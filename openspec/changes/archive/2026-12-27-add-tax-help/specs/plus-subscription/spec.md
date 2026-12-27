## MODIFIED Requirements

### Requirement: The purchase page
A signed-in user without Plus SHALL have a purchase page at `/plus`, the same for everyone whatever their number of flats. It SHALL show, in this order:
- the heading *Kotivalo Plus* and one line under it
- seven benefits, each a bold title with a line of explanation: no flat limit; reminders; reading receipts and charge invoices, a photo or PDF filling in an expense's amount, date and category, and a charge invoice suggesting the changes to the flat's charges, with the limit of 20 pages a day ("The daily AI allowance"); rent invoices with a reference number and a barcode; answers to one's own tax questions from the Tax Administration's guidance, with the limit of 10 questions a day ("The daily limit of tax questions"); one Plus covering all of a flat's owners, with the change history and change notifications; the statistics and 5 GB of storage
- the price as two choices: *Vuosi* 4900 cents, selected at first, with what it saves against twelve months (980 cents), and *Kuukausi* 490 cents
- that the subscription renews at the same price until it is ended, that it can be ended at any time on the account page, and that the purchase can be withdrawn within 14 days with a full refund
- the button *Hanki Kotivalo Plus*, and a link to the terms of use
- a card of its own, *Tulossa Plussaan*, with what is coming (the new tenant form filled in from the lease, and a view of their own for tenants), without dates, and a note that these aren't in use yet and that the price is based on what Plus has now

The benefits SHALL say that a reminder means a payment isn't recorded, not that it is unpaid, as Kotivalo doesn't see the bank account.

The page SHALL be reached from the *Kotivalo Plus* card of a user without Plus, and from the new flat page at the free tier's limit ("The free tier's flat limit"). A user who has Plus SHALL be sent from `/plus` to `/account`.

#### Scenario: The purchase page shows both prices
- **WHEN** Annika, without Plus and with Finnish as her language, opens `/plus`
- **THEN** the page shows *Vuosi* with `49,00 €` selected, a saving of `9,80 €`, *Kuukausi* with `4,90 €`, the renewal and withdrawal terms above the button *Hanki Kotivalo Plus*, and the card *Tulossa Plussaan* after it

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

#### Scenario: Receipt reading is a benefit, not coming
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the benefits include reading receipts and charge invoices with the limit of 20 pages a day, and the card *Tulossa Plussaan* doesn't list it

#### Scenario: Tax questions are a benefit
- **WHEN** Annika, without Plus, opens `/plus`
- **THEN** the benefits include answers to one's own tax questions from the Tax Administration's guidance, with the limit of 10 questions a day
