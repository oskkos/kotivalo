# Subprocessors

Internal. The privacy notice and the terms of use name these; a new
subprocessor means a new version of the terms (`TERMS_VERSION`) and an update
to the notice and `record-of-processing.md`.

Last reviewed: 2026-12-09. Check the links and certifications again before
opening the app to people outside the team.

|                | Cloudflare, Inc.                                                                                                                        | Resend, Inc.                                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it does   | Hosts the app (Workers), the database (D1), files (R2), backups (R2), logs and traces                                                   | Sends the app's emails: sign-in and deletion codes, sharing invitations, reminders                                                                             |
| Data           | Everything in the app                                                                                                                   | Recipient address, message content (an invitation holds the inviter's name and address; a reminder holds a flat's address, a tenant's name, amounts and dates) |
| Region         | D1 and R2 in the EU jurisdiction (`wrangler.jsonc`); the Worker runs at the edge nearest the user; logs may be processed outside the EU | USA; sent emails kept 30 days                                                                                                                                  |
| DPA            | https://www.cloudflare.com/cloudflare-customer-dpa/ (part of the self-serve subscription agreement)                                     | https://resend.com/legal/dpa                                                                                                                                   |
| Transfer basis | EU–US Data Privacy Framework, the 2021 standard contractual clauses as a fallback (both in the DPA)                                     | EU–US Data Privacy Framework (certified since March 2025), the 2021 standard contractual clauses in the DPA as a fallback                                      |
| Plan           | Workers Free                                                                                                                            | Free                                                                                                                                                           |

## Not subprocessors

- GitHub: holds the code and CI, no user data. CI runs tests against local
  databases only.
- The guide's demo accounts use example addresses, not real people.
- The browsers' push services (Google FCM, Apple, Mozilla, Microsoft WNS):
  recipients of push reminders, not processors. The browser picks the
  service; the payload is encrypted end to end (RFC 8291), so the service
  can't read it. See the record of processing, 1.8.
