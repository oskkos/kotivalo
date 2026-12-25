## Why

A housing company changes its charges about once a year, and the landlord then types the new maintenance charge, each financing charge and the usage charges into the app by hand, from an invoice they already have. A wrong or forgotten change moves the form 7H figures. #133 part 1 lets Kotivalo Plus read the invoice and suggest the changes, accepted in one step.

The model was tested on 2026-12-24 with 18 real documents from housing companies and property managers (results on #133): every invoice's amounts were read right, the misses were a line left out (which a sum check catches) and a missing period. The design was agreed on 2026-12-25 in the comment "Design decisions for part 1" on #133. This is change 1 of part 1: charge invoices. Change 2 adds the financing charge treatment from notices.

## What Changes

- **Reading a charge invoice** (new):
  - A document of the kind *Vastikeilmoitus* is read with AI right after it is added, and from a button *Lue vastikkeet* for documents added earlier. Other kinds are never read: a lease holds personal identity codes.
  - Only for those who may record on the flat, on a flat Kotivalo Plus covers, with the same account switch and the same allowance of 20 pages a day as receipts. The switch is shown on the add form when the kind is *Vastikeilmoitus*, and its information dialog says that charge invoices are read too.
  - The reading is stored with the document and deleted with it. A document is read once; a failed reading can be tried again.
- **The charge invoice card** (new) on the document's details page:
  - compares each line of each period on the invoice with the flat's charges in the period's first month, and lists the changes: a new amount, a correction of the latest one, a new charge or usage charge, a one-off month for an extra maintenance charge
  - says when the charges are up to date, when the invoice is older than the stored charges, when the document is a notice (charges come from the invoice) or not a charge document at all, and when only the first four pages were read
  - mentions without suggesting: a project fee, a charge of the flat not on the invoice, a different number of occupants, a period before the ownership
  - accepts all changes in one step, except when the lines don't add up to the monthly total, the unit or the housing company isn't the flat's, a line needs a choice of charge, or a period's start is missing
- **Correcting a reading** (new): a page of its own for a period's start month, a line's monthly amount and which of the flat's charges it is, or a new one, or none. The printed name is remembered for the chosen charge, so the user is asked once.
- **Accepting**: one change in the change history, *Vastikkeet päivitetty laskulta*, and one notification to the others, however many charges change.
- **From the entry form**: the housing charge invoice's link *Lisää asunnon dokumentteihin* brings the chosen file along, so it isn't picked again.
- **The kind's name** becomes *Vastikeilmoitus tai -lasku* (heading *Vastikeilmoitukset ja -laskut*); the stored kind `charge_notice` stays.
- **Plus texts**: the purchase page's and the account page's Plus card's receipt reading names charge invoices too.
- **Privacy and terms**: the privacy notice names the reading of charge invoices and its stored result, and the terms say that every AI reading is a suggestion the user checks. `TERMS_VERSION` 4 → 5, which asks every user to accept the terms again (design.md, decision 11).

Not in this change: the financing charge treatment from notices and the higher page limit it may need (change 2), summaries (#309), reading a notice's unit prices into charges, reading documents of another kind, and reading again a document already read.

## Capabilities

### New Capabilities

- `charge-invoice-reading`: reading a charge invoice from the flat's documents, what the reading holds, matching its lines to the flat's charges, what it suggests, the card, accepting, correcting, the switch on documents, and failures.

### Modified Capabilities

- `documents`: "Adding a document" (the kind's name, the reading switch) and "The documents page" (the kind's heading).
- `receipt-reading`: "A housing charge invoice on the entry form" (the file comes along; the kind's name).
- `change-history`: "Recording a flat's changes" (accepting a charge invoice is one change).
- `plus`: "The Kotivalo Plus card on the account page" (charge invoices are read too).
- `plus-subscription`: "The purchase page" (the reading benefit names charge invoices).
- `privacy`: "The privacy notice" (charge invoices and the stored reading) and "The terms of use" (every AI reading is a suggestion).

## Impact

- **Tables** (new, with their migration and repository):
  - `charge_invoice_readings`: one row per document read, the checked reading as JSON with the user's corrections, the pages read, the model and times. `ON DELETE CASCADE` from `property_documents`.
  - `charge_invoice_names`: a flat's printed charge names remembered for one of its financing or usage charges. `ON DELETE CASCADE` from `properties`, `financing_charges` and `usage_charges`.
  - No table is altered. Both join the flat deletion cascade test.
- **UI screens**:
  - The document's details page (canvas *DokumenttiTiedot*) gets the card. No canvas screen has it.
  - A new page, `/properties/$propertyId/documents/$documentId/charges`, for corrections. No canvas screen.
  - The add document form (canvas *DokumenttiLisaa*) gets the switch, the entry form's receipt card (*KirjausLomake*) a link that brings the file.
  - The documents page, the purchase page and the account page's Plus card change words only.
- **Code**: `features/charge-invoice-reading/` (new); the allowance moves from `features/receipt-reading/` to `server/ai/allowance.ts` for both features; `ReadRequest.feature` gets `charge_invoice`; the capture gets charge invoice answers; the recurring-amount and usage-charge repositories expose their period changes as statements for one batch; a change kind `charge_invoice.accepted`.
- **Dependencies**: none.
- **Personal data**: the stored reading (the invoice's unit, housing company, periods and charge lines) is the flat's financial data, as the charges are; it holds no names, addresses, reference numbers or account numbers, which the prompt doesn't ask for and the schema has no field for. This updates the privacy notice, `PRIVACY_DATE` and the record of processing. No new subprocessor.
- **Free plans and cost**: the same provider, allowance and file limits as receipts. The Worker reads the document's file from R2 before sending it, at most 2 MB, as a receipt's.
