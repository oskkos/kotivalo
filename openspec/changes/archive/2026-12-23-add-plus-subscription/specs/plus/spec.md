## MODIFIED Requirements

### Requirement: Holding Kotivalo Plus
A user SHALL either have Kotivalo Plus or be on the free tier (*Ilmaisversio*). Plus SHALL come from a paid subscription ("Plus follows the paid subscription") or from an operator, who grants and removes it by hand, one row per user in the database (README, "Granting Plus by hand"). Plus SHALL take effect on the user's next request, without signing in again. Deleting the account ("Deleting one's account") SHALL end the user's Plus.

**No Playwright test:** Plus granted by hand is set in the database by an operator; Workers tests cover the status, the browser tests of "Flats covered by Plus" and "The Kotivalo Plus card on the account page" grant it through the test hook, and those of "Paying for Kotivalo Plus" buy it.

#### Scenario: A granted user has Plus
- **WHEN** an operator grants Plus to Annika
- **THEN** Annika has Plus on her next request

#### Scenario: A user without a grant is on the free tier
- **WHEN** Jussi has never been granted Plus
- **THEN** Jussi is on the free tier

#### Scenario: Removing the grant ends Plus
- **WHEN** Annika has Plus and an operator removes it
- **THEN** Annika is on the free tier on her next request

#### Scenario: Deleting the account ends Plus
- **WHEN** Annika has Plus and deletes her account
- **THEN** no Plus is left for her user id

### Requirement: The Kotivalo Plus card on the account page
The account page ("The account page") SHALL show a *Kotivalo Plus* card below the profile, following the plum *Tilaus* card of the canvas's Account sketch:
- With Plus, the card SHALL show *Kotivalo Plus* and what it includes: no flat limit, 5 GB of storage, reminders by email and as notifications ("Turning email reminders on and off", "Turning push reminders on for a device"), the change history of the flats it covers ("The latest changes on the flat details page"), their statistics ("Statistics come with Kotivalo Plus"), the reference numbers and rent invoices of their tenancies ("Rent invoices come with Kotivalo Plus"), and notifications of the others' changes to them ("Who gets a change notification").
- Without Plus, the card SHALL show *Ilmaisversio*, its limits (one flat, 100 MB), the number of the user's counted flats against the limit ("The free tier's flat limit"), and that Kotivalo Plus has no flat limit, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, rent invoices and change notifications.
- Both SHALL show how much of the quota is used, counted as in "Storage quota by plan".

Where Plus is sold ("Where Kotivalo Plus is sold"), the card of a user without Plus SHALL have the button *Hanki Kotivalo Plus*, which opens the purchase page ("The purchase page"). The card of a user with a paid subscription SHALL show it as in "Managing the subscription".

#### Scenario: A free user sees the free tier and their use
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, has uploaded receipts of 31 457 280 bytes and documents of 12 582 912 bytes, and opens `/account`
- **THEN** the card shows *Ilmaisversio*, 1 of 1 flat, that 42 MB of 100 MB is used, and that Kotivalo Plus includes reminders by email and as notifications, the change history, the statistics, rent invoices and change notifications

#### Scenario: A Plus user sees Plus
- **WHEN** Annika has Plus, has uploaded 1 073 741 824 bytes, and opens `/account`
- **THEN** the card shows *Kotivalo Plus*, no flat limit, reminders by email and as notifications, the change history, the statistics, rent invoices, change notifications, and that 1 GB of 5 GB is used

#### Scenario: Being over the limit shows on the card
- **WHEN** Annika, without Plus, has three counted flats and opens `/account`
- **THEN** the card shows 3 of 1 flat

#### Scenario: A free user can buy Plus from the card
- **WHEN** Annika, without Plus, opens `/account` where Plus is sold
- **THEN** the card has the button *Hanki Kotivalo Plus*
