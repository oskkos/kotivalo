## Why

The rent invoice of `add-rent-invoice` draws the bank barcode freely on the page, with the virtual barcode's digits right above it. Finance Finland's bank barcode guide says the barcode goes on a credit transfer form (*tilisiirto*), that human-readable text should not be printed directly above or below it, and that a bill without a credit transfer part should not be sent to a private person. The payment schedule, the second download, has no barcode at all. So the tenant has to type the account and the reference by hand to set up a recurring payment.

A housing company's yearly summary invoice shows a better shape. It has the itemization once, as price × quantity, one amount a month and the due dates as a list. Below that is a credit transfer part whose barcode has the amount and the due date `000000`. The owner scanned one with their bank app, and the app took the account, the reference and the amount and offered today as the due date. That is the recurring payment a tenant needs.

With that shape, a month's invoice is the same thing as a schedule of one month. Two downloads and two words (*vuokralasku*, *maksuaikataulu*) become one.

## What Changes

- **One download, one word:**
  - *Lataa lasku* opens a dialog with the first and the last month and the PDF's language.
  - The period defaults to the first month whose due date is today or later and the eleven months after it, cut at the tenancy's end. It is at most twelve months.
  - The choice between *Vuokralasku* and *Maksuaikataulu* goes away. **BREAKING** for the dialog and the download's file names: the schedule's `maksuaikataulu-…` becomes `vuokralasku-…`.
- **A page per group of months with the same itemization:**
  - The period is split into runs of consecutive months whose parts (rent, fees, occupants, amounts) are the same, and each run is one A4 page.
  - A month the tenancy starts or ends in, a one-off rent and a change of rent, fee or occupants each start a new page.
  - A page followed by another one says from which month the next page applies. There is no cover page.
- **The itemization as price × quantity = total:**
  - the rent: the monthly rent, with the days of the month when it is prorated
  - each fee: its amount, with the occupants for a per-occupant fee
  - then the amount a month
- **The due dates:** a page of one month shows its due date. A page of several months lists every due date.
- **A credit transfer part at the bottom of every page:**
  - It shows the payee's account, the payee, the payer, the reference, the due date and the amount, and the virtual barcode's digits on one line below the bank barcode (against the guide's advice, by the owner's choice).
  - Its layout follows the banks' form loosely, not to the millimetre. Its labels are in the PDF's language only.
- **The bank barcode on every page:**
  - The barcode carries the page's amount. A page of one month carries its due date, so it is the one-off invoice it was before. A page of several months carries the due date `000000`, so the payer's bank sets the dates of the recurring payment.
  - As before, a zero total or one above 999 999,99 € has no barcode.
- **The title:** *Vuokralasku* with the page's months written out, e.g. *Vuokralasku helmikuu 2027* or *Vuokralasku helmikuu–toukokuu 2027*.
- **No international reference (RF):**
  - The card and the PDF show the national reference only, with its copy button. The RF form and its copy button go.
  - The tenant pays a Finnish IBAN with the Finnish reference, and the version 4 bank barcode carries that reference, so the RF form only gave the tenant a second number to choose from.
- **The term bank:** `payment_schedule` (*maksuaikataulu*, *betalningstidtabell*, *payment schedule*) is removed, with its messages. The guide page *Vuokralasku* is rewritten for the one download.

**Not in this change:** the RF reference in the bank barcode (version 5), a credit transfer part measured to the banks' form, labels in two languages, an invoice for an earlier tenancy, sending the invoice by email, and an amount left for the payer to type (`00000000`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rent-invoices`:
  - *Downloading a month's rent invoice* becomes *Downloading a rent invoice*: a period instead of a month, with the schedule's defaults and limits.
  - *What a rent invoice shows*: pages per group of months, the itemization as price × quantity, the due date or dates, and the credit transfer part.
  - *The virtual barcode and the bank barcode on a rent invoice*: on every page's credit transfer part, with the due date `000000` on a page of several months.
  - *The language of a rent invoice*: the file name of a period.
  - *A tenancy's reference number*: the RF form is no longer shown.
  - *The rent invoice card on the tenancy page*: no RF form, and it names the renamed requirement.
  - *Downloading a payment schedule* is removed: merged into *Downloading a rent invoice*.

## Impact

- **Tables:** none.
- **Code:**
  - `features/rent-invoices/`:
    - one document model of pages from the period, replacing `invoice-document.ts` and `schedule-document.ts`
    - the grouping of months
    - the renderer's credit transfer part
    - the dialog without the kind choice
    - `months.ts`, where the defaults and limits now belong to the invoice
  - `rent-invoices.server.ts` gives each part the full monthly price and the days a prorated month runs.
  - `src/components/pdf/sheet.ts` may gain a drawing helper for the slip's boxes.
- **UI:** the download dialog on the Tenancy page. The Design canvas has no screen for it.
- **Messages and terms:** the kind choice, the schedule's PDF texts and the RF texts go. New texts: the credit transfer part's labels, the price, quantity and due-date wording, and the note about the next page. `payment_schedule` leaves `i18n/terms.json`.
- **Docs:** the guide page *Vuokralasku* in three languages and its capture, and `docs/agents/current-state.md`.
- **Personal data:** none new. The PDF shows the same data as before, and nothing is stored.
