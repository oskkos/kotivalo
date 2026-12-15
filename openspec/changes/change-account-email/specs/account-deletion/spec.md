## MODIFIED Requirements

### Requirement: The deleted account is anonymised
Deleting the account SHALL erase the user's name and email address and mark the account deleted, and SHALL remove:
- every session, so the user is signed out on every device
- the user's sign-in, deletion and email change codes, also a code sent to a new address they haven't taken into use ("Confirming the new email address")
- their access to every flat
- the invitations they sent
- the pending invitations to their email address
- the record of reminders sent to them ("The record of sent reminders")
- the push subscriptions of their devices ("Turning push reminders on for a device")

The records that stay in other people's flats SHALL keep pointing to the deleted account: ownership periods, entries, receipts, documents, tenancies, rent payments, deposit returns and the changes they made ("Recording a flat's changes"). A deleted account SHALL NOT get a session. Signing in later with the same email address SHALL create a new, empty account, which SHALL have none of the deleted account's flats.

#### Scenario: Every device is signed out
- **WHEN** Annika is signed in on two devices and deletes her account on one
- **THEN** the other device's next page load sends her to `/sign-in`

#### Scenario: The same address starts a new account
- **WHEN** Annika has deleted her account and signs in again with `annika@example.com`
- **THEN** she is asked for a display name and has no flats, and Jussi's `Kuusikuja 3 B 12` still shows the deleted account's periods as _Poistettu käyttäjä_, not as Annika

#### Scenario: Invitations go with the account
- **WHEN** Annika has invited `liisa@example.com` to `Kuusikuja 3 B 12`, Jussi has invited `annika@example.com` to `Koivupolku 7 A 4`, and Annika deletes her account
- **THEN** Liisa has no invitation from Annika, and Jussi's Sharing page shows no pending invitation to `annika@example.com`

#### Scenario: The erased account keeps no name or address
- **WHEN** Annika deletes her account
- **THEN** the stored account has no name, no email address that could receive mail, no sessions and no sign-in codes, and is marked deleted

#### Scenario: The record of sent reminders goes with the account
- **WHEN** Annika was sent a rent late reminder about `Kuusikuja 3 B 12`, which Jussi also owns, and deletes her account
- **THEN** no record of a reminder sent to her remains, and Jussi's records stay

#### Scenario: The push subscriptions go with the account
- **WHEN** Annika has push reminders on on her phone and her laptop, Jussi on his phone, and Annika deletes her account
- **THEN** no push subscription of Annika's remains, and Jussi's stays

#### Scenario: The deleted account's changes stay
- **WHEN** Annika added an entry to `Kuusikuja 3 B 12`, which Jussi owns with her and his Plus covers, and Annika deletes her account
- **THEN** Jussi's change history of `Kuusikuja 3 B 12` still has the change, with *Poistettu käyttäjä* as the person

#### Scenario: An unfinished email change goes with the account
- **WHEN** Annika has requested an email change code to `annika.uusi@example.com`, doesn't finish the change and deletes her account
- **THEN** no stored code refers to `annika.uusi@example.com`
