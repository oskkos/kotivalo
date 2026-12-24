## Context

The entry form takes an optional receipt that goes to the Worker only when the entry is saved (`createTransaction`, FormData). The receipt card is the form's last section. The purchase page promises receipt reading under *Tulossa Plussaan*.

#131 planned a Workers AI adapter with the provider chosen per task. Two tests on 2026-12-24, both reported on #131, replaced that plan:

- **Accuracy.** Mistral OCR 4.1, with a document annotation in a JSON schema, read 13 real receipts and invoices with no wrong value. The next best, Mistral Large 4, had 1 wrong value; Workers AI's models and Mistral's small ones had 7–18. The test script is in `~/kuittitesti/`, outside the repository, because its photos are personal data.
- **Document kind.** A second run on 19 files told the kind right for all of them. The date rule "the day it was paid" took the payment date from an invoice marked as paid. One till receipt's category varied between the two runs.
- **Long PDFs.** A third test with made-up invoices, in which every page but the last ended in a subtotal:

  | PDF | Pages asked for | Total | Pages charged |
  | --- | --- | --- | --- |
  | 1 page | 0–3 | right | 1 |
  | 4 pages | 0–1 | null | 2 |
  | 4 pages | 0–3 | right | 4 |
  | 6 pages | 0–3 | null | 4 |

  Pages the PDF doesn't have are skipped without an error and not charged, and a total outside the pages read came back null, not as a subtotal.
- **Description.** A fourth run also asked for a description of 2 to 6 words. The 19 files got usable ones (`Suihkuletkun vaihto`, `Vesilasku, käyttö- ja jätevesi`), and no other field got worse. Of four files asked for in Swedish, one description was half Finnish (`Vaihto av duschslang`) and one stayed Finnish.
- **Speed and price.** A reading took 2–3 s for one file and costs 0.55 ¢ a page on the EU endpoint.
- **Data handling.** Only `api.eu.mistral.ai` processes in the EU or EEA. Zero data retention is on for the organization, covering `/v1/ocr` and `/v1/chat/completions` but not the Files API, batch jobs, Studio or public previews. Training on API calls is off.

Constraints from CLAUDE.md:

- Only `platform/` reads settings and secrets.
- No Node dependencies.
- Nothing in tests or CI calls a third party.
- Logs carry no personal data or amounts.
- A new subprocessor raises `TERMS_VERSION`.

## Goals / Non-Goals

**Goals:**
- A reading fills in a new expense on a phone in a few seconds, and never makes the form worse than it is today.
- One provider, one allowance and one set of failures and log lines, ready for #133–#137 and #203.
- A wrong value that looks right is the failure to avoid: leaving a field empty is always allowed.

**Non-Goals:**
- Reading incomes, edited entries, documents (#133, #134) or speech (#135).
- The bottom bar's photo-first flow (#132): the form's flat choice stays where it is.
- Storing a reading, or which fields came from one.
- Per-field confidence (decision 3).
- Taking the file along to the documents page.

## Decisions

### 1. `src/server/ai/` holds the interface; the provider lives in `platform/`

The pattern is the same as email and push:

```ts
// src/server/ai/ai.ts
export interface ReadRequest {
  feature: 'receipt'            // grows with #133, #134, #203
  file: { bytes: Uint8Array; contentType: UploadType }
  instructions: string          // the feature's prompt
  schema: JsonSchema            // the feature's answer, as JSON Schema
}
export interface Reading { answer: unknown; pages: number; model: string }
export type ReadDocument = (request: ReadRequest) => Promise<Reading>
export type AiFailure = 'rate_limited' | 'unavailable' | 'rejected' | 'unauthorized' | 'quota'
export class AiError extends Error { constructor(readonly failure: AiFailure, …) }
export const MAX_PDF_PAGES = 4
```

- The context gets `ai: { readDocument: ReadDocument } | undefined`, which is `undefined` when `AI_PROVIDER` is `off`.
- The prompt and the schema belong to the feature, because they hold domain knowledge (the categories and their 7H meaning). The provider only knows how to send a file and a schema.
- **Alternative:** a domain-shaped `readReceipt(file)` in `platform/`. Rejected, because it puts the categories in the platform and needs a new platform function for each feature.

`src/server/ai/` joins the server core in `LAYERS` (`scripts/docs/layers.ts`), as `src/server/billing/` did.

### 2. Mistral OCR 4.1 with a document annotation, over `fetch`

`platform/ai.server.ts`, `createMistralAi({ apiKey, fetch, log, now })`:

- **The request:**
  - `POST https://api.eu.mistral.ai/v1/ocr`, with the address a constant and not a setting
  - model `mistral-ocr-4-1`
  - `document`:
    - an image as `{ type: 'image_url', image_url: 'data:<type>;base64,…' }`
    - a PDF as `{ type: 'document_url', document_url: 'data:application/pdf;base64,…' }` with `pages: [0, 1, 2, 3]`, whatever its length
  - `document_annotation_format: { type: 'json_schema', json_schema: { name, schema, strict: true } }`
  - `document_annotation_prompt: instructions`
  - `include_image_base64: false`
  - the header `Authorization: Bearer <MISTRAL_API_KEY>`, and `AbortSignal.timeout(20_000)`
- **The answer:** `document_annotation` (a JSON string) parsed into `answer`, `usage_info.pages_processed` into `pages`, and the model's name.
- **Failures:** the status classes of the spec map to `AiError`. A body that doesn't parse is `unavailable`.
- **Logging:** `ai.call_succeeded` and `ai.call_failed` are logged here with the feature, the model, the pages and the duration, so every feature gets them alike.
- **Base64:** `Uint8Array.prototype.toBase64()`, which workerd has at the compatibility date `2026-11-13` (checked on 2026-12-24).

**Alternatives:**
- Mistral's SDK: a dependency for one request.
- Large 4 through chat completions: it needs our own image handling and had one wrong vendor in the test.
- AI Gateway in front: it can't be restricted to the EU (comment on #131), so it is left out.

### 3. No per-field confidence: null means unsure

#131's plan had a confidence per field. OCR 4.1's `confidence_scores_granularity` scores how well the text was read, per page or word, not whether the right number was picked as the total. The test's zero wrong values came from the prompt's rule "null when unsure; a wrong value is worse than null", together with our own checks of each value (decision 5). The interface therefore has none, and the request doesn't ask for the scores.

### 4. `AI_PROVIDER` and the capture provider

| Value     | Where                     | What it does                                       |
| --------- | ------------------------- | -------------------------------------------------- |
| `capture` | top level (local, tests, CI) | fixed answers, the requests kept in `capturedReadings` |
| `mistral` | `env.production`, `env.staging` | decision 2, with the secret `MISTRAL_API_KEY`  |
| `off`     | anywhere, by hand         | `ai` is `undefined`; no feature offers AI            |

- `MISTRAL_API_KEY` goes in `secrets.required` of production and staging, so a deploy without it fails.
- `src/wrangler-config.test.ts` checks that production uses `mistral` and never `capture`.
- **Choosing the capture's answer:** the request's header `x-test-reading`, honoured only by the capture, as `x-test-payments` is by the fake:
  - `receipt`, the default: `kind: receipt`, 64.15, 2026-11-14, `Rauta-Esimerkki Oy`, `Seinämaali ja maalitela`, `annual_repair`
  - `invoice`: 121.36, 2026-05-18, `LV-Huolto J.Kork`, `Suihkuletkun vaihto`, `annual_repair`
  - `housing_charge`, `other` and `empty` (a receipt with every field null)
  - `negative`, `future` and `no_category`
  - `fail` (`unavailable`) and `slow` (answers after 1.5 s, so a browser test can act while the reading runs)

  The capture's fixed date is before today and after the e2e helpers' default ownership start (`01/01/2020`).

  There is no answer for a used-up allowance: the allowance is the feature's, checked before the provider is called. The browser test reaches it for real by replacing the photo 21 times, each reading answering at once.
- **Staging** uses `mistral` with its own key, so a phone can try real readings before production. Its demo accounts get Plus as they do now.

### 5. The feature turns the answer into a suggestion with pure functions

`features/receipt-reading/`:

- **`instructions.ts`:**
  - `receiptInstructions(locale)`, the prompt in English as tested: the kinds, the amount after discounts and VAT included, the date paid, the vendor as printed, the expense categories with a sentence each from `CATEGORIES`, and "null when unsure".
  - `receiptAnswer`, a Zod schema of the answer: `kind` from four values; `total`, `date`, `vendor`, `category` and `description` each nullable.
  - Its JSON Schema made with `z.toJSONSchema()`, with a test that it is strict: every property required and no additional properties, as the test's schema was.
- **The description** is part of the instructions, in the request's language: what was bought or done, 2 to 6 words, at most 60 characters, no vendor, amount, date, address, person's name or product code. `suggestion.ts` joins it and the vendor with ` · `, and leaves it out when it is over 80 characters.
- **`suggestion.ts`:**
  - `toSuggestion(answer, { today, ownedFrom })` returns `{ kind, amount: cents | null, date: IsoDate | null, category: ExpenseCategory | null, note: string | null }`.
  - Each value goes through the checks of the spec's "What a receipt reading fills in", reusing the transaction schema's rules (amount range, date bounds, note length), and the kind's rule then empties fields.
  - Euros go to cents with `Math.round(total * 100)` only when that gives the same two-decimal number back. Otherwise the amount is null.
  - Unit tests per scenario.
- **`prefill.ts`:**
  - `applySuggestion(values, changed, suggestion)` returns `{ values, filled }`. It changes only the fields not in `changed`, and only to non-null values.
  - The note is filled in only when the user hasn't changed it.
  - Unit tests.

**Alternative:** a stricter model prompt alone. Rejected: our checks are deterministic and testable, the model isn't.

### 6. A server function of its own; the file goes up twice

`readReceipt` (POST, FormData: `propertyId`, `receipt`) in `features/receipt-reading/functions.ts`. The logic is in `reading.server.ts`, with its dependencies passed in, as `transactions.server.ts` does:

1. The session.
2. The flat's recording access: `sharing.recordingAccess(user, flat)` with `canRecord`. A refusal mirrors `createTransaction`'s: `property_not_found` or `sharing_owner_only`.
3. Coverage: `plans.isCovered(flat)`, or the refusal `reading_not_available`.
4. `ai` exists, or the refusal `reading_unavailable`.
5. The size against `MAX_READING_BYTES` (2 MB, in `src/lib/`): `reading_file_too_large`. Then `checkUpload(bytes)`: `receipt_unsupported_type`. The browser checks the size too and doesn't send a larger file.
6. The allowance (decision 7).
7. `ai.readDocument(...)`. An `AiError` becomes `reading_unavailable`.
8. `receiptAnswer.safeParse`, with a failure counted as an empty reading. Then `toSuggestion`, with `ownedFrom` the flat's first ownership period's start and `today` in Finland.

The answer is `{ ok: true, suggestion } | { ok: false, reason }`. With `reading_limit_reached` it also has `availableAt`, the end of the user's window as an ISO instant.

The browser sends the same resized file it will send on save. The other way would keep the file in R2 at reading time and have the save point to it, which needs a temporary key, an access check on the reference and the cleanup of orphans, all for 0.5–1 MB less mobile data.

The refusal codes `reading_unavailable`, `reading_limit_reached`, `reading_file_too_large` and `reading_not_available` are the feature's own (`ReadingRefusal`), with messages `receipt_reading_<code>`. They are shown in the receipt card as a status line, never as a field error or an alert, because they don't stop saving. So they don't go in `FieldReason` or `AlertReason`.

### 7. The allowance counts pages with `consumeLimit`

- `consumeLimit` gets an optional `amount` (default 1): the upsert adds `amount` instead of 1, in one statement as now. Its Workers tests get a case for it.
- Two keys, `ai:user:<userId>` (max 20) and `ai:all` (max 3000), both with a window of 86,400 s. The per-user key is consumed first, so a user over their own allowance doesn't use the shared one.
- One page is counted on both keys before the call, because a PDF's length is known only from the answer. After it, `pages - 1` more is added when the provider read several (`usage_info.pages_processed`), without refusing anything. A user can so go over by at most three pages, and a one-page PDF costs one page.
- `availableAt` comes from `consumeLimit`'s `retryAfterSeconds`. A pure function tells whether it is today or tomorrow in Finland. The window isn't a calendar day, so a bare "tomorrow" would mislead.
- The shared cap is refused as `reading_unavailable`: telling a user their readings are used up would be wrong.
- `AI_PAGES_PER_DAY` (20) is one constant in `src/lib/`, which the allowance and the purchase page's message both read. The app shows no running count: few users get near the limit.
- The window equals `LONGEST_LIMIT_WINDOW_SECONDS`, so the cleanup and the privacy texts stay as they are.

Worst case for one user: 23 pages × 0.55 ¢ = 13 ¢ a day, about 3.80 € a month. That is below the monthly price of 4.90 € and below 49 € a year spread over 12 months.

**Alternatives:**
- Counting readings: a four-page PDF would cost four times an image.
- Counting every PDF as the most it can be: a one-page PDF, the usual one, would use four pages.
- Reading two pages: a longer invoice's total would be missed (the test above). Four pages cost at most 2.2 ¢.
- A monthly allowance: its window is past `LONGEST_LIMIT_WINDOW_SECONDS`, which would raise the terms for a counter.

### 8. The form: the card moves up, and the reading is a hook beside the form

- **The card.** `TransactionForm.tsx` renders the receipt card right after the income-or-expense choice. `features/receipt-reading/ReceiptCard.tsx` wraps the shared `FileField` and adds:
  - the switch with its information dialog (decision 10), or the Plus line with `PlusMark`, or nothing when reading is off
  - one status line (`role="status"`) for reading, done, failed, limit, nothing found, a housing charge invoice with its link, or another kind
- **The hook.** `useReceiptReading({ propertyId, onSuggestion })` sends the prepared file with `readReceipt`, once the choice to read is stored, and keeps a sequence number. Only the latest file's answer is applied, and none after the form has submitted.
- **What the user changed.** The form keeps a `changed` set, added to in each field's listener when the change didn't come from a prefill. A flag set around `form.setFieldValue` tells the two apart. A component test checks that a prefill doesn't count as the user's change.
- **The marks.** The *Kuitista* mark is a short line in the field's description (`aria-describedby`), so a screen reader hears it, beside the field's reason when there is one. The category's mark and its "couldn't be told" line sit under the category group, and the invoice line under the date.
- **The page's options.** `getNewTransactionOptions` returns two more values: `readable`, the ids of the offered flats some Plus covers, and `aiOn`. With the flat choice of the bottom bar, the card follows the chosen flat.
- **The browser log.** Saving an entry whose form had a reading logs `receipt_reading.reviewed` with `clientLog`: the kind, how many fields were filled in and how many of them the user changed. It holds counts only. It tells us in production how often the model is corrected, without storing anything.

### 9. Privacy and terms in this change

- `privacy.{fi,sv,en}.ts`: Mistral AI as a recipient, worded as the spec says, and `PRIVACY_DATE`.
- `terms.{fi,sv,en}.ts`: the line that a reading is a suggestion; `TERMS_VERSION` 3 → 4.
- `docs/privacy/record-of-processing.md`:
  - Mistral as a subprocessor: what it receives, where it processes, no retention under zero data retention, training off, its DPA (legal.mistral.ai)
  - that both settings belong to the organization and are checked again before launch and when the plan changes
  - that the file is never sent through the Files API

The tenants' data in a receipt (rare: an invoice addressed to a tenant) is processed for the user as the processor terms already say, through a subprocessor named in the notice. The personal identity code question of #131 belongs to leases (#134), not here.

### 10. The switch, the information and the look of a reading (after trying it on staging)

Decided with the user on 2026-12-24.

- **A switch on the receipt card**, on by default, because the reading is what Plus offers and starts only when a file is chosen. It is the user's choice of where their receipts go, so it is stored on the account (`user.receipt_reading`) and the server follows it too. A device's own storage would forget it on the next device.
- **The word AI is in the switch's label**, because the card no longer names the provider. The provider, the place of processing and the privacy notice are behind the information button, and in the notice itself.
- **Turning it on reads a file already chosen**, or the switch would seem to do nothing.
- **If turning it off can't be stored, the form stays off anyway**: a receipt must not be sent after the user turned the reading off. If turning it on can't be stored, the switch goes back to off, since the server would refuse.
- **Changing the flat keeps the reading** (decided with the user): the receipt's values are the same for every flat, and the pages are already counted.
- **The look:** a light sweeping over the file and glowing field outlines, drawn with CSS only. They don't cover text, so its contrast stays, and `prefers-reduced-motion` stops them.

## Risks / Trade-offs

- **[The Free plan's 10 ms of CPU]**
  - **Risk:** receiving the FormData, base64 of the file, `JSON.stringify` and two counter writes may go over for a large PDF. Waiting for Mistral costs no CPU.
  - **Mitigation:** a file over 2 MB is not read (it is attached as today). A task measures the CPU time of a 1 MB photo and a 2 MB PDF on staging, from Workers Logs' `cpuTime`, and changes the limit in the spec before the archive if needed.
  - **Measured locally** on 2026-12-24 in a bare workerd: the whole process's CPU for receiving the form, base64 and JSON, without the session, the database or Mistral. 0.5 MB took 3 ms, 1 MB 4 ms, 2 MB 10 ms, 5 MB 26 ms and 10 MB 52 ms. Photos fit; large PDFs probably don't.
  - **Measured on staging** on 2026-12-24 from the invocations' `cpuTimeMs`: 67 ms for the first photo and 35 ms for a PDF, then 15, 17 and 17 ms for the same photo read again. Most of the first figure is probably the Worker starting. The files' sizes were not noted.
  - **Decision:** the 2 MB limit stays. Every reading was over 10 ms and none was cut off; the whole app's median in production was 37 ms on 2026-12-16, without limit errors. A smaller file would hardly bring a request under 10 ms. If Cloudflare starts to cut requests off, a reading fails as "When a receipt can't be read" says and the receipt is still attached; the remedy is Workers Paid, for the whole app.
- **[A plausible wrong value]**
  - **Risk:** the test had 19 files, and a real user's faded receipt may read wrong.
  - **Mitigation:** the *Kuitista* marks, the card's "check them" line, empty over guessed values, and `receipt_reading.reviewed` to watch the correction rate. Testing PDFs and faded receipts with real files before Plus is sold stays on #131.
- **[A Mistral setting changes]**
  - **Risk:** zero data retention or the training opt-out are organization settings that can be lost with a plan or organization change.
  - **Mitigation:** README's checklist, and the record of processing says when they were last checked.
- **[Cost from a bug or abuse]**
  - **Risk:** a loop of readings.
  - **Mitigation:** the per-user and shared allowances, and a monthly spending limit in Mistral's console (by hand, README). Credits running out shows as `quota` at `error`, which raises an alert.
- **[The canvas's form puts the receipt last]**
  - **Mitigation:** this change departs from it on purpose, as agreed in the exploration. `CONCEPT.md`'s form description is updated if it says otherwise.
- **[Everyone accepts the terms again]**
  - **Mitigation:** `TERMS_VERSION` 4 shows every user the acceptance page once. Old guide demo accounts hang on it, so the guide capture needs a fresh `GUIDE_DEMO_TAG`.
- **[The description in the note]**
  - **Risk:** it may name something wrong or personal, and the flat's other users see it.
  - **Mitigation:** the instructions leave out people, addresses and amounts, the note is marked *Kuitista*, and the user can change it before saving. A Swedish or English description can keep a Finnish word.
- **[Text of a receipt in a prompt]**
  - **Risk:** a receipt could carry text that tries to steer the model.
  - **Mitigation:** the answer is a strict schema, every value is checked by us, nothing is saved without the user, and a reading has no tools or other data. The worst case is a wrong suggestion.

## Migration Plan

1. Merging deploys with `AI_PROVIDER` `mistral` in production. Before the merge, the user:
   - sets `MISTRAL_API_KEY` on production and staging (`wrangler secret put MISTRAL_API_KEY --env production|staging`)
   - sets the spending limit
   - checks zero data retention and the training switch
2. One migration adds `user.receipt_reading`, on by default, so the previous version keeps working. The terms' version bump asks users to accept on their next page.
3. **Rollback:** set `AI_PROVIDER` to `off` and deploy, or roll back the Worker. Only the user's choice is stored, in a column the previous version ignores, so nothing needs undoing. Rolling back past this change brings back `TERMS_VERSION` 3, which users have already passed, so they aren't asked again.

## Open Questions

- Whether a file close to 2 MB costs clearly more CPU than the ones measured: the sizes read on staging were not noted. The limit stays for now (Risks).
- The Swedish and English wording of the card's lines and the *Kuitista* mark, which the translate skill researches. Whether "receipt reading" becomes a term bank entry is decided there.
