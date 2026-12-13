## MODIFIED Requirements

### Requirement: Recording a flat's changes
When someone changes a flat's shared data, Kotivalo SHALL record the change with the flat, the person who made it, the kind of change, the id of what it changed and the time. It SHALL NOT store amounts, names, addresses or other text of the change.

A change SHALL be recorded only when the flat is covered by Plus at that moment ("Flats covered by Plus"). A change on a flat no one's Plus covers SHALL NOT be recorded, not even for later.

The changes recorded SHALL be every change to the flat's shared data:
- entries: added, corrected and deleted
- rent payments: recorded and deleted
- deposit returns: recorded, corrected and deleted
- documents: added, corrected and deleted
- the maintenance charge and each financing charge: an amount set, corrected or undone, a one-off month set or removed, a financing charge added, renamed or removed, and the financing charge treatment set or undone
- tenancies: a tenant added, the tenancy corrected, ended, its ending cancelled, and a tenancy removed; its rent changed, corrected or undone, a one-off rent set or removed; its occupants changed, corrected or undone; a tenant fee added, its amount set or corrected, its change undone, or the fee removed
- usage charges: added, an amount set or corrected, a change undone, or the charge removed
- the flat: added, and its details corrected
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
