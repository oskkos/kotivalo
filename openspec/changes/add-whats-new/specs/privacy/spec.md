## MODIFIED Requirements

### Requirement: The privacy notice
Kotivalo SHALL have a privacy notice, _Tietosuojaseloste_, at `/privacy`. Anyone SHALL be able to read it without signing in. It SHALL be in the reader's language (Finnish, Swedish or English) and SHALL show the date it was last updated.

The notice SHALL state:
- the controller, Oskari Kosonen, with the support address in the reader's language as the contact
- the personal data collected, why, and the legal basis: email address, display name, language and appearance, whether the user has Kotivalo Plus and which flat they keep active on the free tier, whether a member has recording rights on a flat shared with them (seen by everyone with access to the flat), whether email reminders are on, whether receipts and charge invoices are read with AI, the newest entry of what is new in the app that the user has seen, the push subscriptions of the devices with notifications on, which get both reminders and change notifications, sessions, logs, the emails and notifications sent and the record of reminders sent, the change history of the flats Plus covers (who changed what in a flat and when, seen by everyone with access to the flat), a tenancy's rent account and its holder's name and the tenancy's reference number (seen by everyone with access to the flat, and printed on the rent invoices given to the tenant), the readings of charge invoices and the summaries of housing company papers, which may name people, stored with their documents (seen by those who may record on the flat), the building's contacts and notes of a flat, which may name a contact person with a phone number and an email address (seen by everyone with access to the flat), and the flats' data the user records
- how long each is kept:
  - account data until the user deletes the account
  - a tenancy's rent account, holder's name and reference number as long as the tenancy is kept, as the flats' other data
  - a device's push subscription until the user turns it off, signs out on the device, changes the account's email address on another device, the push service reports it gone, or the account is deleted
  - logs 7 days
  - the record of reminders sent 60 days
  - a charge invoice's reading and a paper's summary as long as its document
  - the change history 90 days; a deleted account's changes stay in the flats' history as *Poistettu käyttäjä* until then
  - the building's contacts and notes until they are changed or removed, or the flat is deleted
  - backups 30 days, including data deleted in the app
- the recipients:
  - Cloudflare, for hosting, the database and the files, in the EU jurisdiction
  - Resend, for the app's emails: sign-in, deletion and email change codes, the notice to the old address when the account's email address is changed, which names the new address, sharing invitations with the inviter's name and address and the invitee's address, and reminders with the flat's address, the tenant's name, amounts and dates, stored in the United States for 30 days
  - the push service of the user's browser (Google, Apple, Mozilla or Microsoft), which delivers a reminder or change notification encrypted so that it can't read it; a reminder notification shows the reminder's kind and the flat's address, and a change notification the display name of the person who changed the flat's data, the kind of change and the flat's address, on the devices of the others with access to the flat, also on their lock screens
  - Mistral AI (France), for reading a receipt, an invoice or a charge invoice on Kotivalo Plus: the file's image or PDF, which may show names, addresses and the last digits of a payment card, processed in data centres in the EU or the EEA, not kept after the reading and not used to train models. The file is sent when it is chosen, also when the entry or the document is never saved. Also for answering a tax question on Kotivalo Plus: the question as the user wrote it, on the same terms; Kotivalo stores neither the question nor the answer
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

#### Scenario: The privacy notice names the rent account
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes a tenancy's rent account, its holder's name and the reference number, who sees them, that they are printed on the rent invoices, and how long they are kept

#### Scenario: The privacy notice names the receipt reading
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the recipients include Mistral AI with the receipt's file, processing in the EU or the EEA, that the file is not kept after the reading and that it is not used to train models, and the collected data includes the choice of whether receipts are read

#### Scenario: The privacy notice names the charge invoice reading
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the recipients' entry of Mistral AI names charge invoices, the collected data includes the readings of charge invoices and the papers' summaries and who sees them, they are kept as long as their documents, and a file is sent for reading when it is chosen, also when nothing is saved

#### Scenario: The privacy notice names the tax questions
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the recipients' entry of Mistral AI names the text of a tax question, and says that Kotivalo stores neither the question nor the answer

#### Scenario: The privacy notice names the building's contacts
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes the contacts of a flat's building, such as the property manager's name, phone number and email address, who sees them, and how long they are kept

#### Scenario: The privacy notice names what is new
- **WHEN** a visitor whose language is `fi` opens `/privacy`
- **THEN** the account's data in the notice includes which of the app's news the user has seen last
