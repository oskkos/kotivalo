## Why

Kotivalo reads receipts and charge invoices and asks the user to check the result, but on a computer the paper and the figures are not on the screen together: a new entry shows only the receipt's file name, and a charge invoice's file is above a card that has to be scrolled to. #323's boards *Kuitti* and *Vastikelasku* put the paper on the left and what was read on the right. This is the fourth wide view of #323.

## What Changes

- From 1200 px the entry form shows the chosen receipt on its left: an image, which opens full screen, or a PDF in the browser's own viewer. Without a receipt the form is the narrow column it is now.
- From 1200 px a housing company paper that has been read is shown without the list of documents: the file on the left, and the reading, the facts and the actions on the right. The other documents stay beside the list.
- From 1200 px a read charge invoice has a table that compares each charge: the flat's amount in Kotivalo, the amount on the invoice and the difference, with a sum. It only shows; the suggested changes and accepting them stay as they are.
- Narrower windows and the phone stay as they are.

Not in this change, although the boards show them: *Vaihda tiedosto* above the picture (the file is still changed in the form), the amount and the date side by side, and the document's actions at the top of the page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `transactions`: a new requirement for the receipt beside the form.
- `documents`: a read housing company paper beside its file, without the list.
- `charge-invoice-reading`: a new requirement for the comparison table.
- `layout`: the entry form with a receipt is a wide page.

## Impact

- `TransactionForm.tsx`, a new `ReceiptPicture.tsx`; `DocumentsPage.tsx`, `DocumentDetails.tsx` and the document's route; `features/charge-invoice-reading/` (`comparison.ts`, `ComparisonTable.tsx`, `view.server.ts`, `ChargeInvoiceCard.tsx`).
- New messages in Finnish, Swedish and English. The user guide's pages on entries and documents. No database change, no new dependency, no new personal data: a file chosen in the form is shown from the browser's memory and is not sent anywhere for it.
