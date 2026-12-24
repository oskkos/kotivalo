## Why

Typing in each receipt's amount, date and category is the slowest part of recording costs, and the purchase page already promises it under *Tulossa Plussaan* (#132). Several more AI features wait behind it (#133–#137, #203), and they need one provider, one cost limit and one privacy text. Building those parts with the first feature that uses them (#131) keeps them shaped by a real caller.

The provider was chosen by a test on 2026-12-24, reported on #131: Mistral OCR 4.1 on Mistral's EU endpoint read 13 real Finnish receipts and invoices with no wrong values, where Workers AI's models and Mistral's smaller ones got 7–18 values wrong. A second run on 19 files told the document's kind (a receipt, an invoice, a housing charge invoice or something else) right for all of them. Zero data retention is on for the Mistral organization, and training on API calls is off.

## What Changes

- **Shared AI services** (new, #131):
  - One provider, Mistral, called only at `api.eu.mistral.ai`, with the file inside the request.
  - A daily allowance of 20 pages per user, shared by every AI feature, and a daily cap for all users together. The limit is told on the purchase page and in the user guide, and when it is used up the receipt card says when readings come back.
  - The failures and log lines every AI feature uses.
  - A capture provider, so local runs, tests and CI never call Mistral, and a setting that turns AI off.
- **Reading a receipt into the entry form** (new, #132):
  - The receipt card moves from the bottom of the entry form to its top, for everyone.
  - On a flat Kotivalo Plus covers, choosing a photo or PDF for a new expense reads it by itself. The fields the user hasn't changed are filled in and marked *Kuitista*: the amount, the category and the date, with a short description and the vendor going in the note (`Suihkuletkun vaihto · LV-Huolto J.Kork`). A file over 2 MB is attached without reading.
  - The form stays usable during the reading, which usually takes 2–3 seconds.
  - What is filled in depends on the document's kind:
    - an invoice gives no date, because it doesn't show the day it was paid
    - a housing charge invoice fills in nothing and points to the flat's documents, because the charges are computed from their periods and would be deducted twice
    - anything else fills in nothing
  - A wrong-looking value (a negative or out-of-range amount, a future date, a date before the ownership) is left out.
  - On a flat no Plus covers, the card says on a line with the Plus mark that Kotivalo Plus fills in the entry from the receipt.
- **Plus texts**:
  - The purchase page gets a sixth benefit, receipt reading, and loses it from *Tulossa Plussaan*.
  - The account page's Plus card lists it among what Plus includes.
- **Privacy**:
  - Mistral AI becomes a subprocessor in the privacy notice and the record of processing.
  - The terms of use say that a reading is a suggestion the user checks.
  - `TERMS_VERSION` goes from 3 to 4, which asks every user to accept the terms again.

Not in this change: reading for income entries and for edited entries, bringing the file along to the documents page, the bottom bar's photo-first flow (#132 names it; it changes the form's order and is left to a change of its own), and the other AI features.

## Capabilities

### New Capabilities

- `ai-services`: the AI provider and where it processes data, the daily AI allowance, what happens when the provider fails, and what AI calls log.
- `receipt-reading`: reading a receipt or invoice into a new expense on the entry form, what is filled in by document kind, the housing charge invoice, failures and the Plus line.

### Modified Capabilities

- `transactions`: "Attaching a receipt" (the receipt card is the form's first section).
- `plus`: "The Kotivalo Plus card on the account page" (lists receipt reading) and "The Plus mark in the app" (the entry form's Plus line).
- `plus-subscription`: "The purchase page" (six benefits; receipts leave *Tulossa Plussaan*).
- `privacy`: "The privacy notice" (Mistral AI as a recipient) and "The terms of use" (readings are suggestions).

## Impact

- **Tables**: none. A reading is not stored. The allowance uses the existing `rate_limit` counters, and its window is a day, within `LONGEST_LIMIT_WINDOW_SECONDS`.
- **UI screens**:
  - The entry form (`TransactionForm.tsx`), new and edited: the receipt card moves to the top, and the reading's states and marks are added. The canvas's *Uusi kirjaus* screen has the receipt at the bottom; this change departs from it on purpose, agreed in the #131 exploration.
  - The purchase page `/plus` and the account page's Plus card. No new screen.
- **Code**:
  - `src/server/ai/` (the interface) and `src/server/platform/ai.server.ts` (Mistral over `fetch`, and the capture).
  - The context's `ai`.
  - `features/receipt-reading/`, and the entry form's options (which flats Plus covers).
  - `consumeLimit` gets a weight.
  - The privacy and terms content.
- **Dependencies**: none. Mistral's SDK is not used.
- **Settings**:
  - `AI_PROVIDER` in all three environments: `capture` locally, `mistral` on staging and in production, `off` to turn it off.
  - The secret `MISTRAL_API_KEY` in production's and staging's `secrets.required`.
- **By hand (the user), before the merge**:
  - Set `MISTRAL_API_KEY` on production and staging.
  - Set a monthly spending limit in Mistral's console.
  - Check again that zero data retention is on and training is off.
- **Personal data**: no new stored data. A new recipient: the receipt's image or PDF goes to Mistral AI, processed in the EU or EEA and not kept. This changes the privacy notice, `PRIVACY_DATE`, the record of processing and `TERMS_VERSION`.
- **Free plans**: no new Cloudflare product, and no Workers AI. Sending the file is measured on staging for the Free plan's CPU limit (design.md, Risks).
- **Cost**: 0.55 ¢ a page, at most 13 ¢ a user a day under the allowance.
