# plus Specification

## Purpose
Kotivalo Plus and the free tier: holding Plus, which covers every flat its holder owns; without Plus, recording on one counted flat (the free tier's flat limit) while the other counted flats are read-only, choosing the active flat, what a read-only flat allows and how read-only and covered flats are shown, the storage quota by plan, and the Kotivalo Plus card on the account page. Plus is granted by hand until payments land (#185); email reminders, which come with Plus, are in reminders.

## Requirements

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

### Requirement: Flats covered by Plus
Plus SHALL cover every flat its holder owns, that is, every flat in which the holder has a share above 0 % (an owner, "Roles follow the current shares"). Everyone with access to a covered flat SHALL get its Plus features there, owners and members alike. A covered flat SHALL NOT count toward anyone's limit ("The free tier's flat limit"). Coverage SHALL follow the current shares and the holder's Plus. It SHALL end when the holder's share drops to 0 %, the holder loses access, or their Plus ends.

#### Scenario: A co-owner's Plus covers the flat
- **WHEN** Annika has Plus, Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, and Jussi, without Plus, owns `Rantatie 12 C 30` alone
- **THEN** `Kuusikuja 3 B 12` is covered, Jussi can log an entry on both flats, and only `Rantatie 12 C 30` counts toward Jussi's limit

#### Scenario: A 0 % share doesn't cover
- **WHEN** Annika has Plus and is a member of `Hallilantie 12 B 8`, which Jussi, without Plus, owns alone
- **THEN** `Hallilantie 12 B 8` is not covered and counts toward Jussi's limit

#### Scenario: Coverage ends with the holder's share
- **WHEN** Annika has Plus and records Annika 0 % and Jussi 100 % for `Kuusikuja 3 B 12`
- **THEN** `Kuusikuja 3 B 12` is no longer covered and counts toward Jussi's limit

#### Scenario: Coverage ends with the holder's Plus
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, which she owns with Jussi, and her Plus ends
- **THEN** `Kuusikuja 3 B 12` counts toward the limits of both Annika and Jussi

### Requirement: The free tier's flat limit
A user without Plus SHALL be able to record on one flat. The flats that count toward the limit SHALL be those the user owns with a share above 0 % and hasn't archived ("Archiving a flat"), and that no Plus covers ("Flats covered by Plus"). Flats with 0 % access SHALL NOT count.

Adding a flat SHALL be refused with the reason `free_flat_limit` when the user has no Plus and already has as many counted flats as the limit. Nothing SHALL be saved. For such a user, the new flat page SHALL show an explanation instead of the form, with a link back to the flats list. The explanation SHALL say:
- the free tier records on one flat
- archived flats and flats that Plus covers don't count
- Kotivalo Plus has no flat limit

A user with Plus SHALL have no limit but the one in "Limiting the number of flats".

#### Scenario: A second flat is refused on the free tier
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and sends a new flat `Kuusikuja 3 B 12` to the server
- **THEN** it is refused with the reason `free_flat_limit`, and she still has one flat

#### Scenario: The new flat page explains the limit
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and opens the new flat page
- **THEN** the page explains the free tier's limit and shows no form

#### Scenario: An archived flat doesn't count
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, has archived it, and adds `Kuusikuja 3 B 12`
- **THEN** `Kuusikuja 3 B 12` is saved

#### Scenario: A covered flat doesn't count
- **WHEN** Annika, without Plus, owns `Kuusikuja 3 B 12` with Jussi, whose Plus covers it, and adds `Koivupolku 7 A 4`
- **THEN** `Koivupolku 7 A 4` is saved

#### Scenario: A 0 % share doesn't count
- **WHEN** Annika, without Plus, is only a member of `Hallilantie 12 B 8` and adds `Koivupolku 7 A 4`
- **THEN** `Koivupolku 7 A 4` is saved

#### Scenario: Plus has no flat limit
- **WHEN** Annika has Plus, owns three flats and adds a fourth
- **THEN** the fourth flat is saved

### Requirement: Flats over the free tier's limit
A user without Plus SHALL be over the limit when they have more counted flats than the limit ("The free tier's flat limit"). This can happen when their Plus ends, when a co-owner's Plus stops covering a flat, or when another owner gives them a share.

A counted flat SHALL be kept active when the user added it, restored it ("Restoring an archived flat") or chose it ("Choosing the active flat"):
- When as many counted flats as the limit, or fewer but at least one, are kept active, those flats SHALL stay active. The user's other counted flats SHALL be read-only for them ("What a read-only flat allows").
- When none of the counted flats is kept active, or more than the limit are, the user SHALL have to choose. Until then, every counted flat SHALL be read-only for them.
- A user at or under the limit SHALL be able to record on every counted flat, whether kept active or not.

Read-only SHALL apply to that user only: a co-owner records on the same flat by their own plan. Nothing SHALL be deleted.

**No Playwright test:** the states come from Plus ending and from other owners' changes; Workers tests cover each, and the browser tests of "Choosing the active flat" and "Read-only and covered flats in the app" show them.

#### Scenario: Plus ends with three flats
- **WHEN** Annika added `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 12 C 30` while she had Plus, and her Plus ends
- **THEN** all three flats are read-only for her, and she has to choose the active flat

#### Scenario: A share in a second flat keeps the first one active
- **WHEN** Annika, without Plus, added `Koivupolku 7 A 4`, and Jussi, without Plus, records Annika 50 % and Jussi 50 % for `Kuusikuja 3 B 12`, his only flat
- **THEN** `Koivupolku 7 A 4` stays active for Annika, `Kuusikuja 3 B 12` is read-only for her, and Jussi can still record on `Kuusikuja 3 B 12`

#### Scenario: A co-owner's Plus ending makes the flat read-only
- **WHEN** Jussi, without Plus, added `Rantatie 12 C 30` and owns `Kuusikuja 3 B 12` with Annika, and Annika's Plus, which covered it, ends
- **THEN** `Rantatie 12 C 30` stays active for Jussi, and `Kuusikuja 3 B 12` is read-only for him

#### Scenario: At the limit no choice is needed
- **WHEN** Annika, without Plus, owns only `Kuusikuja 3 B 12`, in which Jussi gave her a share, and she never kept it active
- **THEN** Annika can record on `Kuusikuja 3 B 12`

#### Scenario: Two flats kept active ask for a choice
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12`, both kept active since before the free tier's limit
- **THEN** both flats are read-only for her, and she has to choose the active flat

### Requirement: Choosing the active flat
When the user has to choose ("Flats over the free tier's limit"), the flats list SHALL show the card *Valitse aktiivinen asunto* above the flats. The card SHALL say:
- the free tier records on one flat
- the other flats stay readable
- the choice can't be changed later

The card SHALL open a dialog that lists the counted flats by street address. Choosing one and confirming SHALL keep it active and make the user's other counted flats read-only for them. The user SHALL stay on `/` with a notice naming the flat. *Peru* SHALL change nothing.

While the choice is open, the read-only band on a counted flat's details page SHALL offer *Valitse aktiiviseksi*. It SHALL open the same dialog with that flat selected.

Once made, the choice SHALL NOT be offered again until the user has to choose again: the active flat is archived, the user's share in it ends, Plus covers it, or Plus ends after the user added flats under it. A choice sent while the choice is closed, or for a flat that doesn't count, SHALL be refused with the reason `active_flat_choice_closed`, and nothing SHALL change.

#### Scenario: Choosing the flat that stays active
- **WHEN** Annika has to choose among `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 12 C 30`, opens *Valitse aktiivinen asunto*, selects `Kuusikuja 3 B 12` and confirms
- **THEN** she stays on `/` with a notice naming `Kuusikuja 3 B 12`, the card is gone, `Kuusikuja 3 B 12` has no *Vain luku* chip, and the other two have one

#### Scenario: Choosing from the details page
- **WHEN** Annika has to choose and selects *Valitse aktiiviseksi* in the band of `Rantatie 12 C 30`'s details page
- **THEN** the dialog opens with `Rantatie 12 C 30` selected

#### Scenario: Cancelling the choice changes nothing
- **WHEN** Annika opens the dialog, selects `Kuusikuja 3 B 12` and then *Peru*
- **THEN** the card is still shown and every counted flat is still read-only for her

#### Scenario: The choice can't be changed
- **WHEN** Annika has chosen `Kuusikuja 3 B 12` and sends choosing `Koivupolku 7 A 4` to the server
- **THEN** it is refused with the reason `active_flat_choice_closed`, `Kuusikuja 3 B 12` stays active, and the details page of `Koivupolku 7 A 4` offers no *Valitse aktiiviseksi*

#### Scenario: Archiving the active flat opens the choice again
- **WHEN** Annika has chosen `Kuusikuja 3 B 12` among three flats and archives it
- **THEN** the flats list asks her to choose between `Koivupolku 7 A 4` and `Rantatie 12 C 30`

### Requirement: What a read-only flat allows
On a flat that is read-only for a user, the user SHALL NOT be able to record. Each of the following SHALL be refused with the reason `flat_read_only`, and nothing SHALL change:
- adding, changing, undoing, ending, correcting or deleting tenancies, tenants, occupants, tenant fees and rent
- one-off months
- rent payments and deposit returns
- charges, financing charges and their treatment
- usage charges
- entries and receipts
- documents

The user SHALL still be able to:
- see all of the flat's data
- open and download its receipts and documents
- get its form 7H figures and the year summary PDF ("The year summary page")
- download it in the data export ("Downloading one's data")
- edit the flat's details ("Editing a flat") and its building info ("Who may see and change the building info")
- archive it, and delete it for good ("Deleting a flat")
- change its ownership ("Changing a flat's ownership")
- share it (openspec: sharing)

A user without Plus SHALL NOT be able to record on a flat they have archived unless Plus covers it. With Plus, an archived flat SHALL stay open for recording.

#### Scenario: Each kind of recording is refused
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, and she sends to the server a new entry, a rent payment, a new tenant, a rent change, a charge change, a usage charge, a document and a deposit return for it
- **THEN** each is refused with the reason `flat_read_only`, and nothing is stored

#### Scenario: A read-only flat's data stays readable
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and has an entry with a receipt and a document
- **THEN** she can open the entry and its receipt, download the document, see `Koivupolku 7 A 4` in her year summary, and find it in her data export

#### Scenario: Ownership can be changed on a read-only flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and she records Annika 0 % and Jussi 100 % from `2026-12-01`
- **THEN** the change is saved

#### Scenario: A read-only flat's details can be edited
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and she changes its floor area to `49`
- **THEN** the change is saved

#### Scenario: An archived flat is read-only on the free tier
- **WHEN** Annika, without Plus, has archived `Rantatie 12 C 30`, which no Plus covers, and sends a new entry for it
- **THEN** it is refused with the reason `flat_read_only`

#### Scenario: An archived flat stays open with Plus
- **WHEN** Annika has Plus, has archived `Rantatie 12 C 30`, and sends a new entry for it
- **THEN** the entry is saved

### Requirement: Read-only and covered flats in the app
The flats list SHALL mark cards with chips:
- *Vain luku* on a flat the user can't record on: a flat that is read-only for them ("Flats over the free tier's limit"), a flat they are a member of without recording rights ("Granting recording rights to a member"), and a flat they are a member of with recording rights that none of its owners can record on ("Recording on a flat shared with a member")
- *Plus* on a flat that Plus covers, for a user without Plus of their own (a Plus holder's flats are all covered, so the chip would say nothing)

A flat SHALL show at most one chip; *Vain luku* SHALL win. The archived section's cards ("Archived flats on the flats list") SHALL show neither chip.

The details page of a flat the user can't record on SHALL start with a band *Vain luku* that says why:
- read-only by the user's own plan: that the free tier records on one flat and that the flat's data stays readable, with *Valitse aktiiviseksi* while the choice is open ("Choosing the active flat")
- a member without recording rights: that they can see the flat's data and that an owner can give them recording rights on the Ownership and sharing page
- a member with recording rights whose owners can't record on the flat: that the flat is read-only for its owners on the free tier, so recording is closed for the member too

On an archived flat that is read-only by the user's own plan, the archived band SHALL say that archived flats are read-only on the free tier, instead of a second band.

Wherever another spec shows an owner an action that records the flat's data (the blocked list in "What a read-only flat allows"), a user who can't record on the flat SHALL NOT see it. Examples: *Merkitse maksetuksi*, *Lisää dokumentti*, End tenancy and Add tenant in the menu, and the add, change, undo and delete actions on the flat's pages. A page whose add button is left out SHALL say that the flat is read-only in its place, or, for a member without recording rights, the note of "What a member with recording rights may do". The actions that stay allowed SHALL stay visible.

#### Scenario: A read-only flat's card is marked
- **WHEN** Annika has chosen `Kuusikuja 3 B 12`, `Koivupolku 7 A 4` is read-only for her, and she opens `/`
- **THEN** the card of `Koivupolku 7 A 4` shows *Vain luku*, and the card of `Kuusikuja 3 B 12` doesn't

#### Scenario: A covered flat's card shows Plus
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and Jussi, a co-owner without Plus, opens `/`
- **THEN** the card of `Kuusikuja 3 B 12` shows *Plus* for Jussi, and not for Annika

#### Scenario: A member's flat without the right is marked read-only
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and Liisa, its member without recording rights and without Plus, opens `/`
- **THEN** the card of `Kuusikuja 3 B 12` shows *Vain luku* and no *Plus*

#### Scenario: A member with the right sees no read-only chip
- **WHEN** Annika, without Plus, owns only `Koivupolku 7 A 4`, and Jussi, its member with recording rights, opens `/`
- **THEN** the card of `Koivupolku 7 A 4` shows no *Vain luku*

#### Scenario: The details page of a read-only flat
- **WHEN** `Koivupolku 7 A 4`, with a current tenancy, is read-only for Annika, and she opens its details page
- **THEN** the page starts with the band *Vain luku*, shows no *Merkitse maksetuksi* and no *Lisää dokumentti*, and the menu has no End tenancy and no Add tenant but has Edit flat, Ownership and sharing, *Arkistoi asunto* and *Poista asunto*

#### Scenario: The band for a member without recording rights
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, opens its details page
- **THEN** the page starts with the band *Vain luku*, which says that an owner can give her recording rights, and shows no *Merkitse maksetuksi*

#### Scenario: The band when the owners can't record
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, its only owner, and Jussi, its member with recording rights, opens its details page
- **THEN** the page starts with the band *Vain luku*, which says that the flat is read-only for its owners, and shows no *Lisää dokumentti*

#### Scenario: The entries page of a read-only flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and she opens its Entries page
- **THEN** its entries are listed, and in place of the add button the page says that the flat is read-only

#### Scenario: A co-owner who can record sees the actions
- **WHEN** `Kuusikuja 3 B 12` is read-only for Annika and active for Jussi, and Jussi opens its details page
- **THEN** Jussi sees no band and sees *Merkitse maksetuksi*

### Requirement: Storage quota by plan
Receipts and documents SHALL share a storage quota:
- 100 MB (104 857 600 bytes) on the free tier
- 5 GB (5 368 709 120 bytes) with Plus
- no limit on the number of files

A file SHALL count toward a quota by the flat it belongs to:
- A file on a flat that Plus covers ("Flats covered by Plus") SHALL count toward every Plus holder covering it, whoever uploaded it.
- A file on any other flat SHALL count toward the user who uploaded it.

The quota SHALL be checked before a file is stored, and again in the write, from the sizes recorded in the database. A file that would take a quota it counts toward over its limit SHALL be refused with the reason `storage_quota_full`, and nothing SHALL be stored. For a receipt, the user SHALL still be able to save the entry without it. A user over the quota, for example after their Plus ends, SHALL keep every file, and only new files SHALL be refused.

**No Playwright test:** reaching the quota needs 100 MB of files; Workers tests cover the check with recorded sizes, and a component test shows the message.

#### Scenario: A receipt over the free quota is refused
- **WHEN** Annika, without Plus, has uploaded 104 400 000 bytes of receipts to her own flat, and sends a new entry with a 500 000-byte receipt
- **THEN** it is refused with the reason `storage_quota_full`, and neither the entry nor a file is stored

#### Scenario: Receipts and documents count together
- **WHEN** Annika, without Plus, has uploaded 60 000 000 bytes of receipts and 44 400 000 bytes of documents, and adds a 500 000-byte document
- **THEN** it is refused with the reason `storage_quota_full`, and neither a document nor a file is stored

#### Scenario: Plus holds 5 GB
- **WHEN** Annika has Plus and has uploaded 1 000 000 000 bytes, and attaches a 500 000-byte receipt
- **THEN** the receipt is stored

#### Scenario: The number of files has no limit
- **WHEN** Annika, without Plus, has uploaded 1 500 receipts of 10 000 bytes each, and attaches another
- **THEN** the receipt is stored

#### Scenario: A file on a covered flat counts toward the Plus holder
- **WHEN** Jussi, without Plus, has uploaded 104 400 000 bytes to his own flat, and attaches a 2 000 000-byte receipt to an entry of `Kuusikuja 3 B 12`, which Annika's Plus covers
- **THEN** the receipt is stored, it counts toward Annika's quota, and Jussi's use stays 104 400 000 bytes

#### Scenario: A flat covered twice counts toward both holders
- **WHEN** Annika and Jussi both have Plus and own `Kuusikuja 3 B 12`, and Jussi uploads a 2 000 000-byte document to it
- **THEN** it counts toward both Annika's and Jussi's quotas

#### Scenario: Another uploader's files on an uncovered flat don't count
- **WHEN** neither Annika nor Jussi has Plus, Jussi has uploaded 104 400 000 bytes to `Kuusikuja 3 B 12`, which they own together, and Annika, who has uploaded none, attaches a 500 000-byte receipt there
- **THEN** the receipt is stored

#### Scenario: Files over the quota after Plus ends are kept
- **WHEN** Annika's files take 300 000 000 bytes and her Plus ends
- **THEN** she can still download every file, and a new 500 000-byte receipt is refused with the reason `storage_quota_full`

### Requirement: The Kotivalo Plus card on the account page
The account page ("The account page") SHALL show a *Kotivalo Plus* card below the profile, following the plum *Tilaus* card of the canvas's Account sketch:
- With Plus, the card SHALL show *Kotivalo Plus* and what it includes: no flat limit, 5 GB of storage, reminders by email and as notifications ("Turning email reminders on and off", "Turning push reminders on for a device"), the change history of the flats it covers ("The latest changes on the flat details page"), their statistics ("Statistics come with Kotivalo Plus"), reading receipts into their entries and charge invoices into their charges ("Receipt reading comes with Kotivalo Plus", "Charge invoice reading comes with Kotivalo Plus"), the reference numbers and rent invoices of their tenancies ("Rent invoices come with Kotivalo Plus"), questions on taxation ("Tax questions come with Kotivalo Plus"), and notifications of the others' changes to them ("Who gets a change notification").
- Without Plus, the card SHALL show *Ilmaisversio*, its limits (one flat, 100 MB), the number of the user's counted flats against the limit ("The free tier's flat limit"), and that Kotivalo Plus has no flat limit, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and change notifications.
- Both SHALL show how much of the quota is used, counted as in "Storage quota by plan".

Where Plus is sold ("Where Kotivalo Plus is sold"), the card of a user without Plus SHALL have the button *Hanki Kotivalo Plus*, which opens the purchase page ("The purchase page"). The card of a user with a paid subscription SHALL show it as in "Managing the subscription".

#### Scenario: A free user sees the free tier and their use
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, has uploaded receipts of 31 457 280 bytes and documents of 12 582 912 bytes, and opens `/account`
- **THEN** the card shows *Ilmaisversio*, 1 of 1 flat, that 42 MB of 100 MB is used, and that Kotivalo Plus includes reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and change notifications

#### Scenario: A Plus user sees Plus
- **WHEN** Annika has Plus, has uploaded 1 073 741 824 bytes, and opens `/account`
- **THEN** the card shows *Kotivalo Plus*, no flat limit, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions, change notifications, and that 1 GB of 5 GB is used

#### Scenario: Being over the limit shows on the card
- **WHEN** Annika, without Plus, has three counted flats and opens `/account`
- **THEN** the card shows 3 of 1 flat

#### Scenario: A free user can buy Plus from the card
- **WHEN** Annika, without Plus, opens `/account` where Plus is sold
- **THEN** the card has the button *Hanki Kotivalo Plus*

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

### Requirement: Recording on a flat shared with a member
A member with recording rights ("Granting recording rights to a member") SHALL be able to record on the flat when at least one of its owners can record on it: Plus covers the flat ("Flats covered by Plus"), or an owner without Plus has it active ("Flats over the free tier's limit"). When no owner can record on it, the flat SHALL be read-only for the member too, and their recording SHALL be refused with the reason `flat_read_only` ("What a read-only flat allows").

The member's own Plus SHALL NOT make the flat recordable, as Plus covers only flats its holder owns. The flat SHALL NOT count toward the member's limit ("The free tier's flat limit"), and the member's archiving it SHALL NOT change whether they can record on it.

A member without recording rights SHALL NOT be able to record, and their recording SHALL be refused with the reason `sharing_owner_only` as before.

**No Playwright test:** the states come from other users' plans and shares; Workers tests cover each against the one table of plan cases, and the browser tests of "What a member with recording rights may do" and "Read-only and covered flats in the app" show them.

#### Scenario: A member records on a covered flat
- **WHEN** Annika has Plus and owns `Kuusikuja 3 B 12` alone, Jussi, without Plus, is its member with recording rights, and he sends a new entry for it
- **THEN** the entry is saved

#### Scenario: A member records on the owner's active flat
- **WHEN** Annika, without Plus, owns only `Koivupolku 7 A 4`, Jussi is its member with recording rights, and he sends a new entry for it
- **THEN** the entry is saved

#### Scenario: A flat read-only for its owner is read-only for the member
- **WHEN** Annika, without Plus, has chosen `Kuusikuja 3 B 12` as her active flat, `Koivupolku 7 A 4`, which she owns alone, is read-only for her, and Jussi, its member with recording rights, sends a new entry for `Koivupolku 7 A 4`
- **THEN** it is refused with the reason `flat_read_only`, and nothing is stored

#### Scenario: The member's own Plus doesn't open the flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, its only owner, and Jussi, its member with recording rights, has Plus and sends a new entry for it
- **THEN** it is refused with the reason `flat_read_only`

#### Scenario: One owner who can record is enough
- **WHEN** Annika and Pekka, neither with Plus, own `Koivupolku 7 A 4` with 50 % each, it is read-only for Annika and active for Pekka, and Jussi, its member with recording rights, sends a new entry for it
- **THEN** the entry is saved

#### Scenario: The flat doesn't count toward the member's limit
- **WHEN** Jussi, without Plus, owns `Rantatie 12 C 30` alone and is a member with recording rights of `Koivupolku 7 A 4`, which Annika, without Plus, owns alone and has active
- **THEN** Jussi can record on both flats, and only `Rantatie 12 C 30` counts toward his limit

#### Scenario: A member without the right is refused
- **WHEN** Annika has Plus and owns `Kuusikuja 3 B 12`, and Liisa, its member without recording rights, sends a new entry for it
- **THEN** it is refused with the reason `sharing_owner_only`

### Requirement: Plus granted for a limited time
Plus granted by hand ("Holding Kotivalo Plus") SHALL be able to have an end, a point in time. The daily cleanup ("Sign-in data is kept only as long as it is needed") SHALL remove a grant whose end has passed, and the user SHALL then be on the free tier. Until that run the user SHALL have Plus, so a grant lasts at least until its end and at most a day longer. The end SHALL NOT delete anything the user has recorded or uploaded.

The cleanup SHALL NOT remove a grant whose end is still ahead, a grant without an end, or Plus from a paid subscription. It SHALL log the number of grants it removed as `plus` in `privacy.expired_data_deleted`.

When a paid subscription gives Plus to a user whose grant has an end ("Plus follows the paid subscription"), the paid Plus SHALL replace the grant, so that the grant's end doesn't remove it. A grant without an end SHALL stay as it is.

The user's data export SHALL have the date the grant ends.

**No Playwright test:** the grant is made in the database by an operator and ends in a scheduled job, neither of them in a page; Workers tests cover it.

#### Scenario: A grant ends in the first cleanup after its end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the daily cleanup runs at `2027-02-11T03:00:00Z`
- **THEN** Annika is on the free tier on her next request, her flats and entries are unchanged, and `privacy.expired_data_deleted` is logged with `plus` 1

#### Scenario: A grant whose end is ahead stays
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the daily cleanup runs at `2027-02-10T03:00:00Z`
- **THEN** Annika still has Plus

#### Scenario: A grant without an end stays
- **WHEN** Annika's Plus was granted at `2026-12-01T10:00:00Z` without an end, and the daily cleanup runs at `2027-12-01T03:00:00Z`
- **THEN** Annika still has Plus

#### Scenario: Paid Plus replaces a grant with an end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, a reading of her active subscription is saved at `2027-02-01T09:00:00Z`, and the daily cleanup runs at `2027-02-11T03:00:00Z`
- **THEN** Annika still has Plus, from the paid subscription

#### Scenario: The data export has the end of the grant
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z` and she exports her data
- **THEN** the account's file says that she has Plus and that it ends on `2027-02-10`

### Requirement: Granting Plus with a command
An operator SHALL be able to grant Plus for a limited time in production with `pnpm plus:grant <email> [days]`. The days SHALL be a whole number from 1 to 365, 30 when not given, and the end SHALL be that many times 24 hours from the moment of the run.

- A user without Plus SHALL get a grant with that end.
- A user whose Plus was granted by hand, with an end or without, SHALL get the new end in its place.
- Plus from a paid subscription SHALL stay unchanged, and so SHALL a grant of a user who has a paid subscription that gives Plus.

The address SHALL be matched without regard to letter case. The command SHALL print the date Plus ends, in Finland's time, when it granted Plus. When it changed nothing, because no account has the address or its user pays for Plus, it SHALL say so and fail. Missing or malformed arguments SHALL be refused before anything is sent to the database, and a failed run SHALL print the reason and fail.

**No Playwright test:** it is an operator's command line script; Vitest covers its arguments and output, and a Workers test runs its statement against a migrated database.

#### Scenario: A grant for 30 days by default
- **WHEN** Annika is on the free tier, and the operator runs `pnpm plus:grant annika@example.com` at `2027-01-11T12:00:00Z`
- **THEN** Annika has Plus with the end `2027-02-10T12:00:00Z`, and the command prints `2027-02-10`

#### Scenario: A grant for a given number of days
- **WHEN** the operator runs `pnpm plus:grant Annika@Example.com 14` at `2027-01-11T12:00:00Z`
- **THEN** Annika, whose address is `annika@example.com`, has Plus with the end `2027-01-25T12:00:00Z`

#### Scenario: Granting again moves the end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the operator runs `pnpm plus:grant annika@example.com 30` at `2027-02-01T12:00:00Z`
- **THEN** her grant ends at `2027-03-03T12:00:00Z`

#### Scenario: A grant without an end gets one
- **WHEN** Annika's Plus was granted by hand without an end, and the operator runs `pnpm plus:grant annika@example.com` at `2027-01-11T12:00:00Z`
- **THEN** her grant ends at `2027-02-10T12:00:00Z`

#### Scenario: Paid Plus is not changed by the command
- **WHEN** Annika has Plus from a paid subscription, and the operator runs `pnpm plus:grant annika@example.com`
- **THEN** her Plus is still from the paid subscription without an end, and the command says that nothing was granted and fails

#### Scenario: A grant without an end stays for a user who pays
- **WHEN** Annika's Plus was granted by hand without an end, she also has a paid subscription that gives Plus, and the operator runs `pnpm plus:grant annika@example.com`
- **THEN** her grant still has no end, and the command says that nothing was granted and fails

#### Scenario: An address without an account
- **WHEN** no account has the address `liisa@example.com`, and the operator runs `pnpm plus:grant liisa@example.com`
- **THEN** no one gets Plus, and the command says that nothing was granted and fails

#### Scenario: Malformed arguments are refused
- **WHEN** the operator runs the command without an address, with `annika`, or with the days `0`, `366` or `1.5`
- **THEN** it prints how to use it and fails, and nothing is sent to the database
