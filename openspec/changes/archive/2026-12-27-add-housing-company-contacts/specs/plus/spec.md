## MODIFIED Requirements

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
