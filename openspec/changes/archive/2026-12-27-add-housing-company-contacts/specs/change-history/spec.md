## MODIFIED Requirements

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
- tenancies: a tenant added, the tenancy corrected, ended, its ending corrected ("Correcting an ending") or cancelled, and a tenancy removed; its rent changed, corrected or undone, a one-off rent set or removed; its occupants changed, corrected or undone; a tenant fee added, its amount set or corrected, its change undone, or the fee removed; its rent account set ("Setting a tenancy's rent account")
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

### Requirement: How a change reads
Each change SHALL show:
- what changed, by its kind, e.g. *Kirjaus lisätty* for an added entry and *Vuokranmaksu poistettu* for a deleted rent payment
- for an entry, a rent payment, a document, a tenancy and a usage charge that still exists, its current details: an entry's category and amount, a rent payment's month and amount, the year of a year's rent marked as paid, a document's title, a tenancy's tenant's name, and a usage charge's name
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
- **THEN** the change reads *Saajan tili tallennettu* with `Aino Koski` and Annika, and selecting it opens the Tenancy page

#### Scenario: A change of an ended tenancy opens its page
- **WHEN** Annika added a water fee to `Aino Koski`'s ended tenancy, and Jussi opens the details page of `Kuusikuja 3 B 12`
- **THEN** selecting the change opens `Aino Koski`'s own page

#### Scenario: A year's rent marked as paid opens the year
- **WHEN** Jussi marked the rent of 2014 as paid, and Annika opens the details page of `Kuusikuja 3 B 12`
- **THEN** the change reads *Vuokrat merkitty maksetuiksi* with `2014`, Jussi and the time, and no amount, and selecting it opens the rent payments page on 2014

#### Scenario: A change of the building info opens nothing
- **WHEN** Jussi added a contact to `Kuusikuja 3 B 12`, and Annika opens its details page
- **THEN** the change reads *Talon yhteystieto lisätty* with Jussi and the time, without the contact's name, and doesn't open anything
