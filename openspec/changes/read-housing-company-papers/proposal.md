## Why

Only documents of the kind *Vastikeilmoitus tai -lasku* are read with AI. Most housing company papers have no kind that fits them, so a general meeting invitation or a notice ends up in *Muu*, and *Muu* is never read because it may hold anything, personal identity codes included. The financing charge treatment, which decides where the financing charges land on form 7H, is most often stated in exactly these papers: the minutes, the annual report or the notice sent after the general meeting. #133 part 2 reads it from all of them.

The kinds were decided on #133 and #309 on 2026-12-25 (comment "Decided 2026-12-25: document kinds and an AI-filled category"), and the page limit in the comment after it. Tested the same day with the test kit (`~/kuittitesti/kategoria.ts`, results in `tulokset/kategoria.json` and `tulokset/sivut.json`): the production prompt plus a category, 22 documents three times each (invoices, notices, three meeting invitations, two financial statements cut out of two of those invitations, two invented minutes). The category was right in all 126 readings. The charges on invoices stayed right. Up to 12 pages took at most 8.5 s. With all 17 pages of one statement, a decided treatment on page 3 was missed twice in three readings, while 12 pages found it every time. One statement gave a wrong "capitalised" twice from a sentence about the loan share payments only.

## What Changes

- **Three document kinds**: *Vuokrasopimus*, *Taloyhtiön paperi* and *Muu*. The kind says only whether the document may be read: a housing company paper may, a lease and *Muu* never. The kinds *Tilinpäätös*, *Vastikeilmoitus tai -lasku* and *Pöytäkirja* become housing company papers with that category, so nothing a user has stored is lost.
- **A category for a housing company paper**, from a fixed list: *Vastikeilmoitus tai -lasku*, *Tiedote*, *Yhtiökokouskutsu*, *Pöytäkirja*, *Tilinpäätös*. The user may choose it on the add and edit forms, also without Plus. When it is left empty, the AI fills it in from the reading; it stays empty when nothing fits. The AI never replaces the user's choice. The documents page groups and filters by category, and the details page shows it.
- **Every housing company paper is read**, with the switch on the add form or the button on the card, not only charge invoices. The same reading looks for the charges, the financing charge treatment and the category, at no extra cost.
- **Up to 12 pages**, or as many as the day's allowance has left, whichever is fewer. Receipts stay at four. A reading no longer goes over the user's allowance, for receipts too. The add form says how many pages are read at most. The card says so only when the limit or the allowance cut the reading short, and when it was the allowance it offers *Lue uudelleen*, which replaces the reading while nothing has been corrected or created from it.
- **A treatment is accepted only from a sentence that names the financing charge** (*rahoitusvastike*, *pääomavastike*, *finansieringsvederlag*, *kapitalvederlag*). A sentence only about the loan share payments gives no treatment.
- **The card becomes the card of the reading**, not only of charges: a neutral title, the charges part only when the paper gives charges, the treatment part as now, and one line when neither was found.
- **Privacy**: more kinds of papers are sent to Mistral, and the reading holds the category. The privacy notice and the record of processing say so (`PRIVACY_DATE`). The terms already cover "taloyhtiön asiakirjat", so `TERMS_VERSION` stays at 5.

Not in this change: the treatment inferred from the income statement's figures, until it can be tried on a company that capitalises its financing charges (#133); summaries (#309); reading a document of the kind *Muu*.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `documents`:
  - "Adding a document", "Editing a document", "The documents page", "Document details": three kinds and the category
  - new "A housing company paper's category": the list, the AI filling it in, the user's choice kept, the old kinds' documents
- `charge-invoice-reading`:
  - "Reading a charge invoice": every housing company paper, up to 12 pages or what the allowance has left
  - "Charge invoice reading comes with Kotivalo Plus", "Choosing whether charge invoices are read", "When a charge invoice can't be read": housing company papers, new wording
  - "What a charge invoice reading holds": the category, the treatment's sentence must name the financing charge
  - "The charge invoice card": the neutral title, when the charges part shows, nothing found, the page notes
  - new "Reading a housing company paper again": *Lue uudelleen* after the allowance cut a reading short
- `ai-services`:
  - "Where AI processing happens": each feature's page limit, capped by the allowance
  - "The daily AI allowance": a PDF counts at most the feature's limit and what is left of the allowance, so no reading goes over it

## Impact

- **Tables**:
  - `property_documents`: new nullable `category`; the migration fills it from the kinds `financial_statement`, `charge_notice` and `minutes` and rewrites those kinds to `housing_company`. The version live before the deploy doesn't know that kind, so these documents don't show right in it for the half a minute between the migration and the deploy (design.md, decision 1).
  - `charge_invoice_readings`: new nullable `pages_asked`, the pages the reading asked for. The category is a new key in the reading's JSON, with the same `version: 1`.
- **UI screens** (Design canvas section *Asunnon dokumentit (#114)*; no screen shows the category or the card, which is not on the canvas):
  - the add and edit document form: three kinds, the category, the switch *Lue tekoälyllä*, the page note
  - the documents page: groups by category
  - the document's details page: the category, and the card's title, parts, page notes and *Lue uudelleen*
- **Code**: `features/documents/` (kinds, schemas, repository, form, page, details), `features/charge-invoice-reading/` (prompt and schema, stored reading, reading, view, card, re-reading), `server/ai/` (a page limit per feature, the allowance telling what is left), `platform/ai.server.ts` (the pages sent; the capture's new answers), `features/receipt-reading/` (its limit of four through the new interface), the receipt card's link to the documents, the privacy texts.
- **Dependencies**: none.
- **Personal data**: no new kind of stored personal data; the category is not personal. More kinds of papers go to Mistral, and minutes or a statement can name people (board members, attendees). The privacy notice and the record of processing name the housing company papers; Mistral is already a listed subprocessor.
- **Free plans and cost**: one reading is still one call. A housing company paper may use up to 12 of a user's 20 daily pages (0,55 snt a page), within the cap of all users. The Worker's CPU is unchanged: the file is sent as it is.
