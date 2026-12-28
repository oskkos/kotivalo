## MODIFIED Requirements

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
