# Subprocessors

Internal. The privacy notice and the terms of use name these; a new
subprocessor means a new version of the terms (`TERMS_VERSION`) and an update
to the notice and `record-of-processing.md`.

Last reviewed: 2026-12-24. Check the links and certifications again before
opening the app to people outside the team.

|                | Cloudflare, Inc.                                                                                                                        | Resend, Inc.                                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it does   | Hosts the app (Workers), the database (D1), files (R2), backups (R2), logs and traces                                                   | Sends the app's emails: sign-in and deletion codes, sharing invitations, reminders                                                                             |
| Data           | Everything in the app                                                                                                                   | Recipient address, message content (an invitation holds the inviter's name and address; a reminder holds a flat's address, a tenant's name, amounts and dates) |
| Region         | D1 and R2 in the EU jurisdiction (`wrangler.jsonc`); the Worker runs at the edge nearest the user; logs may be processed outside the EU | USA; sent emails kept 30 days                                                                                                                                  |
| DPA            | https://www.cloudflare.com/cloudflare-customer-dpa/ (part of the self-serve subscription agreement)                                     | https://resend.com/legal/dpa                                                                                                                                   |
| Transfer basis | EU–US Data Privacy Framework, the 2021 standard contractual clauses as a fallback (both in the DPA)                                     | EU–US Data Privacy Framework (certified since March 2025), the 2021 standard contractual clauses in the DPA as a fallback                                      |
| Plan           | Workers Free                                                                                                                            | Free                                                                                                                                                           |

## Mistral AI SAS (France)

Added with receipt reading (openspec: receipt-reading). Reads a receipt or
invoice for a Kotivalo Plus user: the file's image or PDF is sent in the
request to the EU endpoint `https://api.eu.mistral.ai` (OCR, model
`mistral-ocr-4-1`), never through its Files API or batch jobs.

- Data: the file, which may show names, addresses and the last digits of a
  payment card. The answer (amount, date, vendor, category) comes back and is
  not logged.
- Region: the EU endpoint; processed in data centres in the EU or the EEA.
- Retention: none after the reading; the organization's zero data retention
  is on and training on the data is off. **Checked by hand in the Mistral
  console: not yet (the by-hand step of group 7 in add-receipt-reading). Fill in the date here when it has been.**
- DPA: https://legal.mistral.ai/terms/data-processing-addendum
- Transfer basis: none needed, France and the EEA.
- Plan: pay as you go with a spending limit.

## Not subprocessors

- GitHub: holds the code and CI, no user data. CI runs tests against local
  databases only.
- The guide's demo accounts use example addresses, not real people.
- The browsers' push services (Google FCM, Apple, Mozilla, Microsoft WNS):
  recipients of push reminders, not processors. The browser picks the
  service; the payload is encrypted end to end (RFC 8291), so the service
  can't read it. See the record of processing, 1.8.
