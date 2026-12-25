## Why

Whether the housing company recognises its financing charges as income or capitalises them decides where they land on form 7H: row 2.3 or the acquisition cost. Many landlords don't know which, and until the treatment is set the year summary and the income and costs page leave those months out. The notice sent after a general meeting usually says it in one sentence ("rahoitusvastikkeet tuloutetaan"). #133 part 1, change 2 reads that sentence from a document the user has already added, and suggests the treatment.

Tested on 2026-12-25 with the test kit (`~/kuittitesti/yhdistetty.ts`): the charges and the treatment were read in one call with one schema, 18 real documents three times each. The treatment was right in 26 of 27 readings of the documents that state it, decided or proposed. The miss said it couldn't tell whether the treatment was decided, so nothing would have been suggested. No document gave the date the treatment starts from: they name a year at most ("vuonna 2026"). The charges stayed as accurate as with the schema of change 1 (33 of 36 against 36 of 36 on the two invoices that had a miss, all three misses in one batch).

## What Changes

- **The reading also reads the financing charge treatment**: income-recognised or capitalised, whether the general meeting decided it or only proposed it, the start date when the document prints one, and the sentence word for word. It is the same call, the same four pages and the same allowance, on every document of the kind *Vastikeilmoitus tai -lasku*. A document read before this change has no treatment and is not read again.
- **The card gets a part *Rahoitusvastikkeen käsittely*** when the document states a treatment. It shows the sentence, what the document says and the flat's current treatment, and:
  - when decided and different from the flat's latest treatment, or none is set: a button *Aseta käsittely* or *Muuta käsittely*
  - when the same: that the flat's treatment matches the document
  - when only proposed, or when it doesn't say: that, with no button
- **The treatment form opens filled in** from that button: the treatment chosen, and the month when the document gives a date. The form says the values come from the document and should be checked, and it returns to the document when saved or closed. Saving is the form's own: the same date rules, history, change history entry and notifications as setting it by hand. Nothing is accepted on the card.
- **Privacy**: the stored reading now holds the treatment and its sentence. The privacy notice says so (`PRIVACY_DATE`), as does the record of processing. The terms already cover "taloyhtiön asiakirjat", so `TERMS_VERSION` stays at 5.

Not in this change: financial statements and minutes (#133 part 2), more than four pages, summaries (#309), reading again a document read before this change, and accepting the treatment in one step on the card.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `charge-invoice-reading`:
  - "What a charge invoice reading holds": adds the treatment
  - "The charge invoice card": adds the treatment part
  - new "The financing charge treatment from a document": what the card suggests and mentions
  - new "Setting the treatment a document suggests": the treatment form filled in, returning to the document

## Impact

- **Tables**: none added or altered. The treatment is a new key in the JSON of `charge_invoice_readings.reading`, with the same `version: 1`. Readings stored before this change parse with no treatment, and change 1's code ignores the key, so a rollback is safe.
- **UI screens**:
  - The document's details page (canvas *DokumenttiTiedot*): the card's new part. No canvas screen has the card.
  - The treatment form `/properties/$propertyId/amounts/treatment` (canvas *Kasittely*): filled in from the address, a note, and the return to the document.
- **Code**: in `features/charge-invoice-reading/`, the prompt and schema (`instructions.ts`), the stored reading (`stored-reading.ts`), a pure comparison of the treatment, the card. In `features/recurring-amounts/`, `TreatmentForm` takes initial values and the route validates its search parameters. The capture provider's charge notice answer gets a treatment, and there are new answers for a proposed treatment and a capitalised one.
- **Dependencies**: none.
- **Personal data**: the sentence is a housing company's decision, not a person's data, but it is new stored text, so the privacy notice and the record of processing name it.
- **Free plans and cost**: no new call, page or request: the treatment comes in the answer the charges already come in.
