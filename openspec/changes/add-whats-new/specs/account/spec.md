## MODIFIED Requirements

### Requirement: The account page
A signed-in user SHALL have an account page at `/account` that shows their display name, their email address with _Vaihda sähköpostiosoite_, which opens `/account/email` ("Changing the account's email address"), the row _Mitä uutta_ ("What is new on the account page"), the _Kotivalo Plus_ card ("The Kotivalo Plus card on the account page"), the language choice, the appearance choice ("Choosing the appearance"), the _Ilmoitukset_ section ("Turning email reminders on and off"), the _Sovellus_ section ("The app section on the account page"), the _Omat tiedot_ section with _Lataa tiedot_ ("Downloading one's data"), the _Ohje ja tuki_ card ("Help and support on the account page"), the _Poista tili_ section ("Deleting one's account") and a Sign out button, in this order. _Lataa tiedot_ SHALL be an outlined button, so that it doesn't stand out over the page's other actions, and _Poista tili_ SHALL come after help and support. The page SHALL be opened from Account in the bottom navigation bar ("The bottom navigation bar"), and SHALL have neither a back button nor an account button in the flats list header. The flats list SHALL NOT show the signed-in address or the Sign out button.

#### Scenario: Opening the account page from the flats list
- **WHEN** the signed-in user named `Annika` with the address `annika@example.com` selects Account in the bottom bar on `/`
- **THEN** `/account` shows `Annika`, `annika@example.com`, the _Kotivalo Plus_ card, the appearance choice with Laitteen mukaan selected, _Muistutukset sähköpostiin_ switched on, the button _Lataa tiedot_ and the button _Poista tili_, and Flats in the bottom bar returns to `/`

#### Scenario: The account page needs a signed-in user
- **WHEN** a visitor who is not signed in opens `/account`
- **THEN** they are redirected to `/sign-in`

#### Scenario: Deleting the account comes after help and support
- **WHEN** Annika opens `/account`
- **THEN** the sections _Omat tiedot_, _Ohje ja tuki_ and _Poista tili_ follow each other in this order, and _Lataa tiedot_ is an outlined button

#### Scenario: The app section comes after the notifications
- **WHEN** Annika opens `/account`
- **THEN** the section _Sovellus_ follows the section _Ilmoitukset_ and comes before _Omat tiedot_

#### Scenario: Opening the email change from the account page
- **WHEN** Annika selects _Vaihda sähköpostiosoite_ on `/account`
- **THEN** she is on `/account/email`, and going back returns to `/account`

#### Scenario: What is new comes before the Plus card
- **WHEN** Annika opens `/account`
- **THEN** the row _Mitä uutta_ comes after her name and address and before the _Kotivalo Plus_ card
