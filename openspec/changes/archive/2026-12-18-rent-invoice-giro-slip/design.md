## Context

`add-rent-invoice` (archived 2026-12-18) built two PDFs from one server answer (`getRentInvoiceData`, `RentInvoiceData` in `invoice-data.ts`):
- `invoice-document.ts`: one month, with the virtual barcode's digits right above the bank barcode
- `schedule-document.ts`: a table of months without barcodes

`rent-render.ts` draws either one with `RentPainter extends Sheet` (`components/pdf/sheet.ts`). The dialog (`RentInvoiceDialog.tsx`) switches between the two kinds. `months.ts` holds the default month, the default period and `periodProblem` (reversed, over 12 months).

This change merges the two into one invoice of a period. The invoice gets a page per run of months with the same itemization and a credit transfer part on each page. The RF form goes.

Facts this design relies on:
- **Finance Finland's bank barcode guide** (read in the exploration):
  - "The invoicer may choose to enter zeros in the due date field."
  - "Human-readable content should not be printed directly above or below the barcode symbol."
  - The bank barcode belongs on a credit transfer form.
- **A real slip with a blank due date:** the owner scanned a housing company's yearly slip whose due date field is blank. The bank app filled in the account, the reference and the amount, and offered today as the due date. This is consistent with `000000` in the barcode, though the barcode was not decoded.
- **How a month's rent is computed:** `expectedRent()` (`rent-payments/status.ts`) prorates the rent and every fee by `daysRun ÷ daysInMonth` in a month the tenancy starts or ends in. A one-off rent is not prorated.

## Goals / Non-Goals

**Goals:**
- One document model, `invoiceDocument(data, period, locale)`, that the dialog draws for any period of 1–12 months.
- A pure grouping of months into pages, tested without a PDF.
- A credit transfer part drawn by the renderer from a block of the model, so its content is tested in Vitest through the model.
- Remove the RF form everywhere it is shown, and the code that only it uses.

**Non-Goals:**
- A credit transfer part measured to Finance Finland's form standard (not read; the slip follows it loosely).
- Labels in Finnish and Swedish at once.
- Version 5 of the barcode (RF reference), an amount left blank (`00000000`).
- Any change to the stored data: no migration.

## Decisions

### 1. The rent part carries its price and its days, from `expectedRent()`

A row needs price × quantity = total. Today `InvoicePart` gives the rent only its prorated amount, and a fee its `perUnit`, `persons` and prorated amount.

`RentPart` (`rent-payments/status.ts`) gains:
- `perMonth`: the rent before proration, or the one-off amount
- `days: { runs, of } | null`: set only when the month is prorated

The rent part and every fee part get `days`, because the fees are prorated by the same fraction. `InvoicePart` mirrors them, plus `oneOff: boolean` on the rent, so a one-off rent equal to the usual rent still starts a page of its own.

*Alternative:* the invoice server recomputes the days from the tenancy's start and end. Rejected: it would be a second copy of the proration, which could drift from the rent payments page. `expectedRent()`'s other callers ignore the new fields.

### 2. Pages are runs of consecutive months with an equal itemization key

The pure function `invoicePages(months)` lives in `pages.ts`. It walks the period's months in order and starts a new page when either:
- the month is not the calendar month after the previous one (a gap: a month without an expected rent is not in `months`)
- its key differs from the previous month's

The key is the parts list with every field the page prints: type, kind, description, `perMonth`, `perUnit`, `persons`, `days`, `amount`, `oneOff`. It leaves out the month and the due date. A month the tenancy starts or ends in has `days` set, so it is always a page of its own.

*Alternative:* group by total. Rejected by the owner in the exploration, because a page's itemization must hold for every month on it.

### 3. One model: `RentPdf` gets pages

`RentPdf.blocks` becomes `RentPdf.pages: RentPage[]`, each with its own:
- `title`: *Vuokralasku helmikuu–toukokuu 2027*
- `blocks`

`made`, `logo`, `fileName` and `footer` stay on the PDF. The page blocks, in order:
1. parties: payer, payee, reference, due date or dates
2. the itemization table: name, price, quantity, total, then the month's amount
3. the paragraph asking to pay with the reference
4. when another page follows, a paragraph naming the month it applies from
5. a new `SlipBlock`

`SlipBlock` holds the slip's labelled values: IBAN, payee, payer lines, reference, due date text, amount. It also holds the virtual barcode's digits and the Code 128 widths, or `null` for both when there is no barcode.

The month titles come from `periodText(first, last, locale)` in `document.ts`:
- one month: `helmikuu 2027`
- same year: `helmikuu–toukokuu 2027`
- across years: `marraskuu 2027 – tammikuu 2028`

In English that is `February–May 2027` and `November 2027 – January 2028`. The Swedish form is like the Finnish, lower case.

`invoice-document.ts` is rewritten to produce this model from a period. `schedule-document.ts` is deleted, and so are their separate tests.

### 4. The renderer draws each page and anchors the slip to the bottom

`RentPainter` gets two changes:
- **A page per model page:** it draws each page's blocks, then calls `pdf.addPage()` before the next.
- **A slip at the bottom:** it draws the `SlipBlock` at a fixed height from the bottom margin (about 95 mm), whatever the content above.

The slip itself, top to bottom:
- a dashed separator line
- a grid of labelled boxes: the payee's account, the payee and the payer on the left; the reference, the due date and the amount on the right
- the bank barcode at the bottom, with its 20 mm quiet zones
- the virtual barcode's digits on one line directly below the bank barcode. This is against the guide's advice (see Context) and was chosen by the owner so that the digits can be keyed in; a real scan of the barcode with the digits below it stays on the owner's checklist

If the content above would reach the slip, the painter continues the content on a new page and draws the slip only on the last page of that group. With at most a dozen rows this should not happen, but it must not overlap.

Box drawing (a rectangle with a small label and a value) is a helper in `Sheet` only if a second PDF needs it. Until then it stays in `rent-render.ts`.

### 5. The barcode's due date is `000000` for a run of several months

`virtualBarcode()` accepts `dueDate: IsoDate | null`. With `null` it writes `000000`. The model passes:
- the month's due date for a one-month page
- `null` for a longer page

The slip's due date box gives the date, or *Eräpäivät yllä* ("due dates above") for a longer page. The zero and over-limit rules are unchanged, applied to the page's monthly amount.

### 6. The dialog: a period, always

`RentInvoiceDialog` loses the kind toggle and the single month select. It always shows *Ensimmäinen kuukausi* and *Viimeinen kuukausi*:
- defaults from `defaultPeriod()`
- refusals from `periodProblem()`

`MAX_SCHEDULE_MONTHS` is renamed `MAX_INVOICE_MONTHS`. The reason code `rent_invoice_period_too_long` keeps its name, and its messages say *vuokralasku* instead of *maksuaikataulu*. File names:
- `vuokralasku-YYYY-MM-<address>.pdf` for one month
- `vuokralasku-YYYY-MM-YYYY-MM-<address>.pdf` for a longer period

These come from `rentFileName()`, which keeps one word.

### 7. RF removal

The following go:
- `rfOf`, `groupRf` and `mod97` (unless still used elsewhere; `iban.ts` has its own check)
- the card's `rf` field from `getRentInvoiceCard`
- the card's RF row and copy button
- the PDF's RF pair
- the messages `rent_invoice_rf`, `rent_invoice_copy_rf` and `rent_pdf_rf`

The reference's own row and copy button stay. The term bank has no RF term.

### 8. Messages and the term bank

Messages that go:
- `rent_download_kind_*`, `rent_download_month`
- `rent_pdf_schedule_title`, `rent_pdf_file_schedule`
- `rent_pdf_column_month`, `rent_pdf_column_due`
- `rent_pdf_no_barcode`, which is reworded for the slip
- the RF messages

New messages:
- the itemization's column headings: price, quantity, total
- the amount a month
- the due-date list label
- the next page's note
- the slip's labels: *Saajan tilinumero*, *Saaja*, *Maksaja*, *Viitenumero*, *Eräpäivä*, *Euro*
- *Eräpäivät yllä*
- the days fraction, `{days}/{all} pv`

`payment_schedule` leaves `i18n/terms.json` through the translate skill, and the term-critic reviews the diff. The new slip labels reuse the bank's terms (payee, reference number). Any new word goes through the skill.

## Risks / Trade-offs

- **[The `000000` due date has been seen working once, in one bank app]** → The guide allows it, and a payer who keys the data in by hand is unaffected. The guide page tells tenants to set the recurring payment's dates from the list. A real scan with a Kotivalo PDF stays on the owner's checklist, as the version 4 barcode already does.
- **[The slip is not to the standard's measures]** → The barcode itself follows the barcode guide (set C, module, height, quiet zones), and that is what apps and ATMs read. Recorded as a known deviation, not claimed as standard.
- **[Many pages]** → An occupant change every month gives up to 12 pages. Acceptable and rare. Each page is still one recurring payment, or one payment.
- **[A grouping key that misses a printed field]** → Two months would share a page whose rows are wrong for one of them. The key is built from the same part objects the rows are printed from, and a unit test asserts that changing any printed field splits the page.
- **[`expectedRent()` gains fields its other callers don't use]** → They are additive. The rent payments tests stay green, and a unit test covers the new fields.

## Migration Plan

No data migration. The deploy replaces the dialog and the PDFs at once. A rollback brings the old dialog back with no data loss, because nothing about the invoice is stored.

## Open Questions

- The guide page's advice on recurring payments (set the dates from the list) is wording for the guide group, not a requirement.
