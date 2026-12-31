## MODIFIED Requirements

### Requirement: The Plus mark in the app
The app SHALL mark what comes with Kotivalo Plus with one Plus mark: the logo's sun under its roof with a plus in the sun, in the colours of the surface it is on in both colour schemes. The roof and the plus SHALL have a contrast of at least 3:1 against what is behind them. The mark SHALL have the accessible name *Kotivalo Plus* in the user's language where it stands alone, and SHALL be hidden from assistive technology where the word Plus is shown beside it.

The mark SHALL be shown:
- on the account page's *Kotivalo Plus* card ("The Kotivalo Plus card on the account page"): before the title *Kotivalo Plus* for a user with Plus, and on the line on what Kotivalo Plus includes for a user without it
- on the *Ilmoitukset* section's note that reminders come with Kotivalo Plus ("Turning email reminders on and off")
- on the new flat page at the free tier's limit and on the *Vain luku* band ("Read-only and covered flats in the app"), on a line saying that Kotivalo Plus has no flat limit
- on the alert of the reason `free_flat_limit`, on a line saying that Kotivalo Plus has no flat limit, and on the alert of the reason `storage_quota_full`, on a line saying how much storage Kotivalo Plus has
- on the *Plus* chip of a covered flat's card, before the word Plus, as a light chip
- on the flat details page's card saying that the change history comes with Kotivalo Plus ("The change history on a flat Plus doesn't cover")
- on the statistics page: on the introduction's line saying that the statistics come with Kotivalo Plus, and on the line naming the flats no Plus covers ("Statistics come with Kotivalo Plus")
- on the Tenancy page's card saying that the reference number and the rent invoice come with Kotivalo Plus ("Rent invoices come with Kotivalo Plus")
- on the receipt card of a new expense on a flat no Plus covers, on the line saying that Kotivalo Plus fills in the amount, the date and the category from the receipt ("Receipt reading comes with Kotivalo Plus")
- on the tax help page of a user without Plus, on the line saying that asking one's own questions comes with Kotivalo Plus ("Tax questions come with Kotivalo Plus")
- on the page of what is new, beside each entry of a feature that comes with Kotivalo Plus ("The page of what is new"), where the mark stands alone

#### Scenario: The Plus card marks Plus
- **WHEN** Annika has Plus and opens `/account`
- **THEN** the *Kotivalo Plus* card shows the Plus mark before its title

#### Scenario: The free tier's card marks what Plus includes
- **WHEN** Annika, without Plus, opens `/account`
- **THEN** the card's line on what Kotivalo Plus includes starts with the Plus mark

#### Scenario: The reminders note is marked
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no one's Plus covers, and opens `/account`
- **THEN** the *Ilmoitukset* section's note that reminders come with Kotivalo Plus starts with the Plus mark

#### Scenario: The new flat page at the limit is marked
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and opens the new flat page
- **THEN** the line saying that Kotivalo Plus has no flat limit starts with the Plus mark

#### Scenario: The read-only band is marked
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and she opens its details page
- **THEN** the *Vain luku* band has a line with the Plus mark saying that Kotivalo Plus has no flat limit

#### Scenario: A covered flat's chip carries the mark
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and Jussi, a co-owner without Plus, opens `/`
- **THEN** the card's *Plus* chip shows the Plus mark before the word Plus, and the mark has no accessible name of its own

#### Scenario: A refused restore is marked
- **WHEN** Annika, without Plus, has archived `Kuusikuja 3 B 12`, owns `Koivupolku 7 A 4`, and restores `Kuusikuja 3 B 12`
- **THEN** the alert of `free_flat_limit` has a line with the Plus mark saying that Kotivalo Plus has no flat limit

#### Scenario: A full storage alert is marked
- **WHEN** an entry's receipt is refused with the reason `storage_quota_full`
- **THEN** the alert has a line with the Plus mark saying that Kotivalo Plus has 5 GB of storage

#### Scenario: The mark is named where it stands alone
- **WHEN** Annika, using the app in Swedish, has Plus and opens `/account`
- **THEN** the mark before the card's title has the accessible name *Kotivalo Plus*

#### Scenario: The mark keeps its contrast in both schemes
- **WHEN** the mark is drawn on the page, a card, the plum header card or the dark scheme's page and cards
- **THEN** its roof and its plus each have a contrast of at least 3:1 against their background

#### Scenario: The change history card is marked
- **WHEN** Pekka, without Plus, opens the details page of `Rantatie 15 C 21`, which no one's Plus covers
- **THEN** the card saying that the change history comes with Kotivalo Plus starts with the Plus mark

#### Scenario: The statistics introduction is marked
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no Plus covers, and opens `/statistics`
- **THEN** the line saying that the statistics come with Kotivalo Plus starts with the Plus mark

#### Scenario: The rent invoice card is marked
- **WHEN** Pekka, without Plus, opens the Tenancy page of `Rantatie 15 C 21`, which no one's Plus covers, where `Liisa Niemi` lives
- **THEN** the line saying that the reference number and the rent invoice come with Kotivalo Plus starts with the Plus mark

#### Scenario: The receipt card's Plus line is marked
- **WHEN** Pekka, without Plus, opens a new expense on `Rantatie 15 C 21`, which no one's Plus covers
- **THEN** the receipt card's line saying that Kotivalo Plus fills in the details from the receipt starts with the Plus mark

#### Scenario: The tax help's Plus line is marked
- **WHEN** Pekka, without Plus, opens `/year-summary/ask`
- **THEN** the line saying that asking one's own questions comes with Kotivalo Plus starts with the Plus mark

#### Scenario: A Plus feature's entry is marked
- **WHEN** Pekka, without Plus, opens `/account/whats-new`, and an entry's feature comes with Kotivalo Plus
- **THEN** the entry shows the Plus mark with the accessible name *Kotivalo Plus*
