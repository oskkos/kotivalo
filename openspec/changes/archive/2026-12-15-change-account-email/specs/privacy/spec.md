## MODIFIED Requirements

### Requirement: The privacy notice
Kotivalo SHALL have a privacy notice, _Tietosuojaseloste_, at `/privacy`. Anyone SHALL be able to read it without signing in. It SHALL be in the reader's language (Finnish, Swedish or English) and SHALL show the date it was last updated.

The notice SHALL state:
- the controller, Oskari Kosonen, with the support address in the reader's language as the contact
- the personal data collected, why, and the legal basis: email address, display name, language and appearance, whether the user has Kotivalo Plus and which flat they keep active on the free tier, whether a member has recording rights on a flat shared with them (seen by everyone with access to the flat), whether email reminders are on, the push subscriptions of the devices with notifications on, which get both reminders and change notifications, sessions, logs, the emails and notifications sent and the record of reminders sent, the change history of the flats Plus covers (who changed what in a flat and when, seen by everyone with access to the flat), and the flats' data the user records
- how long each is kept:
  - account data until the user deletes the account
  - a device's push subscription until the user turns it off, signs out on the device, changes the account's email address on another device, the push service reports it gone, or the account is deleted
  - logs 7 days
  - the record of reminders sent 60 days
  - the change history 90 days; a deleted account's changes stay in the flats' history as *Poistettu käyttäjä* until then
  - backups 30 days, including data deleted in the app
- the recipients:
  - Cloudflare, for hosting, the database and the files, in the EU jurisdiction
  - Resend, for the app's emails: sign-in, deletion and email change codes, the notice to the old address when the account's email address is changed, which names the new address, sharing invitations with the inviter's name and address and the invitee's address, and reminders with the flat's address, the tenant's name, amounts and dates, stored in the United States for 30 days
  - the push service of the user's browser (Google, Apple, Mozilla or Microsoft), which delivers a reminder or change notification encrypted so that it can't read it; a reminder notification shows the reminder's kind and the flat's address, and a change notification the display name of the person who changed the flat's data, the kind of change and the flat's address, on the devices of the others with access to the flat, also on their lock screens
- the basis of the transfer to the United States: the EU–US Data Privacy Framework, with the standard contractual clauses as a fallback
- the user's rights:
  - _Lataa tiedot_ and _Poista tili_ on the account page
  - changing one's name and email address on the account page
  - other requests by email to the support address
  - the right to complain to the Data Protection Ombudsman
- the tenants' data: the landlord is its controller, and a tenant's request goes to the landlord

#### Scenario: Reading the privacy notice without signing in
- **WHEN** a visitor who is not signed in, with Finnish as the language, opens `/privacy`
- **THEN** the page shows the heading _Tietosuojaseloste_, `Oskari Kosonen`, `tuki@kotivalo.app`, Cloudflare and Resend, and the visitor stays on `/privacy`

#### Scenario: The privacy notice in Swedish
- **WHEN** a visitor whose language is `sv` opens `/privacy`
- **THEN** the notice is in Swedish and gives `support@kotivalo.app` as the contact

#### Scenario: The privacy notice names the Plus status
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes Kotivalo Plus and the active flat on the free tier

#### Scenario: The privacy notice names the reminders
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes the reminder setting and the record of reminders sent, kept 60 days, and Resend's emails include the reminders

#### Scenario: The privacy notice names the push notifications
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes the devices' push subscriptions with how long they are kept, and the recipients include the browser's push service with the encrypted notification and what it shows on the lock screen

#### Scenario: The privacy notice names the change history
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes the change history, who sees it, and that it is kept 90 days

#### Scenario: The privacy notice names the recording rights
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes whether a member has recording rights on a flat, and who sees it

#### Scenario: The privacy notice names the change notifications
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the notice says that change notifications go to the devices with notifications on and that the ones sent are not recorded, and the push service's recipient entry says that a change notification shows the display name of the person who made the change to the others with access to the flat, also on their lock screens

#### Scenario: The privacy notice names the email address change
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the notice says that the email address can be changed on the account page, and the emails sent include the email change codes and the notice to the old address, which names the new one

### Requirement: Sign-in data is kept only as long as it is needed
A session SHALL NOT store the client's IP address. The limit on code requests per IP address ("Limiting code requests") SHALL keep working.

Once a day, a scheduled job SHALL delete:
- every limit counter whose window started more than a day before the run. A day is the longest window any limit uses; a counter doesn't store its own window.
- every session that expired before the run
- every sign-in, deletion or email change code that expired before the run
- every sharing invitation that expired before the run

It SHALL NOT delete anything that is still valid. It SHALL log `privacy.expired_data_deleted` with the number of rows of each kind, and a failure as `privacy.cleanup_failed` at `error`.

**No Playwright test:** the job runs on a schedule, not from a page, and the session's IP address isn't visible in the browser.

#### Scenario: A new session has no IP address
- **WHEN** Annika signs in from the IP address `203.0.113.7`
- **THEN** her new session's IP address is empty

#### Scenario: Expired data is deleted
- **WHEN** at `2027-01-15T03:00:00Z` the job runs, and there are:
  - a code-request counter for an IP address whose window started at `2027-01-14T02:00:00Z`
  - a session that expired at `2027-01-10T00:00:00Z`
  - a code that expired at `2027-01-15T02:50:00Z`
  - an invitation that expired at `2027-01-01T00:00:00Z`
- **THEN** all four are deleted, and `privacy.expired_data_deleted` is logged with one row of each kind

#### Scenario: Valid data is kept
- **WHEN** at `2027-01-15T03:00:00Z` the job runs, and there are:
  - a sharing counter whose window started at `2027-01-14T04:00:00Z`
  - a session that expires at `2027-02-10T00:00:00Z`
  - a code that expires at `2027-01-15T03:05:00Z`
  - an invitation that expires at `2027-01-20T00:00:00Z`
- **THEN** none of them is deleted

### Requirement: Accepting a new version of the terms
A signed-in user with a display name who hasn't accepted the current terms version SHALL be sent to the acceptance page `/accept-terms` from every page for signed-in users. This covers:
- users who signed up before terms existed
- users who accepted an earlier version

There are three exceptions, so a user who doesn't accept can still use their data rights:
- the account page `/account`
- the page `/account/delete`
- the page `/account/email`

The acceptance page SHALL:
- say that the terms have changed
- link to the terms and the privacy notice
- have the button _Hyväksy käyttöehdot_
- have a link to the account page

Accepting SHALL store the current version and the time, and SHALL take the user to the page they were going to, or to `/`. A user who has accepted the current version and opens `/accept-terms` SHALL be redirected to `/`. A change to the privacy notice alone SHALL NOT ask anyone to accept again.

#### Scenario: An existing user accepts the terms
- **WHEN** the current terms version is 1, and Annika, who has a name and no accepted version, opens `/properties/new`
- **THEN** she lands on `/accept-terms`, and after selecting _Hyväksy käyttöehdot_ she lands on `/properties/new`, with the version 1 stored

#### Scenario: Changing the name doesn't accept the terms
- **WHEN** Annika, who has a name and no accepted version, changes her name to `Anni` on `/account` and then opens `/`
- **THEN** she lands on `/accept-terms`

#### Scenario: A new version asks again
- **WHEN** Annika accepted version 1, and the current version is 2, and she opens `/`
- **THEN** she lands on `/accept-terms`

#### Scenario: The account page stays open without accepting
- **WHEN** Annika hasn't accepted the current version and opens `/account`
- **THEN** the account page opens, with _Lataa tiedot_ and _Poista tili_

#### Scenario: A user who has accepted is not asked again
- **WHEN** Annika has accepted the current version and opens `/accept-terms`
- **THEN** she is redirected to `/`

#### Scenario: The email address can be changed without accepting
- **WHEN** Annika hasn't accepted the current version and opens `/account/email`
- **THEN** the page _Vaihda sähköpostiosoite_ opens, and she isn't sent to `/accept-terms`
