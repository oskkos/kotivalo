# Subprocessors

Internal. The privacy notice and the terms of use name these; a new
subprocessor means a new version of the terms (`TERMS_VERSION`) and an update
to the notice and `record-of-processing.md`.

Last reviewed: 2026-12-24; Stripe 2027-01-01. Check the links and certifications again before
opening the app to people outside the team.

|                | Cloudflare, Inc.                                                                                                                        | Resend, Inc.                                                                                                                                                                                                                                                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What it does   | Hosts the app (Workers), the database (D1), files (R2), backups (R2), logs and traces                                                   | Sends the app's emails: sign-in and deletion codes, sharing invitations, reminders, the order confirmation and the confirmation of a withdrawal                                                                                                                                                                                      |
| Data           | Everything in the app                                                                                                                   | Recipient address, message content (an invitation holds the inviter's name and address; a reminder holds a flat's address, a tenant's name, amounts and dates; an order confirmation holds the price, interval and dates; a withdrawal's confirmation holds the name given on the notice, its time, the purchase date and the price) |
| Region         | D1 and R2 in the EU jurisdiction (`wrangler.jsonc`); the Worker runs at the edge nearest the user; logs may be processed outside the EU | USA; sent emails kept 30 days                                                                                                                                                                                                                                                                                                        |
| DPA            | https://www.cloudflare.com/cloudflare-customer-dpa/ (part of the self-serve subscription agreement)                                     | https://resend.com/legal/dpa                                                                                                                                                                                                                                                                                                         |
| Transfer basis | EU–US Data Privacy Framework, the 2021 standard contractual clauses as a fallback (both in the DPA)                                     | EU–US Data Privacy Framework (certified since March 2025), the 2021 standard contractual clauses in the DPA as a fallback                                                                                                                                                                                                            |
| Plan           | Workers Free                                                                                                                            | Free                                                                                                                                                                                                                                                                                                                                 |

## Mistral AI SAS (France)

Added with receipt reading (openspec: receipt-reading) and also used for
charge invoices (openspec: charge-invoice-reading). Reads a receipt, an
invoice or a housing company's charge invoice for a Kotivalo Plus user: the
file's image or PDF is sent in the request to the EU endpoint `https://api.eu.mistral.ai` (OCR, model
`mistral-ocr-4-1`), never through its Files API or batch jobs.

Also used to answer a tax question for a Kotivalo Plus user (openspec:
tax-help): the question's text and sections of the Tax Administration's
guidance are sent to the EU endpoint's chat completions
(`https://api.eu.mistral.ai/v1/chat/completions`; models `mistral-small-2603`
and `mistral-large-4-0`), with no prompt cache key. Mistral's zero data
retention documentation lists `/v1/chat/completions` as covered. Neither the
question nor the answer is stored by Kotivalo (1.13).

- Data: the file, which may show names, addresses and the last digits of a
  payment card. The answer (amount, date, vendor, category; for a charge
  invoice the periods and the lines' names and amounts) comes back and is not
  logged; a charge invoice's answer is stored with its document (1.12).
- Region: the EU endpoint; processed in data centres in the EU or the EEA.
- Retention: none after the reading; the organization's zero data retention
  is on and training on the data is off. Last checked
  by hand in Mistral's console: 2026-12-24.
- DPA: https://legal.mistral.ai/terms/data-processing-addendum
- Transfer basis: the reading itself is in the EU or the EEA. Mistral's list of
  subprocessors (https://trust.mistral.ai/subprocessors, read 2026-12-24) also
  has some outside it that apply to all its products: Cloudflare (traffic
  routing, "Worldwide", "Local to Customer"), CrowdStrike (security, EEA and
  United States) and Mistral's affiliates, some of them outside the EEA. The
  list doesn't say which of them handle a file sent to the EU endpoint. The DPA
  (effective 2026-07-27, section 8) allows transfers under an adequacy decision,
  the standard contractual clauses or other adequate safeguards.
- Changes: Mistral emails subscribers of the list about a new subprocessor;
  objections within 10 days of the notice (DPA, section 7).
- Plan: pay as you go with a spending limit.

## Stripe Payments Europe, Limited (Ireland)

Added with the opening of selling (openspec: plus-subscription): payments,
subscriptions, receipts and refunds of Kotivalo Plus.

- Two roles (data processing agreement, last updated 2026-09-28): a
  **processor** when it provides its services to Kotivalo, and a **controller**
  of its own for fraud monitoring, anti-money-laundering and know-your-customer
  duties, its other legal duties and choosing banks and payment methods.
- Data: the user's email address, language and random user id, sent when they
  go to pay, and a new email address when they change it; the card details, given on Stripe's own page; invoices, payments
  and refunds.
- Contracting entity for Finland: Stripe Payments Europe, Limited (services
  agreement, section 12, modified 2026-09-28), with Stripe Technology Europe,
  Limited as an additional party for regulated financial services.
- Region: data is transferred to Stripe, LLC in the United States.
- Retention: the agreement states no fixed periods.
- Services agreement: https://stripe.com/legal/ssa
- DPA: https://stripe.com/legal/dpa
- Transfer basis: EU–US Data Privacy Framework (Stripe, LLC states that it is
  certified, https://stripe.com/legal/data-privacy-framework, effective
  2026-04-28; the certification list not checked), the standard contractual
  clauses as a fallback.

## Not subprocessors

- GitHub: holds the code and CI, no user data. CI runs tests against local
  databases only.
- The guide's demo accounts use example addresses, not real people.
- The browsers' push services (Google FCM, Apple, Mozilla, Microsoft WNS):
  recipients of push reminders, not processors. The browser picks the
  service; the payload is encrypted end to end (RFC 8291), so the service
  can't read it. See the record of processing, 1.8.
