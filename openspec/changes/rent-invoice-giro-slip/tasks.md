## 1. Remove the international reference (RF)

- [x] 1.1 `RentInvoiceCard.tsx`: drop the RF row and its copy button; `getRentInvoiceCard` drops `rf` (design 7)
- [x] 1.2 `invoice-document.ts` and `schedule-document.ts`: drop the RF pair; delete `rfOf`, `groupRf` (and `mod97` if nothing else uses it) from `reference.ts` with their tests
- [x] 1.3 Remove `rent_invoice_rf`, `rent_invoice_copy_rf` and `rent_pdf_rf` from `messages/fi.json`, `sv.json` and `en.json`
- [x] 1.4 Tests: "The check digit" and "A check digit of zero" without the RF form; "The card with an account" shows no RF form (component test and `e2e/rent-invoices.spec.ts`); the documents tests no longer expect the RF pair
- [x] 1.5 `docs/agents/current-state.md` and CONCEPT.md §4.6: no RF form

## 2. The rent parts' price and days, the pages and the barcode's due date

- [x] 2.1 `rent-payments/status.ts`: `RentPart` gets `perMonth` on the rent and `days: { runs, of } | null` on every part (design 1); a unit test for a prorated month, a full month and a one-off rent; the rent payments tests stay green
- [x] 2.2 `invoice-data.ts` and `getRentInvoiceData`: `InvoicePart` carries `perMonth`, `days` and `oneOff`; the Workers test of the invoice data checks them for `Sari Mäki`'s first month
- [x] 2.3 `pages.ts`: `invoicePages(months)`, which makes runs of consecutive months with an equal key of every printed field (design 2); unit tests: a rent change splits, a one-off rent equal to the rent still splits, a prorated month is alone, a gap splits, and changing any one printed field splits
- [x] 2.4 `barcode.ts`: `virtualBarcode()` takes `dueDate: IsoDate | null` and writes `000000` for null; Vitest "A page of several months has no due date in the barcode" at the function level

## 3. The invoice of a period: model and renderer

- [x] 3.1 `document.ts`: `RentPdf` with `pages` (title and blocks each), the `SlipBlock`, `periodText(first, last, locale)` (one month, same year, across years, in fi, sv and en), and `rentFileName()` with an optional last month (design 3, 6)
- [x] 3.2 Rewrite `invoice-document.ts` as `invoiceDocument(data, { from, to }, locale)`. Each page has its parties, the itemization as price × quantity = total with the days fraction in a prorated month, the amount a month, the due date or the list, the next page's note and the slip. The slip has the due date or *Eräpäivät yllä*, and the barcode with the due date or `000000`. The zero and over-limit rules stay (design 5).
- [x] 3.3 `rent-render.ts`: one PDF page per model page and the slip anchored at the bottom: dashed line, labelled boxes, the virtual barcode's digits apart from the bars, and the bank barcode with its quiet zones. Content that would reach the slip continues on a new page (design 4). Render a sample with two pages to PNG and look at it.
- [x] 3.4 The dialog's *Vuokralasku* kind calls `invoiceDocument` with the chosen month as both the first and the last; *Maksuaikataulu* is left to group 4
- [x] 3.5 The new PDF messages in Finnish, then Swedish and English with the `translate` skill: column headings, the amount a month, the due-date list, the next page's note, the slip's labels, *Eräpäivät yllä*, the days fraction; remove `rent_pdf_no_barcode` if reworded
- [x] 3.6 Vitest (`documents.test.ts`): "The month's parts and total", "A rent change starts a new page", "A one-off rent is a page of its own", "The first month in proportion", "A fee in the first month in proportion", "The payer and the payee", "The invoice carries the Kotivalo logo", "A page of one month", "A page of several months", "The virtual barcode's digits", "A page of several months has no due date in the barcode", "A zero total has no barcode", "A Swedish invoice from the Finnish app"

## 4. One download: the dialog with a period

- [x] 4.1 `RentInvoiceDialog.tsx`: no kind toggle or single month; the first and the last month with `defaultPeriod()` and `periodProblem()`, one month by choosing the same month twice (design 6); delete `schedule-document.ts` and its tests; `MAX_SCHEDULE_MONTHS` → `MAX_INVOICE_MONTHS`
- [x] 4.2 Messages: remove `rent_download_kind_*`, `rent_download_month`, `rent_pdf_schedule_title`, `rent_pdf_file_schedule`, `rent_pdf_column_month`, `rent_pdf_column_due`; reword the `rent_invoice_period_too_long` reason to *vuokralasku*; remove `payment_schedule` from `i18n/terms.json`; `translate` skill with the `term-critic` review of the `i18n` and `messages` diff
- [x] 4.3 Vitest (`months.test.ts`): "The default period", "The due date today is still this month", "The months end with a fixed term"
- [x] 4.4 Playwright (`e2e/rent-invoices.spec.ts`, describe "Downloading a rent invoice"): "The default period", "Downloading the invoice", "Downloading one month", "A reversed period is refused", "A period longer than twelve months is refused", "A failed download"; "The language defaults to the user's own" stays; remove the "Downloading a payment schedule" describe; update `e2e/support/` helpers and their README lines
- [x] 4.5 `pnpm check:traceability`; `docs/agents/current-state.md` and CONCEPT.md §4.6 describe one rent invoice of a period with a slip on each page

## 5. The user guide

- [x] 5.1 `docs/guide/src/content/docs/vuokralasku.mdx` and its `sv/` and `en/` pages with the `generate-user-guides` skill: one download with a period, a page per run of equal months, the slip and its barcode, setting a recurring payment's dates from the list, no RF; the description in the frontmatter and the front page's line; requirement hashes from `pnpm guide:hash rent-invoices`
- [x] 5.2 `capture/vuokralasku.capture.ts`: the dialog without the kind toggle; capture the page in three languages with a fresh `GUIDE_DEMO_TAG` and look at the shots; `pnpm guide:check`

## 5a. Late change: the virtual barcode's digits below the bank barcode

- [x] 5a.1 By the owner's choice after group 5: the slip prints the virtual barcode's digits on one line directly below the bank barcode instead of in a box at the top right (against the guide's advice; spec, design and proposal say so); the guide pages and their hashes follow

## 6. Review and archive

- [x] 6.1 The full `pnpm test`, `pnpm check:traceability`, `pnpm knip` and `pnpm guide:check` pass locally, and CI is green on the last push
- [x] 6.2 Run the `pr-review` skill and handle its findings
- [ ] 6.3 `openspec archive rent-invoice-giro-slip` as the PR's last commit
