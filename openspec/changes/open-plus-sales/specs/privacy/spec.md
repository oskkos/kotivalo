## MODIFIED Requirements

### Requirement: The privacy notice
Kotivalo SHALL have a privacy notice, _Tietosuojaseloste_, at `/privacy`. Anyone SHALL be able to read it without signing in. It SHALL be in the reader's language (Finnish, Swedish or English) and SHALL show the date it was last updated.

The notice SHALL state:
- the controller, Oskari Kosonen, with the support address in the reader's language as the contact
- the personal data collected, why, and the legal basis: email address, display name, language and appearance, whether the user has Kotivalo Plus and which flat they keep active on the free tier, a purchase of Kotivalo Plus (the ids at the payment provider, the status, the price, the interval, the dates, and a withdrawal and its refund) and the vouchers of purchases and refunds in the bookkeeping, whether a member has recording rights on a flat shared with them (seen by everyone with access to the flat), whether email reminders are on, whether receipts and charge invoices are read with AI, the newest entry of what is new in the app that the user has seen, the push subscriptions of the devices with notifications on, which get both reminders and change notifications, sessions, logs, the emails and notifications sent and the record of reminders sent, the change history of the flats Plus covers (who changed what in a flat and when, seen by everyone with access to the flat), a tenancy's rent account and its holder's name and the tenancy's reference number (seen by everyone with access to the flat, and printed on the rent invoices given to the tenant), the readings of charge invoices and the summaries of housing company papers, which may name people, stored with their documents (seen by those who may record on the flat), the building's contacts and notes of a flat, which may name a contact person with a phone number and an email address (seen by everyone with access to the flat), and the flats' data the user records
- how long each is kept:
  - account data until the user deletes the account
  - a purchase's data in the app until the account is deleted, and the vouchers of purchases and refunds six years from the end of the year in which the accounting period ended, at the payment provider and in the bookkeeping, also after the account is deleted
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
  - Resend, for the app's emails: sign-in, deletion and email change codes, the notice to the old address when the account's email address is changed, which names the new address, sharing invitations with the inviter's name and address and the invitee's address, reminders with the flat's address, the tenant's name, amounts and dates, the order confirmation of Kotivalo Plus with the price, the interval and dates, and the confirmation of a withdrawal with the name given on the notice, the notice's time, the purchase date and the price, stored in the United States for 30 days
  - the push service of the user's browser (Google, Apple, Mozilla or Microsoft), which delivers a reminder or change notification encrypted so that it can't read it; a reminder notification shows the reminder's kind and the flat's address, and a change notification the display name of the person who changed the flat's data, the kind of change and the flat's address, on the devices of the others with access to the flat, also on their lock screens
  - Mistral AI (France), for reading a receipt, an invoice or a charge invoice on Kotivalo Plus: the file's image or PDF, which may show names, addresses and the last digits of a payment card, processed in data centres in the EU or the EEA, not kept after the reading and not used to train models. The file is sent when it is chosen, also when the entry or the document is never saved. Also for answering a tax question on Kotivalo Plus: the question as the user wrote it, on the same terms; Kotivalo stores neither the question nor the answer
  - Stripe, for the payments, subscriptions, receipts and refunds of Kotivalo Plus: the user's email address, language and random user id, sent when the user goes to pay, the new email address when the user changes it later, and the card's details, which the user gives on Stripe's own page and Kotivalo doesn't see. Stripe acts for Kotivalo, and as a controller of its own when it prevents fraud, meets its legal duties and passes the payment to the banks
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

#### Scenario: The privacy notice names the purchases and Stripe
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the collected data includes the purchase of Kotivalo Plus, the recipients include Stripe with the email address and the card's details given on its own page, Resend's emails include the order confirmation and the confirmation of a withdrawal with what they show, and the vouchers are kept six years, also after the account is deleted

### Requirement: The terms of use
Kotivalo SHALL have terms of use, _Käyttöehdot_, at `/terms`. Anyone SHALL be able to read them without signing in. They SHALL be in the reader's language and SHALL show their version's date.

The terms SHALL state:
- the service has a free tier, which is provided as is, without warranty, and Kotivalo Plus, to which the statutory liability for defects applies
- the terms of sale of Kotivalo Plus ("The terms of sale")
- the free tier's limits: data is recorded on one flat, and receipts and documents take up to 100 MB; Kotivalo Plus has no flat limit and 5 GB
- over the limits, the other flats stay readable and their data, form 7H figures and export keep working, but nothing new can be recorded on them; nothing is deleted
- the tax figures are an aid, and the user is responsible for their own tax return
- Kotivalo Plus can read receipts, invoices and housing company documents with AI to suggest values, such as an expense's amount, date and category or the changes to a flat's charges; a suggestion is an aid, and the user checks it before saving or accepting it
- Kotivalo Plus can answer tax questions with AI from the Tax Administration's guidance; an answer can be wrong or incomplete, it isn't tax advice, and the user checks it from the guidance before relying on it
- a shutdown of the service is announced by email at least 30 days ahead, so users can download their data
- the administrator may close an account that abuses the service

The terms SHALL include processor terms for the personal data a user records about other people, such as tenants:
- the user is the controller
- Kotivalo processes the data only to provide the service, through the subprocessors named in the privacy notice: Cloudflare, Resend and Mistral AI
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

#### Scenario: The terms state that a receipt reading is a suggestion
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the terms state that a reading suggests values such as an expense's amount, date and category or the changes to a flat's charges, and that the user checks them before saving or accepting

#### Scenario: The terms state that a tax answer is not advice
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the terms state that an answer to a tax question is made with AI, can be wrong, isn't tax advice and is to be checked from the Tax Administration's guidance

#### Scenario: Only the free version is provided as is
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the section on liability says that the free version is provided as is, and that the statutory liability for defects applies to Kotivalo Plus

#### Scenario: The processor terms name the providers
- **WHEN** a visitor with Finnish as the language opens `/terms`
- **THEN** the processor terms name Cloudflare, Resend and Mistral AI

### Requirement: Accepting a new version of the terms
A signed-in user with a display name who hasn't accepted the current terms version SHALL be sent to the acceptance page `/accept-terms` from every page for signed-in users. This covers:
- users who signed up before terms existed
- users who accepted an earlier version

There are four exceptions, so a user who doesn't accept can still use their data rights and withdraw from a purchase:
- the account page `/account`
- the page `/account/delete`
- the page `/account/email`
- the page `/plus/withdraw` ("Withdrawing from the purchase")

The acceptance page SHALL:
- say that the terms have changed
- link to the terms and the privacy notice
- have the button _Hyväksy käyttöehdot_
- have a link to the account page
- say that a user who has bought Kotivalo Plus and doesn't accept writes to the support address before deleting the account, to get the price of the unused time back, and that the purchase can be withdrawn from on the account page within 14 days of buying, with the whole payment back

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

#### Scenario: Withdrawing without accepting the new terms
- **WHEN** Annika has bought Kotivalo Plus today, hasn't accepted the current version, and selects *Peruuta osto* on `/account`
- **THEN** `/plus/withdraw` opens, she isn't sent to `/accept-terms`, and she can confirm the withdrawal

#### Scenario: The acceptance page tells a buyer how to get the refund
- **WHEN** Annika, with Finnish as the language, hasn't accepted the current version and opens `/`
- **THEN** the acceptance page says to write to `tuki@kotivalo.app` before deleting the account to get the price of the unused time back
