# Record of processing activities (GDPR art. 30)

Internal. Not linked from the app or the user guide. Keep it in step with the
privacy notice (`src/features/privacy/content/privacy.*.ts`) and the terms of
use (`terms.*.ts`): a new kind of personal data changes all three.

Not legal advice. Check against the Finnish Data Protection Ombudsman's
guidance (tietosuoja.fi) before opening the app to people outside the team.

Last reviewed: 2026-12-18.

## Who

- **Controller** (art. 30(1)), for the users' own data: Oskari Kosonen, a
  private person, who runs Kotivalo. Contact: `tuki@kotivalo.app` /
  `support@kotivalo.app`.
- **Processor** (art. 30(2)), for the data a user records about other people,
  such as tenants: the same person, on behalf of each user. The processor
  terms are the section "Muiden henkilöiden tiedot" of the terms of use.
- No data protection officer: not required (no large-scale processing of
  special categories, no systematic monitoring).

## Part 1: Kotivalo as the controller

### 1.1 User accounts

|               |                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Signing in, and showing a user's name to the people they share a flat with                                                                                                                                          |
| Legal basis   | Contract (art. 6(1)(b)): providing the service under the terms of use                                                                                                                                               |
| Data subjects | Users                                                                                                                                                                                                               |
| Data          | Email address (the user can change it, 1.2), display name, language, appearance, whether email reminders are on (`reminder_emails`, on by default), account creation time, accepted terms version and time (`user`) |
| Recipients    | Co-owners and members of the user's flats see the name. Subprocessors: Cloudflare (hosting), Resend (email)                                                                                                         |
| Transfers     | Resend: USA, under the EU–US Data Privacy Framework, the 2021 SCCs as a fallback                                                                                                                                    |
| Retention     | Until the user deletes the account. Deletion keeps the row anonymised (no name, `deleted-<id>@deleted.invalid`, `deleted_at`), because other people's records refer to it. Backups: 30 days                         |
| Security      | See "Security measures"                                                                                                                                                                                             |

### 1.2 Signing in and sessions

|               |                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose       | One-time sign-in, deletion and email change codes; keeping a user signed in                                                                                                                                                                                                                                                                                                                                                                            |
| Legal basis   | Contract; legitimate interest (art. 6(1)(f)) in protecting the service from abuse, for the limits                                                                                                                                                                                                                                                                                                                                                      |
| Data subjects | Users and people who request a code                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Data          | Codes (`verification`; the code sent to a new address is stored with that address, `change-email-otp-<user id>:<address>`, until it expires or the change is made, or the account is deleted), sessions with the browser's user agent and **no IP address** (`session`, Better Auth `disableIpTracking`), limit counters keyed by raw IP address (code requests, and the browser's error reports at `/api/log`) or hashed email address (`rate_limit`) |
| Recipients    | Resend delivers the codes                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Transfers     | Resend: as in 1.1                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Retention     | A code is valid 10 minutes; a session 30 days from its last use. Changing the address deletes the user's other sessions and the codes of the old address and to new addresses. The daily cleanup (03:00 UTC, `platform/scheduled.server.ts`) deletes expired codes and sessions, and limit counters whose window started over a day ago: an IP address stays at most two days                                                                          |
| Security      | Codes are single-use with an attempt limit; session cookies are HTTP-only and secure                                                                                                                                                                                                                                                                                                                                                                   |

### 1.3 Flats and the user's own records

|               |                                                                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | The service itself: flats, ownership, charges, entries and receipts, tenancies, rent payments, deposits, documents, the year summary                                  |
| Legal basis   | Contract                                                                                                                                                              |
| Data subjects | Users, and co-owners and members of the same flats                                                                                                                    |
| Data          | Everything the user records, including the optional free-text notes of one-off charges and usage charges for a month; receipt and document files in R2                |
| Recipients    | Everyone with access to the flat, members with a 0 % share included                                                                                                   |
| Transfers     | None: D1 and R2 are in Cloudflare's EU jurisdiction                                                                                                                   |
| Retention     | Until the user deletes the record, the flat or the account. A flat that another owner ever had a share in stays when an owner deletes their account. Backups: 30 days |
| Security      | Per-flat access checks on every read and write; files served only through the Worker after an access check                                                            |

### 1.4 Emails

|               |                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Sign-in, deletion and email change codes, the notice to the old address when the address is changed, sharing invitations, Kotivalo Plus reminders (1.7)                                                             |
| Legal basis   | Contract; for an invitation's recipient, the inviter's legitimate interest in sharing a flat                                                                                                                        |
| Data subjects | Users, invitees                                                                                                                                                                                                     |
| Data          | Recipient address, the message (the notice to the old address names the new address; an invitation carries the inviter's name and address; a reminder carries a flat's address, a tenant's name, amounts and dates) |
| Recipients    | Resend                                                                                                                                                                                                              |
| Transfers     | Resend stores sent emails in the USA (DPF, SCCs as a fallback)                                                                                                                                                      |
| Retention     | Resend: 30 days. Invitations in D1: until accepted, replaced, or deleted by the daily cleanup after they expire (30 days)                                                                                           |

### 1.5 Logs and traces

|               |                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Investigating faults and abuse                                                                                                |
| Legal basis   | Legitimate interest in keeping the service working and secure                                                                 |
| Data subjects | Users and visitors                                                                                                            |
| Data          | Event names, user ids, trace ids, the Worker version; never names, email addresses, codes or amounts (`CLAUDE.md`, "Logging") |
| Recipients    | Cloudflare (Workers Logs)                                                                                                     |
| Transfers     | Cloudflare's logging may run outside the EU; covered by Cloudflare's DPA (DPF, SCCs)                                          |
| Retention     | 7 days (Workers Logs, Free plan)                                                                                              |

Installing the app logs two browser lines, `pwa.install_prompt_answered`
(with `accepted` or `dismissed`) and `pwa.installed`, with the user id of a
signed-in user like every line. No page views, visits or offers shown are
logged.

### Cookies

Only strictly necessary cookies: the session, the language (`kotivalo_locale`)
and the appearance. No analytics or advertising, so no consent is asked
(ePrivacy, Finnish Act on Electronic Communications Services §205).

The browser's own storage (`localStorage`) on the user's device also keeps
the day the install card on the flats list was dismissed
(`kotivalo.installCardDismissed`) and the flat last chosen in the new entry
form. Neither is sent to Kotivalo, so Kotivalo doesn't process them; the
privacy notice names them in its cookies paragraph. Both are needed for what
the user asked (not showing the card again, keeping their choice), so no
consent is asked.

A language chosen before signing in is kept in `sessionStorage`
(`kotivalo_locale_chosen`) until the user signs in or closes the tab. It is
sent with the sign-in and becomes the account's language; the privacy notice
says so in the same paragraph. It too is needed for what the user asked.

### 1.6 Kotivalo Plus and the active flat

|               |                                                                                                                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Deciding which flats a user can record on and how much storage they have: Kotivalo Plus, the free tier's flat limit, the active flat and a member's recording rights                                                                                                                                    |
| Legal basis   | Contract                                                                                                                                                                                                                                                                                                |
| Data subjects | Users                                                                                                                                                                                                                                                                                                   |
| Data          | Whether the user has Plus, its source (`manual`) and when it was granted (`plus_subscriptions`); when the user kept a flat active (`property_access.kept_active_at`); when an owner gave a member recording rights (`property_access.recording_granted_at`)                                             |
| Recipients    | None. Co-owners see whether a flat is covered by someone's Plus (the _Plus_ chip), not whose. Everyone with access to a flat sees which members have recording rights                                                                                                                                   |
| Transfers     | None: D1 is in Cloudflare's EU jurisdiction                                                                                                                                                                                                                                                             |
| Retention     | Plus: until it is removed or the account is deleted (anonymisation deletes the row). The active flat mark and recording rights: with the user's access row, until the access or the account goes; recording rights also end when an owner revokes them or the member becomes an owner. Backups: 30 days |
| Security      | As 1.3                                                                                                                                                                                                                                                                                                  |

### 1.7 Email reminders

|               |                                                                                                                                                                                                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Telling an owner of a flat that Kotivalo Plus covers about rent that is late, a tenancy about to end, a deposit not returned and the start of the tax season, as one email a day at most (`features/reminders/`)                                                                                          |
| Legal basis   | Contract: a feature of Kotivalo Plus that the user can turn off at any time (`user.reminder_emails`)                                                                                                                                                                                                      |
| Data subjects | Users who own a covered flat. The email also names a tenant (a Part 2 data subject): the user's own tenant, shown to the user who already holds the data                                                                                                                                                  |
| Data          | The record of reminders sent (`sent_reminders`): user, flat, kind, a subject made of ids and a month or date, the date first sent and the date repeated. No names or amounts are stored. The email itself carries the flat's address, the tenant's name, amounts and dates, and is not stored by Kotivalo |
| Recipients    | Resend delivers the email (see `subprocessors.md`)                                                                                                                                                                                                                                                        |
| Transfers     | Resend stores sent emails in the USA for 30 days (DPF, SCCs as a fallback), as for invitations                                                                                                                                                                                                            |
| Retention     | The record: 60 days from the first send, deleted by the daily run (`SENT_REMINDER_DAYS`); a flat's records go with the flat, and a deleted account's records are deleted with the account. Resend: 30 days                                                                                                |
| Security      | As 1.3. The email goes only to the address of the account that owns the flat; the logs hold the user id and a count, never names, addresses or amounts                                                                                                                                                    |

### 1.8 Push reminders

|               |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose       | The reminders of 1.7, and the change notifications of 1.10, as a notification on the devices where the user turned notifications on (`features/reminders/`, the push run at 10:00 UTC)                                                                                                                                                                                                                                                                                                                 |
| Legal basis   | Contract: a feature of Kotivalo Plus that the user turns on per device and can turn off at any time; the one switch covers both reminders and change notifications                                                                                                                                                                                                                                                                                                                                     |
| Data subjects | Users who own a covered flat                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Data          | A device's push subscription (`push_subscriptions`): the push service's endpoint URL, the browser's public key (`p256dh`) and authentication secret (`auth`), the user and when it was turned on; at most 5 per user. The record of notifications sent is `sent_reminders` with `channel = 'push'`, as in 1.7. The notification carries the reminder's kind and the flat's address, no names or amounts, and is not stored by Kotivalo                                                                 |
| Recipients    | The push service of the user's browser (Google FCM, Apple, Mozilla, Microsoft WNS), chosen by the browser, not by Kotivalo, and only those four (`server/push/services.ts`). The payload is encrypted end to end (RFC 8291), so the service sees only the endpoint, the encrypted bytes, a TTL of 20 hours and a topic. They are recipients, not processors: Kotivalo has no contract with them, and `TERMS_VERSION` was not raised (#193). The device shows the notification, also on its lock screen |
| Transfers     | The push services may be outside the EU; they receive no readable personal data beyond the endpoint they issued themselves                                                                                                                                                                                                                                                                                                                                                                             |
| Retention     | A subscription (it carries both kinds of notification): until the user turns it off on the device, signs out on it, the user changes the account's email address on another device, another account signs in on it, the push service answers 404 or 410, or the account is deleted (`anonymiseStatements`). The record: 60 days, as in 1.7                                                                                                                                                             |
| Security      | Moving a subscription to another account or removing another account's requires its keys; the logs hold the user id and counts, never the endpoint or keys                                                                                                                                                                                                                                                                                                                                             |

### 1.9 Change history

|               |                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Co-owners and members following who changed what in a flat, on the flat details page and its history page (`features/change-history/`)                                                                                                                                                                                                |
| Legal basis   | Contract: a feature of Kotivalo Plus; the data is recorded only while some owner's Plus covers the flat                                                                                                                                                                                                                               |
| Data subjects | Users who change a flat that Plus covers, and everyone with access to the flat who sees the history. A change may concern a tenant (a Part 2 data subject), shown by name from the current data                                                                                                                                       |
| Data          | One row a change (`property_changes`): the flat, the user who made it, the kind (the log event, e.g. `transaction.created`), the id of the record it concerned and the time. No amounts, names or other text are stored; they are read from the flat's current data when the change is shown, so a deleted record shows only its kind |
| Recipients    | Everyone with access to the flat, members with a 0 % share included, see the same changes. No processor beyond the hosting of Part 1                                                                                                                                                                                                  |
| Transfers     | None: the data stays in the EU database                                                                                                                                                                                                                                                                                               |
| Retention     | 90 days, deleted by the daily run (`CHANGE_HISTORY_DAYS`); rows older than that are also left out of every read. A flat's rows go with the flat. A deleted account is anonymised, not removed, so its rows stay as _Poistettu käyttäjä_ for the 90 days. Rows made while Plus covered the flat stay when it stops, hidden, until then |
| Security      | Rows are read only through the flat's access check and Plus coverage; the logs hold ids and the kind (the same line as before the history), never names or amounts. The data export has the user's own changes (`muutokset.csv`)                                                                                                      |

### 1.10 Change notifications

|               |                                                                                                                                                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Telling co-owners and members, within seconds, that someone else changed a flat they have access to (`features/change-notifications/`), sent from the saving request after its response                                                             |
| Legal basis   | Contract: a feature of Kotivalo Plus, sent only for a change recorded in the change history (1.9); turned on per device on the account page and can be turned off at any time (1.8)                                                                 |
| Data subjects | The user who made the change (their display name is shown), and the recipients: everyone else with access to the flat who has a device with notifications on (1.8)                                                                                  |
| Data          | The notification carries the change's kind, the actor's display name and the flat's street address, or the number of the actor's changes in a session; no amounts and no tenant names. Nothing about a sent notification is stored                  |
| Recipients    | The push services of 1.8, as for push reminders. The others with access to the flat see the actor's display name on their devices, also on the lock screen; the name was already shown to them in the app, so `TERMS_VERSION` was not raised (#198) |
| Transfers     | As 1.8                                                                                                                                                                                                                                              |
| Retention     | A device's subscription as in 1.8. A push service holds an undelivered notification at most 24 hours                                                                                                                                                |
| Security      | As 1.8. The push `Topic` is a hash of the flat and actor ids, not the ids; the logs hold ids and counts, never names, addresses or endpoints                                                                                                        |

### 1.11 Rent account and reference number

|               |                                                                                                                                                                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose       | The account the rent is paid to and the tenancy's reference number, so that a rent invoice (`features/rent-invoices/`) can be printed for the tenant and the bank recognises the payment                                                                                                                                 |
| Legal basis   | Contract: a feature of Kotivalo Plus; set only on a flat Plus covers, by an owner                                                                                                                                                                                                                                        |
| Data subjects | The account holder, usually the owner or a co-owner, who enters their own name; indirectly the tenant, who is the payer on the invoice (a Part 2 data subject)                                                                                                                                                           |
| Data          | On the tenancy (`tenancies`): the IBAN (`rent_account_iban`), the account holder's name (`rent_account_holder`) and the reference number (`reference`, nine digits drawn at random, unique, kept for the tenancy's life). The PDFs are drawn in the browser and are not stored                                           |
| Recipients    | Everyone with access to the flat who has recording rights, or an owner: they see the account and download invoices. The user gives the PDF to the tenant. No processor beyond the hosting of Part 1                                                                                                                      |
| Transfers     | None: the data stays in the EU database                                                                                                                                                                                                                                                                                  |
| Retention     | As the tenancy: until the user deletes it, the flat or their account; backups 30 days after. The data is hidden, not deleted, when Plus stops covering the flat, and returns with Plus                                                                                                                                   |
| Security      | Read and written only through the flat's access check and Plus coverage; an owner-only write that checks coverage in the same statement (`setRentAccount`). The logs hold ids and the event `tenancy.rent_account_set`, never the account, the holder's name or the reference. The data export has it for a covered flat |

### 1.12 Receipt reading

|               |                                                                                                                                                                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Suggesting an expense's amount, date, category and note from a photo or PDF of a receipt or invoice, on a flat that Kotivalo Plus covers (openspec: receipt-reading)                                                                                                                                                        |
| Legal basis   | Contract: a feature of Kotivalo Plus that the user starts by choosing a file, and can turn off for their account on the receipt card; nothing is read otherwise                                                                                                                                                             |
| Data subjects | Users who record an expense. The file may also show names, addresses and the last digits of a payment card (a vendor's staff, a tenant or a housing company's customers)                                                                                                                                                    |
| Data          | The file's image or PDF, sent in the request; the user's choice (`user.receipt_reading`, on by default, kept with the account); the allowance counters `ai:user:<id>` and `ai:all` (pages read in a day, no content); a log line with the feature, the model, the page count and the duration, never the file or the answer |
| Recipients    | Mistral AI SAS (France), see `subprocessors.md`: only the EU endpoint, never its Files API or batch jobs                                                                                                                                                                                                                    |
| Transfers     | The reading is in data centres in the EU or the EEA. Some of Mistral's own subprocessors are outside it (security, traffic routing, affiliates), under an adequacy decision or the SCCs (its DPA, section 8); see `subprocessors.md`                                                                                        |
| Retention     | Not kept by Mistral after the reading (zero data retention on the organization; training off); last checked: 2026-12-24. The counters: a day's window, removed by the daily cleanup                                                                                                                                         |
| Security      | As 1.3. Over HTTPS with an API key held as a Worker secret (`MISTRAL_API_KEY`); the suggestion is checked by the app and the user before it is saved                                                                                                                                                                        |

## Part 2: Kotivalo as a processor

|               |                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Controllers   | Each user, for the people they record data about                                                                                                                                                                                                                                                                                                                                                                                          |
| Purpose       | Providing the service to the user, on the user's instructions (the terms of use and the app's functions)                                                                                                                                                                                                                                                                                                                                  |
| Data subjects | Tenants and occupants; other people named in documents                                                                                                                                                                                                                                                                                                                                                                                    |
| Data          | Tenant name, optional phone and email, tenancy dates and rents, the reference number printed on the tenant's rent invoice, one-off rents for a month with an optional free-text note (which may name the tenant or the reason for a discount; the form says not to write health or other sensitive details), deposits and their returns, rent payments, documents such as leases (which usually hold the tenant's personal identity code) |
| Recipients    | Everyone with access to the flat; subprocessors (see `subprocessors.md`)                                                                                                                                                                                                                                                                                                                                                                  |
| Transfers     | None for the stored data: D1 and R2 are in the EU. A tenant's name, amounts and dates are emailed only to the user's own address in a reminder (1.7)                                                                                                                                                                                                                                                                                      |
| Retention     | Decided by the user: kept until they delete it, the flat or their account; backups 30 days after. The terms suggest about six years after a tenancy for tax audits                                                                                                                                                                                                                                                                        |
| Breach notice | To the user without undue delay (terms of use)                                                                                                                                                                                                                                                                                                                                                                                            |

## Security measures (art. 32)

- TLS for every connection; Cloudflare encrypts D1 and R2 at rest.
- Private R2 files, served only by the Worker after an access check, with a
  sandboxing CSP and `nosniff` (`server/files/response.ts`).
- Per-flat access checks in every server function; CSRF protection on server
  functions (`src/start.ts`).
- No passwords: emailed one-time codes with expiry and attempt limits; rate
  limits per IP address and email address.
- No personal data in logs (enforced by review and tested with capture
  loggers).
- Daily D1 dumps and hourly R2 copies to an EU bucket by a separate Worker
  (`kotivalo-backup`), kept 30 days; the export token is only in that Worker.
- Production secrets as Worker secrets; deploys only from CI.

## Data subject rights

- Access and portability: _Lataa tiedot_ on the account page (`features/data-export/`).
- Erasure: _Poista tili_ (`features/account/deletion.server.ts`).
- Rectification: in the app.
- Other requests: by email, answered within a month.
