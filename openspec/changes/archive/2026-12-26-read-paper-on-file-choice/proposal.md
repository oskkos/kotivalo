## Why

A receipt fills in its entry as soon as its file is chosen. A housing company paper is read only after the document has been saved, so the user types its name and date by hand, and most file names say nothing (`529605414308779#11.pdf`, `Liite 1.pdf`). The user expected the two to work alike (#315).

The decisions were made on #315 on 2026-12-25, and the prompt was tested the same day with 24 papers, three readings each. With two date fields the date was right in all 72 readings, and the existing fields in 67 of 72 (production's prompt: 68 of 72).

## What Changes

- **The paper is read when its file is chosen**, as a receipt is: the kind *Taloyhtiön paperi* first, then the switch, then the file. The reading fills in the document's **name**, **date** and an empty **category**, marked *Dokumentista*, where the user hasn't changed them.
- **The form's order changes** to kind, switch, file, category, name, date, so that what is filled in comes after the file.
- **A file chosen before the kind is not read by itself**: a button *Lue tekoälyllä* starts it, so one wrong tap doesn't send a lease that may hold a personal identity code.
- **The reading is stored with the document on saving.** Until then the server stores nothing: the browser holds the reading, sealed by the server, and the server checks on saving that it made the reading from exactly this file, for this user and flat.
- **Saving doesn't wait for the reading.** The details page opens, and the reading is attached to the document when it comes. Then it fills in only an empty category.
- **The details page no longer starts a reading by itself.** *Lue tekoälyllä* stays on the card for a paper without a reading.
- **The card of a paper without a reading** is titled *Tekoälyluku*. *Luettu tekoälyllä* stays for one that has been read.
- **An abandoned form spends the day's pages**, at most 12. This is accepted: the page limit is told beside the switch, above the file.

Not in this change: summaries (#309), reading a document of the kind *Muu* or a lease, renaming documents already stored, and any change to what is read of the charges or the treatment.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `charge-invoice-reading`:
  - "Reading a charge invoice": on choosing the file, or from the card; no longer by the details page itself
  - "Choosing whether charge invoices are read": the switch above the file, what turning it on and off does to a chosen file, the dialog's new sentence
  - "When a charge invoice can't be read": the same on the form
  - "The charge invoice card": the title of a paper not read yet
  - new "Filling in a document from its paper", "What a housing company paper fills in", "Saving before a paper's reading has come" and "A reading is stored with the file it was made from"
- `documents`:
  - "Adding a document": the order of the fields, what the reading fills in
  - "A housing company paper's category": filled in on the form, or after the save when it is still empty
- `receipt-reading`:
  - "A housing charge invoice on the entry form": the file brought along is read when the document form opens; the kind's name is corrected to *Taloyhtiön paperi*
- `privacy`:
  - "The privacy notice": a file is sent when it is chosen, also when nothing is saved

## Impact

- **Tables**: none added or altered, no migration. The name and the date go into the document's own fields and are not stored with the reading.
- **UI screens**: *Lisää dokumentti* (Design canvas section *Asunnon dokumentit (#114)*), whose field order differs from the canvas after this change, and the document's details page, whose card is not on the canvas.
- **Code**: `features/charge-invoice-reading/` (prompt, suggestion, reading before the save, attaching, the hook, the card), `features/documents/` (the form, `addDocument`), `server/platform/` (the seal), the capture's answers, the privacy texts, the guide page *Dokumentit*.
- **Dependencies and secrets**: none new. The seal's key is derived from `BETTER_AUTH_SECRET`.
- **Personal data**: nothing new is stored. A file is now sent to Mistral before the document is saved, and also when it is never saved, as receipts already are. The privacy notice and the record of processing say so (`PRIVACY_DATE`). Mistral is already a listed subprocessor and the terms cover the feature, so `TERMS_VERSION` stays as it is.
- **Cost and limits**: one call per paper as now, within the same 20 pages a day. A form left unsaved uses pages that a saved one would have.
