## Context

Adding a housing company paper saves the document, opens its details page, and the card there starts the reading from the stored file (`readCharges` in the navigation state, `autoRead`). The reading is a row in `charge_invoice_readings`, keyed by the document. Receipts work the other way: `useReceiptReading` sends the file when it is chosen, `applySuggestion` fills the fields the user hasn't changed, and the reading is forgotten.

This change makes the paper work as the receipt does. The difference is that the paper's reading must end up in the database, but is made before there is a document to store it with. Decisions and test results: the comments on #315 of 2026-12-25.

## Goals / Non-Goals

**Goals:**
- The name, date and category are filled in before saving.
- One reading per paper: the pages are counted once.
- Nothing is stored on the server for a form that is never saved.
- What the card calls read by AI was read by AI from that document's file.

**Non-Goals:**
- Changing what is read of the charges or the treatment, or how a suggestion is accepted.
- Surviving a reload in the middle of a reading.
- Reading leases or *Muu*.

## Decisions

### 1. The browser carries a sealed reading

The server answers the reading with the suggestion for the form and a **sealed reading**: `base64url(JSON) + "." + base64url(HMAC-SHA-256)`. The JSON holds a version, the user, the flat, the SHA-256 of the file's bytes, the checked `StoredReading`, `pages`, `pagesAsked`, `model`, and the expiry. The browser treats it as opaque text and sends it back.

- The content is not encrypted: it is what the user is about to be shown.
- It expires **24 hours** after the reading. A form left open longer saves the document unread.
- It is not single-use. Using it twice stores the same true reading for the same file on the same flat, so there is nothing to guard.

Why a seal when a user with recording rights may type the charges in anyway: the card tells co-owners what AI read, with the sentence quoted from the document. Unsealed, any request could put words in it.

*Alternatives:* a table of pending readings (stores personal data of abandoned forms and needs a cleanup job); reading again after the save (up to 24 of the day's 20 pages); storing the document as a draft (every list, quota and history would have to know of drafts).

### 2. The seal is a platform service with a derived key

The context gets `seal: Seal` (`src/server/seal/seal.ts`: `seal(purpose, value)`, `open(purpose, text)`), implemented over Web Crypto. The key comes from `BETTER_AUTH_SECRET` with HKDF-SHA-256 and the info `kotivalo:seal:<purpose>`, so it differs from the key that signs sessions, and a text sealed for one purpose doesn't open for another. `crypto.subtle.verify` compares in constant time. `open` returns `undefined` for anything it didn't make; the feature parses the value with Zod and checks the expiry, user, flat and file.

*Alternative:* a secret of its own. It would have to be set in two environments before the merge, for no gain: rotating the auth secret only loses readings of forms open at that moment.

### 3. The server functions

| Function | Does |
|---|---|
| `readPaper` (new, FormData: `propertyId`, `kind`, `file`) | checks as below, reads, returns `{ suggestion, sealed }` |
| `addDocument` (one more field, `reading`) | stores the document, then the reading if it opens |
| `attachReading` (new: `propertyId`, `documentId`, `reading`) | stores a reading that came after the save |
| `readChargeInvoice`, `rereadChargeInvoice` | unchanged, from the card |

- `readPaper` makes the checks of `readReceipt` in the same order: recording rights, the kind, Plus, the user's choice, AI on, size, type, then the allowance. The server can't know what a file holds before a document exists. The `kind` in the request is what the user has chosen, and anything but `housing_company` is refused with `document_not_found`; it guards against a mistake in the form, not against the user.
- `readFile` in `reading.server.ts` splits in two: getting the stored bytes, and `readBytes(deps, propertyId, bytes)` that counts, calls the provider and checks the answer. `readPaper` and the card's readings share the latter.
- `addDocument` never fails because of the reading. If the sealed reading doesn't open, is too old or is of another file, the document is saved without it and `charge_invoice.reading_refused` is logged at `warn` with the problem. The document and the reading are two writes: a failure between them leaves an unread document, which the card can read.
- `attachReading` hashes the stored file (at most 2 MB, as larger ones are never read) and checks recording rights and the kind. It doesn't check Plus, the choice or the allowance again: nothing is sent, and they were checked when the file was read.
- Both store through `readings.store`, whose first write wins. It fills in an empty category for `attachReading` and the card's reading, but not for `addDocument`: there the form has already shown the category, and one the user removed stays away.
- The sealed text is at most 100 000 characters; longer is refused as one that doesn't open. A read file is at most 2 MB, so the request stays far under `MAX_REQUEST_BYTES`.

Logs: `charge_invoice.read` for every reading (without a document id before the save), `charge_invoice.reading_stored` when one is stored with its document.

### 4. The same bytes are read and saved

`prepareUpload` redraws an image, and two redraws needn't give the same bytes. The form prepares a chosen file once, keeps the prepared file, and sends that one both for reading and for saving. The hash is of what the server received.

### 5. Two dates from the model, one for the form

The prompt gets three fields, tested as they stand here (`name`, `date`, `about_date`, each a string or null, required in the strict schema):

```
- "name": a short name for the document in a list, at most 60 characters, in the document's own language: what it is, and the time or the matter it is about.
  - An invoice of charges: the months it covers, such as "Vastikelasku 7/2026–6/2027" or "Vastikelasku 1/2026".
  - An invitation, the minutes or a notice of a general meeting: the day of the meeting, such as "Yhtiökokouskutsu 7.4.2023", "Yhtiökokouksen pöytäkirja 7.4.2023" or "Yhtiökokoustiedote 7.4.2023".
  - Financial statements: the financial year, such as "Tilinpäätös 2022".
  - Another notice: its subject, such as "Vesikatkotiedote 3.2.2026" or "Pihatalkoot 9.5.2026".
  - Never a person's name, an invoice or reference number, a flat's number or the housing company's name.
- "date": the document's own date as printed, as YYYY-MM-DD: the date of the invoice (laskun päiväys), the letter, the notice or the invitation, or the date the financial statements were signed. Null if none is printed. Never a due date (eräpäivä), the first day of a charge, the day of a meeting or another event, or how long the document must be kept.
- "about_date": as YYYY-MM-DD, only for these two, otherwise null:
  - minutes, or a notice of a general meeting that has been held: the day of that meeting
  - financial statements: the last day of the financial year they are for
```

They go after `financing_treatment` and before "Never calculate". The code uses `date`, or `about_date` when there is none. Asking for one date with the rule in the prompt was right in 68 of 72 readings, with two wordings; two fields gave 72 of 72.

`toPaperSuggestion(answer, today)` is pure and gives `{ name, date, category }`: a name trimmed and of 1 to 100 characters (the form's limit), a valid date at most one year after today (a statement prints "säilytettävä 31.12.2034 asti"; an invoice may be dated next month), and the reading's category. The fields are not added to `StoredReading`: once they are in the document they have no further use, and the user may have changed them. A reading from the card ignores them.

*Alternative:* building the name in code from the category and the periods. It would never misspell, but it doesn't help the notices, whose names vary the most, and it needs the paper's language. The user accepted the model's names.

### 6. The form's state

`usePaperReading` follows `useReceiptReading` (a sequence number, `drop`), with these differences:

- It **remembers the outcome of the chosen file**, applied or not, so that changing the kind or the switch back needs no new reading. A reading in flight when the kind changes goes on and is remembered.
- What starts a reading: choosing a file while the kind is *Taloyhtiön paperi* and the switch is on, a file handed over from the entry form, turning the switch on, or the button. **Changing the kind never starts one.**

The pure `paper-prefill.ts` holds, like `prefill.ts`, which fields are filled: `name` and `date` unless the user has changed them, `category` only while empty. It keeps two things apart: that a value came from a reading, which decides whether a new file replaces it, and that the mark is shown, which a change of kind removes.

| | Name and date from the reading | Category from the reading | Stored on saving |
|---|---|---|---|
| Kind changed away | stay, no marks | goes | no |
| Kind changed back | marks return where unchanged | returns if empty | yes |
| Switch turned off | stay with marks | stays with its mark | no |
| File replaced or removed | back to what they are without a reading | back to empty | no |

### 7. A reading that comes after the save

`pending-readings.ts` is a browser-side map from a document's id to the promise of its outcome, as `handoff.ts` is for a file. If a reading is in flight when `addDocument` answers, the kind saved is *Taloyhtiön paperi* and the switch is on, the form puts there the promise of the reading followed by `attachReading`. The chain belongs to the module, so it finishes also when the user leaves the details page for another page of the app.

`useChargeInvoiceReading` asks the map when it mounts: with a promise it shows *Luetaan dokumenttia…* until the promise settles, then loads the card again or shows the failure. `readCharges` and `autoRead` go.

A reload or a closed tab loses the reading and its pages. The document is safe, and the card offers *Lue tekoälyllä*, which counts the pages again. The window is the reading's 4–10 seconds.

### 8. The card without a reading

The title is *Tekoälyluku* until there is a reading, then *Luettu tekoälyllä*. For a file over 2 MB the card says at once that it is too large, from the document's size. Until now the automatic reading's refusal said it; without that the card would offer a button that can't work.

### 9. The capture's answers

Every charge-invoice answer of the capture gets a name and dates, with fictional values: `charge_invoice` its own date, `financial_statement` and the minutes-like answers only `about_date`, one answer no date at all. `slow` lets a browser test save before the reading comes.

## Risks / Trade-offs

- **A wrong file goes to Mistral with no save to stop it** → it takes the kind *Taloyhtiön paperi* and then the file, or the button. The switch and its dialog say what happens, as for receipts.
- **A paper is taken for another kind of paper.** One long invitation was read as financial statements in 2 of 13 readings with the new prompts; production's prompt had its category right in 3 of 3, too few to compare → the user sees the name, date and category before saving, and the marks ask to check them.
- **A charge line is missed more often than before.** 2 of 228 readings with the new prompts, none of 77 with production's; it may be chance → the lines' sum is checked against the printed total, and changes are accepted by the user. Staging is tried with real invoices before the merge.
- **A misspelled or incomplete name** (`Yhtiökoustiedote`; an invoice of two periods named after the first) → it is shown before saving and can be edited afterwards.
- **An abandoned long paper uses 12 of 20 pages** → told beside the switch. If it turns out to matter, raise the allowance.
- **Two open tabs or devices** may read the same document twice → the first stored reading wins, as now.

## Migration Plan

No migration and no new secret. The version before the deploy ignores the `reading` field of `addDocument`, and a page opened before it still sends its document without one, which saves it unread. Its details page asks for `readChargeInvoice`, which stays. Rolling back loses nothing stored.

## Open Questions

None.
