# account-deletion Specification

## Purpose
Deleting one's own account from the account page: what is deleted and what stays, confirming with a code emailed to the account, the flats nobody else has owned with a share above 0 % deleted with their files, the account anonymised so other people's records keep pointing to it, and a deleted user shown as *Poistettu käyttäjä* in the viewer's language. Deleting a single flat is in properties.
## Requirements
### Requirement: Deleting one's account
A signed-in user SHALL be able to delete their account from the account page. The section _Poista tili_ SHALL have a button that opens the page _Poista tili_ at `/account/delete`. The page SHALL:
- say that deleting can't be undone
- list by street address the flats that will be deleted ("Flats nobody else has owned go with the account"), archived ones included
- list by street address the flats that stay with other people, also archived ones, and say that the user's ownership periods and what they recorded in them stay, under the name _Poistettu käyttäjä_
- suggest downloading one's data first, with a link to the _Omat tiedot_ section of the account page
- say that backups keep the deleted data for 30 days

The page SHALL leave out a list that has no flats. Cancel SHALL return to the account page without changes. After the deletion ("Confirming the account deletion with an emailed code") the user SHALL land on `/sign-in`, signed out, with a notice that the account was deleted.

#### Scenario: The page lists the flats that go and the flats that stay
- **WHEN** Annika owns 100 % of `Mäntytie 9 A 2`, which no one else has owned, owns `Kuusikuja 3 B 12` with Jussi at 50 % each, and is a member of `Koivupolku 7 A 4`, and she opens `/account/delete`
- **THEN** the page lists `Mäntytie 9 A 2` as deleted, and `Kuusikuja 3 B 12` and `Koivupolku 7 A 4` as staying with others

#### Scenario: A user without flats
- **WHEN** a user who has no flat and never had one opens `/account/delete`
- **THEN** the page shows neither list and offers the code request

#### Scenario: Cancelling keeps the account
- **WHEN** Annika opens `/account/delete` and selects Cancel
- **THEN** she is on `/account`, and nothing has changed

#### Scenario: The deletion page needs a signed-in user
- **WHEN** a visitor who is not signed in opens `/account/delete`
- **THEN** they are redirected to `/sign-in`

### Requirement: Confirming the account deletion with an emailed code
The account SHALL be deleted only with a confirmation code sent to the account's email address. Requesting the code on the page _Poista tili_ SHALL email it in the account's language and SHALL show the code field and a button _Poista tili pysyvästi_. The code SHALL be 6 digits, valid for 10 minutes and allow 5 wrong tries, like a sign-in code ("Rejecting wrong and expired codes"), and a new code SHALL replace an earlier one. A deletion code SHALL NOT sign anyone in, and a sign-in code SHALL NOT delete an account. A wrong, expired or used-up code SHALL be refused with its reason under the field (`code_wrong`, `code_expired`, `code_attempts_used`), and nothing SHALL be deleted. A failed email SHALL be told as when signing in ("Telling the user when the code email cannot be sent"). A user SHALL be able to request at most 3 codes an hour; a fourth SHALL be refused with the reason `limit_reached`, without an email.

#### Scenario: Deleting with the emailed code
- **WHEN** Annika requests the code on `/account/delete`, enters the 6-digit code from the email sent to `annika@example.com` and selects _Poista tili pysyvästi_
- **THEN** she lands on `/sign-in` with the notice that her account was deleted, opening `/` shows the front page, and opening `/account` sends her to `/sign-in`

#### Scenario: A wrong code deletes nothing
- **WHEN** Annika enters a code that isn't the one sent
- **THEN** the field says the code is wrong, she stays signed in, and her account and flats are unchanged

#### Scenario: An expired code deletes nothing
- **WHEN** Annika enters the code 11 minutes after requesting it
- **THEN** it is refused with the reason `code_expired`, and nothing is deleted

#### Scenario: A sign-in code doesn't delete the account
- **WHEN** a sign-in code has been sent to `annika@example.com`, and Annika sends it to the server as the deletion code
- **THEN** it is refused with the reason `code_wrong`, and nothing is deleted

#### Scenario: A deletion code doesn't sign in
- **WHEN** a deletion code has been sent to `annika@example.com`, and it is entered on the sign-in page for `annika@example.com`
- **THEN** it is refused with the reason `code_wrong`

#### Scenario: The fourth code request in an hour is refused
- **WHEN** Annika has requested 3 deletion codes in the last hour and requests another
- **THEN** it is refused with the reason `limit_reached`, and no email is sent

### Requirement: Flats nobody else has owned go with the account
Deleting the account SHALL delete each flat the user has access to in which nobody else has had a share above 0 % in any ownership period: the user owns 100 % of it now and always has. Each SHALL be removed as in "Deleting a flat": with all its data and its receipt and document files, and members SHALL lose access to it. Every other flat SHALL stay, with its data unchanged. This includes a flat the user owns 100 % now that someone else owned before. A flat that gets another owner between opening the page and the deletion SHALL stay.

#### Scenario: A flat nobody else owned is deleted with its files
- **WHEN** Annika owns 100 % of `Mäntytie 9 A 2` since `2022-06-12`, it has an expense with a receipt and the document `Tilinpäätös 2025`, Jussi is a member, and Annika deletes her account
- **THEN** the flat no longer exists, Jussi's list doesn't show it, and its receipt and document files are no longer in storage

#### Scenario: A co-owned flat stays
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, Annika has logged an expense with a receipt in it, and Annika deletes her account
- **THEN** Jussi still sees `Kuusikuja 3 B 12`, its ownership periods, Annika's expense and its receipt file

#### Scenario: A flat someone else owned before stays
- **WHEN** Jussi owned 50 % of `Kuusikuja 3 B 12` from `2024-01-01` and sold his share to Annika on `2025-01-01`, his access was removed, and Annika deletes her account
- **THEN** the flat stays, and Jussi's year summary for 2024 still shows `Kuusikuja 3 B 12` with his 50 % share

#### Scenario: A flat the user is a member of stays
- **WHEN** Annika is a member of Jussi's `Koivupolku 7 A 4` and deletes her account
- **THEN** Jussi's `Koivupolku 7 A 4` is unchanged, and its Ownership and sharing page no longer lists Annika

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

### Requirement: A deleted user appears as Poistettu käyttäjä
Everywhere another person's name is shown, a deleted user SHALL appear as _Poistettu käyttäjä_ (sv _Raderad användare_, en _Deleted user_), in the viewer's language. This covers:
- the ownership history and the current owners
- the author of an entry, the uploader of a document and the recorder of a rent payment
- the people in the year summary's _Kenen luvut_ sheet and the _Omistajat_ card
- the year summary PDF
- the data export

A co-owner SHALL be able to record a new split of a flat's ownership without the deleted user ("Changing a flat's ownership"); the deleted user is not in the split, because they have no access.

#### Scenario: The ownership history shows the deleted user
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each from `2025-03-01`, and Annika deletes her account
- **THEN** Jussi's Ownership and sharing page shows "from 1.3.2025: Poistettu käyttäjä 50 % · Jussi 50 %"

#### Scenario: An entry shows the deleted user as its author
- **WHEN** Annika logged an expense in `Kuusikuja 3 B 12` and then deleted her account
- **THEN** the entry's details show Jussi that it was logged by Poistettu käyttäjä

#### Scenario: A co-owner takes over the deleted user's share
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, Annika has deleted her account, and Jussi records Jussi 100 % from `2026-12-01`, reason other
- **THEN** the history shows "from 1.12.2026: Jussi 100 %, other" above the period with Poistettu käyttäjä, and Jussi's year summary for 2026 counts his 50 % share before `2026-12-01`

#### Scenario: The year summary names the deleted user in the viewer's language
- **WHEN** Annika deleted her account while owning 50 % of `Kuusikuja 3 B 12`, and Jussi, whose language is Swedish, opens the _Kenen luvut_ sheet of the year summary for 2026
- **THEN** the sheet offers Raderad användare

