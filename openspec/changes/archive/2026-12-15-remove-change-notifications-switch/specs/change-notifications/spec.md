## MODIFIED Requirements

### Requirement: Who gets a change notification
When a change to a flat is recorded in its change history ("Recording a flat's changes"), Kotivalo SHALL send a change notification to each user who, at that moment:
- has access to the flat, as an owner of any share or as a member, members with a 0 % share and without recording rights included,
- is not the person who made the change,
- has not archived the flat,
- has at least one device with _Ilmoitukset tähän laitteeseen_ on ("Turning push reminders on for a device"),
- and whose account is not deleted.

No other setting SHALL decide it. It SHALL go to every such device of theirs, within the limits of "Limits of sending a change notification". A change that is not recorded, because the flat is not covered by Plus or because recording it failed, SHALL send no notification. A former owner, who has no access to the flat, SHALL get none. The recipients SHALL be read with a fixed number of queries per change, however many people have access to the flat.

#### Scenario: A co-owner gets a notification of an entry
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi 50 % each, Annika has push on on her phone, and Jussi adds an entry to the flat
- **THEN** Annika's phone gets a change notification, and Jussi's devices get none

#### Scenario: A member with a 0 % share gets it
- **WHEN** Annika has Plus and owns `Koivupolku 7 A 4` alone, Liisa is its member with a 0 % share and without recording rights, has push on on her phone, and Annika records a rent payment
- **THEN** Liisa's phone gets a change notification

#### Scenario: A user without a push device gets none
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi, has no device with push on, and Jussi adds an entry
- **THEN** no change notification is sent

#### Scenario: A flat Plus doesn't cover sends none
- **WHEN** neither Annika nor Jussi has Plus, they own `Rantatie 15 C 21` together, Annika has push on on her phone, and Jussi records a rent payment on it
- **THEN** no change is recorded and Annika gets no change notification

#### Scenario: A user who archived the flat gets none
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi and Liisa, has archived it, and Jussi adds an entry
- **THEN** Liisa gets a change notification and Annika gets none

#### Scenario: Every device of a recipient gets it
- **WHEN** Annika has push on on her phone and her laptop, and Jussi adds an entry to `Koivupolku 7 A 4`, which Annika's Plus covers
- **THEN** both her phone and her laptop get the change notification

#### Scenario: A former owner gets none
- **WHEN** Pekka owned `Koivupolku 7 A 4` until `2026-12-31` and no longer has access to it, has push on on his phone, and on `2027-01-06` Jussi adds an entry to it
- **THEN** Pekka gets no change notification

#### Scenario: A failed record sends no notification
- **WHEN** recording Jussi's new entry on `Koivupolku 7 A 4` in the change history fails
- **THEN** the entry is saved and Annika gets no change notification

## REMOVED Requirements

### Requirement: Turning change notifications on and off
**Reason**: The switch did nothing without a device whose _Ilmoitukset tähän laitteeseen_ is on, and it let a user leave out change notifications but not push reminders. The device switch is now the one choice for both (#246).
**Migration**: "Turning push reminders on for a device" covers turning change notifications on and off. The stored choice is no longer read: a user who had turned the switch off gets change notifications on the devices where push is on. The column `user.change_notifications` is dropped in a later change.
