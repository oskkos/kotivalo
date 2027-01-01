# account Specification

## Purpose
Each user's own account page, opened from the navigation: the display name, the language the app and its emails use, and signing out. The page's other sections are in their own specs: the appearance (appearance), the Kotivalo Plus card (plus), email reminders (reminders), downloading one's data (data-export), deleting the account (account-deletion), and help and support (support).
## Requirements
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

### Requirement: Changing the display name
On the account page the user SHALL be able to change their display name in a dialog. The name SHALL follow the same rules as when it is first asked ("Asking for a display name"): 1–50 characters after trimming, without `@`, `/`, `:`, `<` or `>`. After saving, the dialog SHALL close and the page SHALL show the new name. A refused name SHALL show its reason under the field and SHALL NOT be saved. Cancelling SHALL keep the old name.

#### Scenario: Saving a new name
- **WHEN** the user named `Annika` changes the name to `Anni` and saves
- **THEN** the account page shows `Anni`, and the people they share flats with see `Anni`

#### Scenario: An empty new name is not saved
- **WHEN** the user clears the name field in the dialog and saves
- **THEN** the field shows that a name is required, the dialog stays open, and the stored name is unchanged

#### Scenario: Cancelling keeps the old name
- **WHEN** the user named `Annika` types `Anni` in the dialog and selects Cancel
- **THEN** the dialog closes and the page still shows `Annika`

### Requirement: Choosing the language on the account page
The account page SHALL offer Suomi, Svenska and English, with the current language selected. Choosing another language SHALL store it on the account at once, set the `kotivalo_locale` cookie to it and load the page again in that language. The chosen language SHALL then be used on the user's other devices and for the emails Kotivalo sends to the user. Choosing the current language SHALL change nothing.

#### Scenario: Switching from Finnish to Swedish
- **WHEN** the user whose stored language is `fi` chooses Svenska on `/account`
- **THEN** the page reloads in Swedish, the account's language is `sv`, and the `kotivalo_locale` cookie is `sv`

#### Scenario: The new language follows the user to another device
- **WHEN** the user has switched to English on one device and then signs in on another, where no language has been chosen
- **THEN** the app is in English after sign-in, and the sign-in code email is in English

#### Scenario: Switching back to Finnish
- **WHEN** the user whose stored language is `en` chooses Suomi on `/account`
- **THEN** the page reloads in Finnish and the account's language is `fi`

