## Context

`add-receipt-reading` (#131, #132) built the AI parts: the `Ai` interface and Mistral OCR 4.1 on the EU endpoint (`server/ai/ai.ts`, `platform/ai.server.ts`), the capture provider with `x-test-reading`, the allowance of 20 pages a day per user and 3000 for all (`features/receipt-reading/reading.server.ts`), the account switch `user.receipt_reading` and the receipt card. A receipt's reading is never stored; it fills in a form.

A charge invoice differs: its result is a set of changes to the flat's charge periods, reviewed later on the document and possibly by another owner, so the reading is stored. The charges live in two features: the maintenance and financing charges in `recurring-amounts` (`recurring_amounts`, `financing_charges`, `recurring_amount_exceptions`) and the usage charges in `usage-charges` (`usage_charges`, `usage_charge_amounts`, `usage_charge_exceptions`). Both write periods through `periodWrite` (`server/db/periods.ts`), whose `PeriodChange` is a list of guarded statements that can join a larger `atomicBatch`.

The decisions agreed on #133 (comment "Design decisions for part 1", 2026-12-25) are the starting point; this document turns them into code and adds what they left open. The test kit is in `~/kuittitesti/` (`sekalaiset.ts`); its documents are personal data and never enter the repository.

## Goals / Non-Goals

**Goals:**
- Read a charge invoice once, store the checked reading, and compute the suggestion from it and the flat's current charges on every view.
- Accept every suggested change in one request, recorded as one change and one notification.
- Keep the matching and the comparison pure and covered by Vitest, as the other period calculations are.
- Share the allowance, the switch and the provider with receipts, with no second copy.

**Non-Goals:**
- The financing charge treatment, unit prices from notices, more than four pages (change 2).
- Reading a document of another kind, reading a document again, reading in the background without the page open.
- Exporting the readings in the data export: they are derived from the document, which is exported.

## Decisions

### 1. A feature of its own, `features/charge-invoice-reading/`

The reading, the suggestion, the card, the correction page and the accept live in one folder matching the new spec. It imports the documents, recurring-amounts and usage-charges repositories, as `documents.server.ts` imports change history and Plus today. Neither charge feature imports it back.

*Alternative:* inside `documents/` — rejected, it would make the documents feature depend on both charge features.

### 2. Two tables

```
charge_invoice_readings
  document_id   text PK → property_documents.id ON DELETE CASCADE
  reading       text     -- JSON, the shape of decision 4, with corrections
  pages         integer  -- pages the provider counted
  model         text
  read_at       instant
  reviewed_at   instant? -- set when the correction page is saved
  updated_at    instant

charge_invoice_names
  id                  id()
  property_id         → properties.id ON DELETE CASCADE
  name                text   -- normalised printed name (decision 6)
  financing_charge_id → financing_charges.id ON DELETE CASCADE, nullable
  usage_charge_id     → usage_charges.id ON DELETE CASCADE, nullable
  unique (property_id, name); check: exactly one of the two ids is set
```

The JSON is parsed and written only in TypeScript (Zod on read), never queried with SQLite JSON functions, so it stays portable. A reading row exists only after a successful reading: a failure stores nothing, so the button stays. The insert is `ON CONFLICT DO NOTHING` and guarded by the document still being the flat's and of the kind `charge_notice`, so a second concurrent reading doesn't overwrite the first.

*Alternative:* a column on `property_documents` — rejected: it widens a table every document has for a feature only one kind uses. A column `invoice_name` on the charges — rejected: two tables to alter, and the memory belongs to this feature.

### 3. The prompt and the schema as tested

The prompt and JSON Schema of `~/kuittitesti/sekalaiset.ts` (61 of 63 right) are used as they are, in English: the kinds `charge_invoice`, `charge_notice`, `charge_proposal`, `other`; `company`, `unit`, and `periods` with `start`, `end`, `monthly_total` and `lines` (`type`, `name`, `premises`, `unit_price`, `basis`, `quantity`, `monthly_amount`). `premises`, which the suggestion doesn't use, stays, because the tested accuracy came with it; `basis` is used only for a new water charge (decision 7). The schema is written in Zod (`instructions.ts`) and converted with `z.toJSONSchema()`, strict, as the receipt's is. The language of the request doesn't matter: names are taken as printed.

### 4. What is stored: the checked reading, not the raw answer

`toStoredReading(answer)` (pure) checks every value and keeps:

- `kind`; `company` and `unit`, trimmed, at most 100 characters, or null
- per period: `start` and `end` as valid ISO dates or null, `total` in cents or null
- per line: `type`, `name` (trimmed, at most 100 characters), `amount` and `unitPrice` in cents, each only when the euros convert to whole cents and lie between 0 and 99 999,99 €, `quantity` as a positive number or null, `basis` (what the unit price is for) or null when unknown or not stored
- per line, once corrected (decision 9): `target` (`maintenance`, a financing charge's id, a usage charge's id, `new` or `skip`) and an `amount` the user typed; per period, a corrected `start`

Lines of 0 € are dropped (the invitation's misread). Values out of range become null rather than failing the reading; an answer that doesn't parse is stored as nothing found (`kind: other`, no periods) and logged `charge_invoice.answer_invalid` at `warn`. The stored JSON has a `version: 1`, so change 2 can widen it.

### 5. Reading: started by the browser, once

`readChargeInvoice({ propertyId, documentId })` (server function) runs, in order: the recording check (`recordingCheck`), the document being the flat's and of the kind `charge_notice` (`document_not_found` otherwise), Plus coverage and the switch (`reading_not_available`), `context.ai` (`reading_unavailable`), an existing reading (returned as it is, nothing sent), the stored file's size against `MAX_READING_BYTES` (`reading_file_too_large`, from the row before the file is fetched), then the allowance's first page, the file from `FileStorage`, the provider, the other pages, `toStoredReading` and the insert. Each refusal sends nothing and counts nothing, as for receipts.

The add form, after saving a `charge_notice` with the switch on for a flat it may read, navigates to the details page with the router state `{ readCharges: true }`; the card starts the reading when that state is set and the document has no reading. A reload during the reading may start a second one, which costs its pages but stores nothing new (decision 2).

*Alternative:* reading inside `addDocument` — rejected: the save would wait several seconds, and a failed reading would look like a failed save. Reading after the response with `afterResponse` — rejected: the page would have to poll for the result.

### 6. The allowance moves to `server/ai/allowance.ts`

`userAllowance`, `sharedAllowance`, `countFirstPage` and `countOtherPages` move out of `receipt-reading/reading.server.ts` unchanged, with `consumeLimit` passed in. Both features call them, so the 20 pages are shared by construction. `ReadRequest.feature` becomes `'receipt' | 'charge_invoice'`, which the provider's log lines carry.

### 7. Matching a line to the flat's charges (pure, `match.ts`)

A printed name is normalised before any comparison: lower case, the flat's apartment number and the reading's unit removed, groups of three or more digits removed (accounting codes), the generic words of a financing charge removed (*rahoitusvastike*, *pääomavastike*, *finansieringsvederlag*, *kapitalvederlag*), punctuation and repeated spaces collapsed. A one- or two-digit number stays, so *Pääomavastike 4* and *Pääomavastike 5* differ.

| Line type | Counterpart, in order |
|---|---|
| `maintenance` | the maintenance charge |
| `extra_maintenance` | the maintenance charge's month (decision 8) |
| `financing` | the line's corrected target; the charge remembered for its name; a financing charge with the same normalised name; the one in effect when the flat has exactly one and the period has exactly one financing line; the only one with the same amount; otherwise a choice is needed |
| `water` | the flat's water usage charge in effect; with several, as for parking |
| `parking`, `sauna` | the sum of the flat's usage charges of that kind in effect; equal sums match as a whole; a different sum with one charge matches it; with several, a choice is needed |
| `telecom`, `other` | a usage charge of the kind `other`, matched as a financing charge is (corrected target, remembered name, same description, same amount) |
| `project` | none: mentioned only |

The rule "exactly one and one" is not in the table agreed on #133: it is added because the commonest flat has one financing charge, and printed names (*Pääomavastike 1*) rarely equal the name the user gave (*Putkiremontti*). Remove it if the user disagrees.

A per-occupant water charge is compared by its unit price: the line's `unitPrice`, or `amount / quantity` when that is whole cents. A fixed one is compared by the monthly amount. When the line's quantity differs from the occupants in the period's first month ("Usage charges of a month"), it is mentioned only.

A new usage charge is per occupant for water only when the line's `basis` is `person` and its unit price times its quantity is its amount, otherwise fixed at the monthly amount (5,50 € × 8 m³ is not a price per occupant). Matching an existing charge never uses the basis. An amount the user corrects keeps the basis, and the unit price becomes the amount over the quantity, or over the occupants in the compared month when the line has none, when that is whole cents; `other` for telecom and other lines, with the cleaned printed name (as printed, the code and unit removed, at most 60 characters) as its description. A new financing charge gets the cleaned printed name; if that is taken by an ended charge, the line needs a choice.

### 8. What is suggested (pure, `suggest.ts`)

`suggestChanges(reading, flat)` takes the stored reading and the flat's data (charges, usage charges, exceptions, ownership start, apartment number, housing company, occupants by month), and returns the changes, the mentions, the blocking problems, the warnings and a `key`. It walks the periods in order and applies each period's changes to its working copy of the flat's sequences before comparing the next, so an invoice with June and July periods suggests June's and then July's against June's.

Each line is compared in the period's first month (the first of the month its `start` falls in) against the counterpart's periods' amount, never a one-off amount:

| Situation | Change |
|---|---|
| same amount | none |
| differs, latest period starts before the month | new amount from the month |
| differs, latest period starts on the month | correction of that period |
| latest period starts after the month | none; the invoice counts as older |
| no counterpart | new financing or usage charge from the month |
| the month is before the ownership's first month and the period ends after it | from the ownership's first month |
| the period ends before the ownership's first month | none; mentioned |
| `extra_maintenance` in a period of one month | a one-off maintenance month of the sum of both lines, replacing a stored one-off of that month if it differs |
| `extra_maintenance` in a longer period, `project` | none; mentioned as left for the user to record |
| a charge of the flat in effect but on no line | none; mentioned |

Blocking (no one-step accept): a period without a start; a line that needs a choice; and, until the reading is reviewed (decision 9), the lines of a period not adding up to its total, or the unit or the housing company not being the flat's (compared normalised, the company without *asunto oy*, *as oy*, *bostads ab*, *bab*; skipped when either side is empty). After review the last two stay as warnings.

The `key` is a hash of the changes in order. The card sends it with the accept, and the server refuses with `charge_invoice_changed` when its own recomputation gives another key, so a user never accepts something other than what they saw.

### 9. Corrections are stored in the reading

The correction page edits the stored reading: each period's start month, each line's monthly amount and target. Saving sets `reviewed_at` and logs `charge_invoice.corrected`. The suggestion is then computed from the corrected values. The page lists only the targets that fit the line's type (decision 7) and *Uusi* and *Ei kirjata*.

*Alternative:* storing the user's choices in the names table at once — rejected: a choice belongs to that document until it is accepted; it becomes memory on accept.

### 10. Accepting in one batch

`acceptChargeInvoice({ propertyId, documentId, key })` recomputes the suggestion, compares the key, refuses a blocked suggestion with `charge_invoice_blocked`, then builds every statement and runs one `atomicBatch`:

- the two charge repositories get statement builders next to their methods (`amountChange`, `addFinancingChargeChange`, `exceptionChange`; `usageAmountChange`, `addUsageChargeChange`, `usageExceptionChange`), each returning a `PeriodChange`-like `{ statements, appliedBy }`, and their existing methods run them, so their tests keep covering them
- a new charge and its first period are chained as `addFinancingCharge` is
- a new charge has no latest period to guard it, so its insert requires that the stored reading's text is still the one the suggestion was computed from; the batch's last statement writes the new charges' ids into the reading as the targets of the lines they came from, in every period, only when all of them were stored. That keeps the lines matched after the accept, and of two accepts at the same moment the second finds a changed reading and creates nothing
- the remembered names are upserted in the same batch, for every line whose target came from a choice or from a new charge

Each change keeps its own guard (the latest period as read, the actor's recording right). A guard that misses doesn't stop the others; the response then says the charges changed meanwhile (`amount_changed`), and the card, computed again, shows what is left. This keeps the write simple, and nothing is left inconsistent: every applied change is a valid period change on its own.

When at least one statement applied, it records one change, `charge_invoice.accepted`, with the document as subject (`kinds.ts`: subject `document`, page `document`), logged with counts only. One recorded change sends one change notification, which alerts as a first change does. Storing and correcting a reading are not changes of the flat (`NOT_RECORDED`: a suggestion changes no data until accepted).

### 11. Terms: one wording for every AI reading

The terms' line on receipts becomes: Kotivalo Plus can read receipts, invoices and housing company documents with AI to suggest values; a suggestion is an aid, and the user checks it before saving or accepting. It covers change 2 and #309 too, so users accept once. This raises `TERMS_VERSION` to 5, which shows every signed-in user the acceptance page once.

*Alternative:* leaving the terms as they are — rejected: they speak of an expense's amount, date and category, while an accepted charge invoice changes the charge periods behind the tax figures.

### 12. The switch on documents

The add form shows the receipt card's switch component, labelled *Lue vastikkeet tekoälyllä*, under the file when the kind is *Vastikeilmoitus tai -lasku* and the flat can be read; it stores the same `user.receipt_reading`. On the details page, with the switch off, the card shows the switch instead of *Lue vastikkeet*. The information dialog is one component for both, with a line that the choice covers receipts and charge invoices.

### 13. The file from the entry form

`ReceiptCard`'s link puts the prepared `File` in a module-level handoff in the browser (`documents/handoff.ts`, keyed by the flat's id), then navigates. The add form takes it once on mount and fills in the file and its name. A reload loses it, and the form opens without a file, as today. History state is not used: whether a `File` survives `history.pushState` differs between browsers.

### 14. The capture

The capture's answers become per feature: for `charge_invoice`, `x-test-reading` picks `charge_invoice` (the default: one period, maintenance, a financing charge, water per occupant and telecom), `charge_invoice_two_periods`, `charge_invoice_unbalanced` (a missing line), `charge_invoice_no_start`, `charge_notice`, `other`, `fail` and `slow`, all with fictional companies and amounts.

## Risks / Trade-offs

- [The model reads a line wrong, and the user accepts it] → the sum check blocks the one-step accept when a line is missing or misread; every change shows the old and the new amount; changes can be undone as any charge change.
- [A matching rule pairs the wrong financing charge] → every change names the flat's charge it changes; the user corrects the target, and it is remembered.
- [Partial accept when another owner changes a charge at the same moment] → the response says so and the card shows what is left (decision 10).
- [Two readings of one document started at once cost twice] → rare (a reload during the reading); the allowance caps it.
- [CPU: the Worker base64-encodes a file of up to 2 MB] → the same as a receipt, measured on staging (35–67 ms). Check `cpuTimeMs` of the first charge invoice readings in production.
- [TERMS_VERSION asks everyone to accept again] → once, for all AI readings (decision 11).
- [Only tested on 18 documents, no real phone photo, nothing in Swedish] → test on staging with a real photo before marking the PR ready; the open item stays on #133.

## Migration Plan

One migration adds the two tables; nothing is altered or backfilled. Rollback to the previous version leaves the tables unused. The new change kind is stored data: it stays in `CHANGE_KINDS` once deployed.

## Open Questions

- Project fees (*hankeosuusmaksu*): how they are taxed is unchecked (one example), so the card leaves them to the user.
- Change 2 widens the stored reading (`version: 2`) with the treatment; whether notices read under version 1 may then be read again is decided there.
