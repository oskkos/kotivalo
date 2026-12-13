## MODIFIED Requirements

### Requirement: The privacy notice
Kotivalo SHALL have a privacy notice, _Tietosuojaseloste_, at `/privacy`. Anyone SHALL be able to read it without signing in. It SHALL be in the reader's language (Finnish, Swedish or English) and SHALL show the date it was last updated.

The notice SHALL state:
- the controller, Oskari Kosonen, with the support address in the reader's language as the contact
- the personal data collected, why, and the legal basis: email address, display name, language and appearance, whether the user has Kotivalo Plus and which flat they keep active on the free tier, whether a member has recording rights on a flat shared with them (seen by everyone with access to the flat), whether email reminders are on, the push subscriptions of the devices with reminders on, sessions, logs, the emails and notifications sent and the record of reminders sent, the change history of the flats Plus covers (who changed what in a flat and when, seen by everyone with access to the flat), and the flats' data the user records
- how long each is kept:
  - account data until the user deletes the account
  - a device's push subscription until the user turns it off, signs out on the device, the push service reports it gone, or the account is deleted
  - logs 7 days
  - the record of reminders sent 60 days
  - the change history 90 days; a deleted account's changes stay in the flats' history as *Poistettu käyttäjä* until then
  - backups 30 days, including data deleted in the app
- the recipients:
  - Cloudflare, for hosting, the database and the files, in the EU jurisdiction
  - Resend, for the app's emails: sign-in and deletion codes, sharing invitations with the inviter's name and address and the invitee's address, and reminders with the flat's address, the tenant's name, amounts and dates, stored in the United States for 30 days
  - the push service of the user's browser (Google, Apple, Mozilla or Microsoft), which delivers a reminder notification encrypted so that it can't read it; the notification shows the reminder's kind and the flat's address on the device, also on its lock screen
- the basis of the transfer to the United States: the EU–US Data Privacy Framework, with the standard contractual clauses as a fallback
- the user's rights:
  - _Lataa tiedot_ and _Poista tili_ on the account page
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

### Requirement: The terms of use
Kotivalo SHALL have terms of use, _Käyttöehdot_, at `/terms`. Anyone SHALL be able to read them without signing in. They SHALL be in the reader's language and SHALL show their version's date.

The terms SHALL state:
- the service has a free tier and is provided as is, without warranty
- the free tier's limits: data is recorded on one flat, and receipts and documents take up to 100 MB; Kotivalo Plus has no flat limit and 5 GB
- over the limits, the other flats stay readable and their data, form 7H figures and export keep working, but nothing new can be recorded on them; nothing is deleted
- the tax figures are an aid, and the user is responsible for their own tax return
- a shutdown of the service is announced by email at least 30 days ahead, so users can download their data
- the administrator may close an account that abuses the service

The terms SHALL include processor terms for the personal data a user records about other people, such as tenants:
- the user is the controller
- Kotivalo processes the data only to provide the service, through the subprocessors named in the privacy notice
- a flat's data and documents are visible to everyone with access to the flat, members with a 0 % share included
- an owner may give a member recording rights; such a member records the tenants' data on the owners' behalf, and the owners stay the controllers
- the user decides what to store and for how long, with a suggested retention of about six years after a tenancy ends, for tax audits
- Kotivalo keeps the data until the user deletes it, the flat or the account

#### Scenario: Reading the terms without signing in
- **WHEN** a visitor who is not signed in, with Finnish as the language, opens `/terms`
- **THEN** the page shows the heading _Käyttöehdot_, the version's date and the processor terms, and the visitor stays on `/terms`

#### Scenario: The terms in English
- **WHEN** a visitor whose language is `en` opens `/terms`
- **THEN** the terms are in English

#### Scenario: The terms state the free tier's limits
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the terms state that the free tier records on one flat with 100 MB of storage, and that nothing is deleted over the limits

#### Scenario: The terms state the members' recording rights
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the processor terms state that a member with recording rights records the tenants' data on the owners' behalf and that the owners stay the controllers
