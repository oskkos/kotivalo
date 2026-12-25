## MODIFIED Requirements

### Requirement: The Kotivalo Plus card on the account page
The account page ("The account page") SHALL show a *Kotivalo Plus* card below the profile, following the plum *Tilaus* card of the canvas's Account sketch:
- With Plus, the card SHALL show *Kotivalo Plus* and what it includes: no flat limit, 5 GB of storage, reminders by email and as notifications ("Turning email reminders on and off", "Turning push reminders on for a device"), the change history of the flats it covers ("The latest changes on the flat details page"), their statistics ("Statistics come with Kotivalo Plus"), reading receipts into their entries and charge invoices into their charges ("Receipt reading comes with Kotivalo Plus", "Charge invoice reading comes with Kotivalo Plus"), the reference numbers and rent invoices of their tenancies ("Rent invoices come with Kotivalo Plus"), and notifications of the others' changes to them ("Who gets a change notification").
- Without Plus, the card SHALL show *Ilmaisversio*, its limits (one flat, 100 MB), the number of the user's counted flats against the limit ("The free tier's flat limit"), and that Kotivalo Plus has no flat limit, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices and change notifications.
- Both SHALL show how much of the quota is used, counted as in "Storage quota by plan".

Where Plus is sold ("Where Kotivalo Plus is sold"), the card of a user without Plus SHALL have the button *Hanki Kotivalo Plus*, which opens the purchase page ("The purchase page"). The card of a user with a paid subscription SHALL show it as in "Managing the subscription".

#### Scenario: A free user sees the free tier and their use
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, has uploaded receipts of 31 457 280 bytes and documents of 12 582 912 bytes, and opens `/account`
- **THEN** the card shows *Ilmaisversio*, 1 of 1 flat, that 42 MB of 100 MB is used, and that Kotivalo Plus includes reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices and change notifications

#### Scenario: A Plus user sees Plus
- **WHEN** Annika has Plus, has uploaded 1 073 741 824 bytes, and opens `/account`
- **THEN** the card shows *Kotivalo Plus*, no flat limit, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, change notifications, and that 1 GB of 5 GB is used

#### Scenario: Being over the limit shows on the card
- **WHEN** Annika, without Plus, has three counted flats and opens `/account`
- **THEN** the card shows 3 of 1 flat

#### Scenario: A free user can buy Plus from the card
- **WHEN** Annika, without Plus, opens `/account` where Plus is sold
- **THEN** the card has the button *Hanki Kotivalo Plus*
