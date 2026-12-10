## MODIFIED Requirements

### Requirement: Sign in with an emailed code
A user SHALL sign in by entering their email address and then the 6-digit code emailed to that address, in the same tab. Signing in with an address that has no account SHALL create the account; there is no separate sign-up. Email addresses SHALL be compared case-insensitively. An empty address SHALL be refused with the reason `email_required` and an address that is not one with `email_invalid`, under the field and without requesting a code; the same reasons SHALL apply to the address of a sharing invitation. The code email SHALL be in the language the request resolved to for a new account, and in the user's stored language for an existing one.

#### Scenario: A new address creates an account and signs in
- **WHEN** a visitor enters `uusi@example.com` on `/sign-in`, then the code from the email sent to that address, then the name `Uusi`
- **THEN** an account named `Uusi` exists for `uusi@example.com`, the visitor is signed in and lands on `/`, the flats list, which is empty for the new account

#### Scenario: An existing user signs in to the same account
- **WHEN** the user with the account `omistaja@example.com` signs in again with a new code
- **THEN** they are signed in to that same account and no second account is created

#### Scenario: The address is matched without regard to case
- **WHEN** the user with the account `omistaja@example.com` signs in as `Omistaja@Example.com`
- **THEN** they are signed in to the existing account

#### Scenario: The code email is in the user's language
- **WHEN** the user whose stored language is `sv` requests a code from a browser whose language is Finnish
- **THEN** the email's subject and text are the Swedish messages

#### Scenario: An empty address asks for one
- **WHEN** a visitor leaves the address empty, or types only spaces, on `/sign-in` and continues
- **THEN** the field says "Kirjoita sähköpostiosoite." and no code is requested

#### Scenario: A malformed address is refused
- **WHEN** a visitor enters `annika@` on `/sign-in` and continues
- **THEN** the field says that the address should be checked, with the reason `email_invalid`, and no code is requested
