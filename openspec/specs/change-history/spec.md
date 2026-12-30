# change-history Specification

## Purpose
TBD - created by archiving change add-flat-change-history. Update Purpose after archive.
## Requirements
### Requirement: Recording a flat's changes
When someone changes a flat's shared data, Kotivalo SHALL record the change with the flat, the person who made it, the kind of change, the id of what it changed and the time. It SHALL NOT store amounts, names, addresses or other text of the change.

A change SHALL be recorded only when the flat is covered by Plus at that moment ("Flats covered by Plus"). A change on a flat no one's Plus covers SHALL NOT be recorded, not even for later.

The changes recorded SHALL be every change to the flat's shared data:
- entries: added, corrected and deleted
- rent payments: recorded and deleted, and a year's rent marked as paid ("Marking a year's rent as paid"), which is one change however many payments it records
- deposit returns: recorded, corrected and deleted
- documents: added, corrected and deleted
- charge invoices: a charge invoice's suggested changes accepted ("Accepting a charge invoice's changes"), which is one change however many charges it changes, with the document as its record
- the maintenance charge and each financing charge: an amount set, corrected or undone, a one-off month set or removed, a financing charge added, renamed or removed, and the financing charge treatment set or undone
- tenancies: a tenant added, the tenancy corrected, ended, its ending corrected ("Correcting an ending") or cancelled, and a tenancy removed; its rent changed, corrected or undone, a one-off rent set or removed; its occupants changed, corrected or undone; a tenant fee added, its amount set or corrected, its change undone, or the fee removed; its rent account set ("Setting a tenancy's rent account"); its contract marked made ("Marking a tenancy's contract made"), while a contract made or not made in the correction form is a correction of the tenancy; its rent increase terms added, edited or removed ("Setting rent increase terms")
- usage charges: added, an amount set or corrected, a change undone, a one-off month set or removed, or the charge removed
- the flat: added, and its details corrected
- the building info: a contact added, changed or removed, and the notes changed ("Notes about the building"), which is one change however many notes it changes
- ownership: shares changed, a change undone, and the first date corrected
- members: an invitation accepted, a member removed, a member leaving the flat, and a member's recording rights granted or revoked

A user's own choices about a flat (archiving it, restoring it, choosing the active flat on the free tier) and the flat's deletion SHALL NOT be recorded as its changes.

The change SHALL be recorded after it succeeded, and SHALL NOT be undone when recording it fails: the failure SHALL be logged as `change_history.record_failed` at `warn`, and the save SHALL succeed as without the record.

#### Scenario: A change on a covered flat is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12` with Jussi 50 % each, and on `2027-01-15T12:30:00Z` Jussi adds an entry of 12000 cents to it
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Jussi as the person, the kind `transaction.created`, the entry's id and `2027-01-15T12:30:00Z`, and without the amount

#### Scenario: A change on a flat Plus doesn't cover is not recorded
- **WHEN** Pekka, without Plus, owns `Rantatie 15 C 21` alone and adds an entry to it
- **THEN** no change is recorded for `Rantatie 15 C 21`

#### Scenario: Changes before Plus are not shown later
- **WHEN** Pekka adds an entry to `Rantatie 15 C 21` on `2027-01-10`, gets Plus on `2027-01-12` and adds another entry on `2027-01-13`
- **THEN** the change history of `Rantatie 15 C 21` has only the change of `2027-01-13`

#### Scenario: Every flat change is recorded
- **WHEN** the server code logs a change of a flat's data at `info`
- **THEN** it records the change through the same helper, or the event is listed as not a change of the flat with a reason

#### Scenario: Granting recording rights is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and grants Jussi, its member, recording rights
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `sharing.recording_granted` and Jussi's user id, and it opens the Ownership and sharing page

#### Scenario: Archiving is not a change of the flat
- **WHEN** Jussi archives `Kuusikuja 3 B 12`, which Annika's Plus covers, and restores it
- **THEN** no change is recorded for `Kuusikuja 3 B 12`

#### Scenario: A failed record doesn't fail the save
- **WHEN** recording Jussi's new entry on `Kuusikuja 3 B 12` fails
- **THEN** the entry is saved, Jussi sees it saved, and `change_history.record_failed` is logged at `warn` with the flat's id and the kind

#### Scenario: Setting a rent account is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and sets the rent account of `Aino Koski`'s tenancy
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `tenancy.rent_account_set` and the tenancy's id, and without the account number or the holder's name

#### Scenario: A corrected ending is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and corrects the last rent day of `Aino Koski`'s ended tenancy
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `tenancy.ending_corrected` and the tenancy's id, and without the dates

#### Scenario: Marking a contract made is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and marks the contract of `Sara Niemi`'s tenancy made
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `tenancy.contract_made` and the tenancy's id, and without the date; it reads *Sopimus merkitty tehdyksi* with `Sara Niemi` and opens her tenancy's page

#### Scenario: A one-off usage charge is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and sets a one-off amount for March 2026 of its water usage charge with the note `Hyvitys`
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `usage_charge.exception_set` and the usage charge's id, and without the amount or the note

#### Scenario: Marking a year's rent as paid is one change
- **WHEN** Annika marks the 12 months of 2014 as paid on `Kuusikuja 3 B 12`, which her Plus covers
- **THEN** one change is recorded for the flat, not twelve

#### Scenario: Accepting a charge invoice is one change
- **WHEN** Annika accepts a charge invoice's suggestion of three new amounts and a new usage charge on `Koivupolku 7 A 4`, which her Plus covers
- **THEN** one change is recorded for the flat with the kind `charge_invoice.accepted` and the document's id, not four

#### Scenario: A changed contact is recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and changes the on-call number of its maintenance company
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person and the kind `building_info.contact_changed`, and without the name or the number

#### Scenario: Rent increase terms are recorded
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12`, and adds rent increase terms to `Aino Koski`'s tenancy
- **THEN** a change is recorded for `Kuusikuja 3 B 12` with Annika as the person, the kind `rent_increase.terms_added` and the tenancy's id, and without the terms; it reads *Korotusehto lisätty* with `Aino` and opens her tenancy's page

### Requirement: The latest changes on the flat details page
On a flat Plus covers, the flat details page ("The flat details page") SHALL show the section *Viimeisimmät muutokset* below *Dokumentit*, to everyone with access to the flat, members with a 0 % share included. It SHALL show the five latest changes ("Recording a flat's changes"), newest first, each as in "How a change reads", and *Näytä kaikki* opening the change history page ("The change history page"). When the flat has no changes in the last 90 days, it SHALL say so.

Everyone with access SHALL see the same changes, their own included.

#### Scenario: The five latest changes
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, seven changes were made to it in the last 90 days, and Jussi opens its details page
- **THEN** *Viimeisimmät muutokset* shows the five newest of them, newest first, and *Näytä kaikki*

#### Scenario: A member sees the changes
- **WHEN** Liisa is a member of `Kuusikuja 3 B 12` with a 0 % share, and Jussi recorded a rent payment on it today
- **THEN** Liisa's details page of `Kuusikuja 3 B 12` shows Jussi's rent payment under *Viimeisimmät muutokset*

#### Scenario: Own changes are shown as Sinä
- **WHEN** Annika added an entry to `Kuusikuja 3 B 12` and Jussi corrected the flat's details, and Annika opens its details page
- **THEN** the entry's change shows *Sinä* as the person and the flat's correction shows Jussi

#### Scenario: No changes yet
- **WHEN** Annika's Plus covers `Koivupolku 7 A 4`, and no change was made to it in the last 90 days
- **THEN** *Viimeisimmät muutokset* says that there are no changes yet

### Requirement: How a change reads
Each change SHALL show:
- what changed, by its kind, e.g. *Kirjaus lisätty* for an added entry and *Vuokranmaksu poistettu* for a deleted rent payment
- for an entry, a rent payment, a document, a tenancy and a usage charge that still exists, its current details: an entry's category and amount, a rent payment's month and amount, the year of a year's rent marked as paid, a document's title, a tenancy's tenants' first names ("How a tenancy's tenants are named"), and a usage charge's name
- the person who made it by display name, *Sinä* for the viewer, and *Poistettu käyttäjä* for a deleted account ("A deleted user appears as Poistettu käyttäjä")
- the day and the time in Finland

A change SHALL open the page of what it changed while that still exists: the entry's details, the month's payments, the rent payments page of the year for a year's rent marked as paid, the document's details, the tenancy's page ("The page of another tenancy"), the deposit return, the usage charge, the charge amounts page, or the Ownership and sharing page. A change of the flat's own details or of its building info SHALL NOT open a page, as both are shown on the details page. A change whose record was deleted since SHALL show only its kind, the person and the time, and SHALL NOT open anything. The record of a year's rent marked as paid SHALL be the payment of its oldest month: the change shows the year while that payment exists.

The details SHALL be read from the data when the change is shown, so a change shows the record as it is now, not as it was.

#### Scenario: An added entry reads with its current details
- **WHEN** Jussi added an entry *Vesimaksu* of 4500 cents to `Kuusikuja 3 B 12` on `2027-01-15T12:30:00Z`, and Annika opens its details page
- **THEN** the change reads *Kirjaus lisätty*, *Vesimaksu*, `45,00 €`, Jussi and `15.1.2027 klo 14.30`, and selecting it opens the entry's details

#### Scenario: A deleted entry shows only its kind
- **WHEN** Jussi added an entry to `Kuusikuja 3 B 12` and Annika deleted it later
- **THEN** the change of the addition reads *Kirjaus lisätty* with Jussi and the time, without the entry's details, and doesn't open anything, and the deletion reads *Kirjaus poistettu* with *Sinä*

#### Scenario: A corrected entry shows its current amount
- **WHEN** Jussi added an entry of 4500 cents and corrected it later to 5400 cents
- **THEN** both changes show `54,00 €`

#### Scenario: A deleted account's change
- **WHEN** Jussi recorded a rent payment on `Kuusikuja 3 B 12` and deleted his account later
- **THEN** the change shows *Poistettu käyttäjä* as the person

#### Scenario: A rent payment opens its month
- **WHEN** Jussi recorded a payment for November 2026 in `Aino Koski`'s tenancy
- **THEN** the change reads *Vuokranmaksu merkitty* with *Marraskuu 2026*, and selecting it opens November 2026's payments page of `Aino Koski`'s tenancy

#### Scenario: A set rent account reads with the tenant
- **WHEN** Annika set the rent account of `Aino Koski`'s tenancy, and Jussi opens the details page of `Kuusikuja 3 B 12`
- **THEN** the change reads *Saajan tili tallennettu* with `Aino` and Annika, and selecting it opens the Tenancy page

#### Scenario: A change of an ended tenancy opens its page
- **WHEN** Annika added a water fee to `Aino Koski`'s ended tenancy, and Jussi opens the details page of `Kuusikuja 3 B 12`
- **THEN** selecting the change opens `Aino Koski`'s own page

#### Scenario: A year's rent marked as paid opens the year
- **WHEN** Jussi marked the rent of 2014 as paid, and Annika opens the details page of `Kuusikuja 3 B 12`
- **THEN** the change reads *Vuokrat merkitty maksetuiksi* with `2014`, Jussi and the time, and no amount, and selecting it opens the rent payments page on 2014

#### Scenario: A change of the building info opens nothing
- **WHEN** Jussi added a contact to `Kuusikuja 3 B 12`, and Annika opens its details page
- **THEN** the change reads *Talon yhteystieto lisätty* with Jussi and the time, without the contact's name, and doesn't open anything

#### Scenario: A change of a tenancy with two tenants
- **WHEN** Annika corrected the tenancy of `Aino Koski` and `Mikko Lehtinen`, and Jussi, whose language is Finnish, opens the change history
- **THEN** the change is listed once, with `Aino ja Mikko`

### Requirement: The change history page
The change history page, *Muutoshistoria*, SHALL list a flat's changes of the last 90 days ("The change history is kept 90 days"), newest first, each as in "How a change reads": the 50 newest, and *Näytä lisää* loading the next 50 while there are more. Its back link SHALL return to the flat details page. Everyone with access to the flat SHALL be able to open it while Plus covers the flat. A user without access, or on a flat Plus doesn't cover, SHALL see that the page was not found.

#### Scenario: The whole history
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, it has 60 changes in the last 90 days, and Jussi selects *Näytä kaikki*
- **THEN** *Muutoshistoria* shows the 50 newest, newest first, and *Näytä lisää* shows the other 10 and no longer shows

#### Scenario: A user without access
- **WHEN** Pekka, who has no access to `Kuusikuja 3 B 12`, opens its change history page
- **THEN** he sees that the page was not found

### Requirement: The change history on a flat Plus doesn't cover
On a flat no one's Plus covers, the flat details page SHALL show in place of *Viimeisimmät muutokset* a card with the Plus mark saying that the change history comes with Kotivalo Plus when an owner of the flat has it. It SHALL NOT show changes recorded while Plus covered the flat; they SHALL show again if Plus covers the flat again within the 90 days.

#### Scenario: A flat Plus doesn't cover
- **WHEN** Pekka, without Plus, opens the details page of `Rantatie 15 C 21`, which no one's Plus covers
- **THEN** the page shows the card with the Plus mark saying that the change history comes with Kotivalo Plus, and no changes

#### Scenario: Plus ends
- **WHEN** Annika's Plus covered `Kuusikuja 3 B 12` while Jussi added an entry, and her Plus ends
- **THEN** the details page shows the Plus card in place of the changes, and Jussi's change shows again when Annika gets Plus back within 90 days of it

### Requirement: The change history is kept 90 days
Once a day, the scheduled job of "Sign-in data is kept only as long as it is needed" SHALL delete every change recorded more than 90 days before the run, and SHALL count them in `privacy.expired_data_deleted`. A flat's changes SHALL be deleted with the flat ("Deleting a flat"). A deleted account's changes SHALL stay in the flats they were made in ("The deleted account is anonymised").

**No Playwright test:** the deletion runs on a schedule, not from a page; the 90-day boundary is checked in Vitest, and the page's limit to 90 days in "The change history page".

#### Scenario: Changes older than 90 days are deleted
- **WHEN** at `2027-04-20T03:00:00Z` the job runs, and `Kuusikuja 3 B 12` has a change recorded at `2027-01-19T12:00:00Z` and one at `2027-01-20T12:00:00Z`
- **THEN** the change of `2027-01-19` is deleted, the change of `2027-01-20` stays, and `privacy.expired_data_deleted` counts one change

#### Scenario: A deleted flat's changes go with it
- **WHEN** Annika deletes `Koivupolku 7 A 4`, which has changes
- **THEN** no change of `Koivupolku 7 A 4` remains

