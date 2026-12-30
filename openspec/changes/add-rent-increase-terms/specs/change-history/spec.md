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
