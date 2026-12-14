# change-notifications Specification

## Purpose
TBD - created by archiving change add-co-owner-change-push. Update Purpose after archive.
## Requirements
### Requirement: Turning change notifications on and off
The account page's _Ilmoitukset_ section SHALL have a switch, _Ilmoita, kun joku muu muuttaa asunnon tietoja_, under the email reminders switch and above the device switch ("Turning push reminders on for a device"). It turns on or off all of the user's change notifications ("Who gets a change notification"). The switch SHALL be on for every account until the user turns it off, accounts made before this change included. Changing it SHALL be stored on the account at once, with no save button, and SHALL log `change_notifications.setting_changed` with the user id and the new value. Its help text SHALL say that the notification comes to the devices whose _Ilmoitukset tähän laitteeseen_ is on and that it shows who changed what and the flat's address, but no amounts. When none of the user's flats is covered by Plus, the switch SHALL still be shown and work, and the section's Plus note SHALL cover it ("Turning email reminders on and off").

#### Scenario: Change notifications are on for a new account
- **WHEN** Annika, who has never changed the setting, opens `/account`
- **THEN** the _Ilmoitukset_ section shows _Ilmoita, kun joku muu muuttaa asunnon tietoja_ switched on

#### Scenario: Turning change notifications off
- **WHEN** Annika switches _Ilmoita, kun joku muu muuttaa asunnon tietoja_ off and loads `/account` again
- **THEN** the switch is off, and `change_notifications.setting_changed` is logged with her user id and `false`

#### Scenario: An account made before the switch has it on
- **WHEN** Jussi's account was made before this change and he opens `/account`
- **THEN** _Ilmoita, kun joku muu muuttaa asunnon tietoja_ is on

### Requirement: Who gets a change notification
When a change to a flat is recorded in its change history ("Recording a flat's changes"), Kotivalo SHALL send a change notification to each user who, at that moment:
- has access to the flat, as an owner of any share or as a member, members with a 0 % share and without recording rights included,
- is not the person who made the change,
- has not archived the flat,
- has _Ilmoita, kun joku muu muuttaa asunnon tietoja_ on,
- has at least one device with _Ilmoitukset tähän laitteeseen_ on,
- and whose account is not deleted.

It SHALL go to every such device of theirs, within the limits of "Limits of sending a change notification". A change that is not recorded, because the flat is not covered by Plus or because recording it failed, SHALL send no notification. A former owner, who has no access to the flat, SHALL get none. The recipients SHALL be read with a fixed number of queries per change, however many people have access to the flat.

#### Scenario: A co-owner gets a notification of an entry
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi 50 % each, both have change notifications on, Annika has push on on her phone, and Jussi adds an entry to the flat
- **THEN** Annika's phone gets a change notification, and Jussi's devices get none

#### Scenario: A member with a 0 % share gets it
- **WHEN** Annika has Plus and owns `Koivupolku 7 A 4` alone, Liisa is its member with a 0 % share and without recording rights, has change notifications on and push on on her phone, and Annika records a rent payment
- **THEN** Liisa's phone gets a change notification

#### Scenario: A user with the switch off gets none
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi, has push on on her phone but has turned _Ilmoita, kun joku muu muuttaa asunnon tietoja_ off, and Jussi adds an entry
- **THEN** Annika gets no change notification

#### Scenario: A user without a push device gets none
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi, has change notifications on and no device with push on, and Jussi adds an entry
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

### Requirement: The change notification
A change notification SHALL be in the language stored on the recipient's account. Its title SHALL be the change's text as the change history shows it ("How a change reads"), e.g. _Kirjaus lisätty_, and its body SHALL be the display name of the person who made the change and the flat's street address, joined by ` · `. It SHALL show no amounts, no tenant names and no other text of the change. Selecting it SHALL open the flat's change history page ("The change history page"). A change notification SHALL NOT replace a reminder notification on the device, nor a change notification of another flat or of another person. Each change notification sent SHALL log `change_notifications.sent` with the flat's id, the change's kind, and the numbers of recipients and devices, and no names, addresses or amounts.

#### Scenario: An entry added by a co-owner
- **WHEN** Jussi, whose display name is `Jussi`, adds an expense of 12000 cents to `Koivupolku 7 A 4`, and Annika gets a change notification
- **THEN** it shows _Kirjaus lisätty_ and `Jussi · Koivupolku 7 A 4`, without the amount, and opens the change history page of `Koivupolku 7 A 4`

#### Scenario: A new tenant without the tenant's name
- **WHEN** Jussi adds the tenant Mikko Lehtinen to `Koivupolku 7 A 4`, and Annika gets a change notification
- **THEN** it shows _Vuokralainen lisätty_ and `Jussi · Koivupolku 7 A 4`, without `Mikko Lehtinen`

#### Scenario: The notification follows the recipient's language
- **WHEN** Annika's language is `sv`, Jussi's is `fi`, and Jussi adds an entry to `Koivupolku 7 A 4`
- **THEN** Annika's notification is in Swedish

#### Scenario: A reminder stays beside a change notification
- **WHEN** Annika has a rent late reminder notification on her phone and gets a change notification about `Koivupolku 7 A 4`
- **THEN** both notifications are on her phone

#### Scenario: The send is logged without personal data
- **WHEN** Jussi adds an entry to `Koivupolku 7 A 4`, and the notification goes to Annika's phone and laptop
- **THEN** `change_notifications.sent` is logged with the flat's id, `transaction.created`, 1 recipient and 2 devices, and without Jussi's name or the address

### Requirement: Grouping a person's changes into one notification
Each flat and person who made the change SHALL have one notification on a recipient's device, replacing the previous one. A change SHALL alert the recipient, with sound or vibration as the device does, when the same person recorded no other change on the same flat in the 10 minutes before it. Otherwise it SHALL update that person's notification on the flat silently, without alerting again. Its title SHALL then say the number of changes the person has made on the flat since the last change that alerted, counted from the change history, e.g. _Jussi teki 3 muutosta_, and its body SHALL be the flat's street address. A notification that has been dismissed SHALL come back with the next change.

#### Scenario: Three changes in a row
- **WHEN** Jussi adds entries to `Koivupolku 7 A 4` at `2027-01-06T10:00:00Z`, `10:04:00Z` and `10:09:00Z`
- **THEN** Annika's phone alerts once, at `10:00`, with _Kirjaus lisätty_, and after the third change shows one notification, _Jussi teki 3 muutosta_ and `Koivupolku 7 A 4`, updated without alerting

#### Scenario: A pause of more than 10 minutes alerts again
- **WHEN** Jussi adds an entry to `Koivupolku 7 A 4` at `2027-01-06T10:00:00Z` and another at `10:10:01Z`
- **THEN** the change at `10:10:01Z` alerts Annika's phone again, with _Kirjaus lisätty_ and `Jussi · Koivupolku 7 A 4`

#### Scenario: A long session alerts once
- **WHEN** Jussi records a change on `Koivupolku 7 A 4` every 5 minutes from `2027-01-06T10:00:00Z` to `10:30:00Z`
- **THEN** Annika's phone alerts only at `10:00`, and after `10:30` shows _Jussi teki 7 muutosta_

#### Scenario: Another person has a notification of their own
- **WHEN** Jussi adds an entry to `Koivupolku 7 A 4` at `2027-01-06T10:00:00Z` and Liisa records a rent payment on it at `10:02:00Z`
- **THEN** Annika's phone shows two notifications, one for Jussi's change and one for Liisa's, and both alert

#### Scenario: Another flat has a notification of its own
- **WHEN** Jussi adds an entry to `Koivupolku 7 A 4` at `2027-01-06T10:00:00Z` and to `Kuusikuja 3 B 12` at `10:02:00Z`, both shared with Annika and covered by Plus
- **THEN** Annika's phone shows a notification for each flat, and both alert

### Requirement: Limits of sending a change notification
The change notification SHALL be sent from the request that made the change: started when the change is recorded and finished after the response. The save SHALL NOT wait for it, and SHALL NOT fail when it fails. A change SHALL send at most 10 push messages, one per device, and all of a recipient's devices or none: the recipients are taken in the order they got access to the flat, and those left over get no notification of that change, logged as `change_notifications.capped` at `warn` with the flat's id and the number of users left over. A message the push service refuses as too many requests or with a server error SHALL be logged as `change_notifications.push_failed` at `warn`. A message refused as malformed or unauthorised SHALL be logged as `change_notifications.push_failed` at `error`, because it is a bug or a wrong key. A device whose push service answers that it is gone (404 or 410), or whose keys can't be encrypted for, SHALL be deleted and logged as `reminders.push_subscription_gone` with the user id, as in the push reminder run. A failure of the sending itself SHALL be logged as `change_notifications.send_failed` at `error`. A message SHALL be held by the push service for at most a day, and a newer message for the same flat and person SHALL replace one not yet delivered.

**No Playwright test:** the push services' answers, the time after the response and the cap of 10 devices aren't reachable from a browser; the browser sees only the notification, covered by "The change notification".

#### Scenario: The save doesn't wait for the notifications
- **WHEN** Jussi adds an entry to `Koivupolku 7 A 4` and the push service is slow to answer
- **THEN** Jussi's save is answered before the push messages are sent

#### Scenario: A failed push doesn't fail the save
- **WHEN** Annika's push service answers 503 to the change notification of Jussi's new entry
- **THEN** the entry is saved, Jussi sees it saved, and `change_notifications.push_failed` is logged at `warn` with Annika's user id

#### Scenario: Ten push messages a change
- **WHEN** `Koivupolku 7 A 4` is shared with 4 people besides Jussi, each with 3 devices with push on, and Jussi adds an entry
- **THEN** the first 3 people who got access to the flat get the notification on all 3 of their devices, the fourth gets none, and `change_notifications.capped` is logged with 1 user left over

#### Scenario: A gone device is deleted
- **WHEN** Annika's laptop's push service answers 410 to a change notification
- **THEN** the laptop's subscription is deleted, `reminders.push_subscription_gone` is logged with her user id, and her phone still gets the notification

