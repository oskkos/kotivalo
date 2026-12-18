## 1. Reference, IBAN and barcode functions

- [x] 1.1 Open Finance Finland's bank barcode guide (*Pankkiviivakoodi-opas*) and check the version 4 layout, the Code 128 rules (number set C, check character, quiet zones, module width and height) against design 3; write the source and the findings into design.md, and stop and tell the user if the spec's layout is wrong
- [x] 1.2 `features/rent-invoices/reference.ts`: `referenceOf(base)`, `rfOf(reference)`, `groupReference()`, `groupRf()`; `iban.ts`: `parseIban(text)` (Finnish only, mod 97 in chunks), `groupIban()`
- [x] 1.3 `barcode.ts`: `virtualBarcode({ iban, cents, reference, dueDate })` (null for 0 and over 99 999 999 cents) and `code128c(digits)` (bar and space widths in modules)
- [x] 1.4 Vitest: "The check digit", "A check digit of zero", "A mistyped IBAN is refused", "A foreign IBAN is refused" (as parse results), "The virtual barcode's digits", "The bank barcode encodes the same digits", "A zero total has no barcode", and an IBAN with spaces and lower case

## 2. The columns and the repository

- [x] 2.1 `tenancies`: `rent_account_iban`, `rent_account_holder` and `reference` (nullable, unique index) in `schema.ts`; `pnpm db:generate` and the committed migration
- [x] 2.2 `tenancyRepository`: the new columns in the tenancy's reads; `setRentAccount(tenancyId, iban, holder, candidate)` as one guarded `UPDATE` with `COALESCE(reference, ?)` that tells a unique-index refusal apart (design 2); `latestRentAccount(propertyId, exceptTenancyId)`
- [x] 2.3 Workers tests: setting and changing the account, the reference kept on a second save and in a race, a colliding candidate refused by the index, the latest account of the flat's other tenancies, and the flat deletion cascade unchanged

## 3. Shared PDF drawing

- [x] 3.1 Move the parts of `year-summary/pdf-render.ts` that aren't the year summary's (A4 page, margins, logo, font and `pdfText`, columns, lines, the footer) to `src/components/pdf/`, loaded only in the browser; move the ESLint exception for `colors` with it and update the line in CLAUDE.md, and the layer model if `scripts/docs/layers.ts` needs it
- [x] 3.2 The year summary's PDF tests pass unchanged, and one year summary PDF looks the same before and after

## 4. Server functions, messages and terms

- [x] 4.1 The terms *viitenumero*, *saaja*, *vuokralasku*, *maksuaikataulu* and *virtuaaliviivakoodi* in `i18n/terms.json`, and the messages of the card, the dialogs, the PDFs, the reasons `iban_invalid`, `account_holder_required` and `rent_invoice_no_plus`, and the change kind *Saajan tili tallennettu*, in Finnish, then Swedish and English with the `translate` skill and the `term-critic` review
- [x] 4.2 `features/rent-invoices/schemas.ts` and `rent-invoices.server.ts`: setting the account (owners only, covered flats only, the reference drawn with up to five tries, through `recordChange` with the kind `tenancy.rent_account_set`), the Tenancy page's `rentInvoice` part (nothing of the account on a flat Plus doesn't cover, the latest account to start from), and `getRentInvoiceData` (the offered months with due dates and `expectedRent` parts, without one-off notes; design 4); `functions.ts`
- [x] 4.3 The change kind in `features/change-history/kinds.ts` (subject: the tenancy) and its message; `recorded.test.ts` passes
- [x] 4.4 Workers tests: "Setting the account" (the log line without the account number), "A member can't set the account", "A reference in use is drawn again", "The reference stays when the account changes", "Changing the account keeps the other tenancy's", "The server refuses a flat without Plus", "Setting a rent account is recorded", the offered months ("The months end with a fixed term") and their amounts, a member without recording rights refused the data, and a user without a session refused

## 5. The card and the account form

- [x] 5.1 `RentInvoiceCard.tsx` on the Tenancy page below the fees card: the account, the reference and RF with copy buttons, *Muokkaa*, *Lisää saajan tili*, *Lataa lasku* by role; the Plus card with `PlusLine` on a flat Plus doesn't cover; nothing on a vacant flat
- [x] 5.2 `RentAccountDialog.tsx` with TanStack Form, `TextField` and the shared schema, starting from the flat's latest account; component tests for its reasons and the starting values
- [x] 5.3 `e2e/support/` helpers for setting the account and opening the dialog, with their lines in the support README
- [x] 5.4 Playwright in `e2e/rent-invoices.spec.ts`: "Setting the account", "A new tenancy starts from the flat's latest account", "The card with an account", "The card without an account", "A member with recording rights downloads but doesn't edit", "A member without recording rights only sees", "A vacant flat has no card", "A free user sees the Plus card", "A co-owner's Plus opens the card", "The account returns with Plus", "The rent invoice card is marked", and a set rent account reading in the change history ("A set rent account reads with the tenant")

## 6. The PDFs and the download dialog

- [x] 6.1 `invoice-document.ts` and `schedule-document.ts`: the pure document models from the data, the locale and today (design 5 and 6), and their file names
- [x] 6.2 The renderer for the two models on the shared PDF module, drawing the barcode's widths as rectangles, loaded with `createClientOnlyFn`
- [x] 6.3 `RentInvoiceDialog.tsx`: *Vuokralasku* or *Maksuaikataulu*, the month or the period with its defaults, the language, *Lataa PDF*, the reversed period refused, the failure alert with `failureReason()` and `rent_invoice.download_failed` logged
- [x] 6.4 Vitest: "The month's parts and total", "A one-off rent shows without its note", "The first month in proportion", "The payer and the payee", "The invoice carries the Kotivalo logo", "A year's schedule", "The schedule ends with the tenancy", "A Swedish invoice from the Finnish app" (the model and the file name), "The default month", "The due date today is still this month", "A reversed period is refused"
- [x] 6.5 Playwright: "Downloading the invoice", "A failed download", "The language defaults to the user's own", a schedule download, and the Tenancy page with the dialog in the axe scan
- [x] 6.6 Check that `pnpm check:worker-size` after a production build shows no jsPDF or barcode code in the Worker; scan one generated invoice with a Finnish bank app, or say in the PR that it wasn't done (worker size checked; the invoice was not scanned with a bank app)

## 7. Plus card, privacy and data export

- [x] 7.1 The Plus card on the account page lists rent invoices in three languages; update "A free user sees the free tier and their use" and "A Plus user sees Plus"
- [x] 7.2 The privacy notice in three languages (`features/privacy/content/`, `PRIVACY_DATE`) and `docs/privacy/record-of-processing.md`: the rent account, the holder and the reference; Playwright "The privacy notice names the rent account"
- [x] 7.3 The data export's tenancies file gets the account, the holder and the reference; Workers test "A tenancy's rent account and reference are included"
- [x] 7.4 CONCEPT.md (§4.6 Plus contents, the `tenancies` row of the data model), `docs/agents/current-state.md` (the rent invoices, the shared PDF module), and `openspec/config.yaml` if its summary changes

## 8. The user guide

- [x] 8.1 With the `generate-user-guides` skill, a page `vuokralasku` in fi, sv and en with the Plus badge: setting the account, the reference, the invoice and the schedule, the language; its capture script, its place in `docs/guide/lib/sidebar.ts` and the front page's list; update the Kotivalo Plus page and the Tenancy page's guide where the card shows
- [x] 8.2 `pnpm guide:check` passes, and the touched pages are captured with a fresh `GUIDE_DEMO_TAG` and looked at in all three languages

## 9. The full run and the archive

- [x] 9.1 `pnpm check:traceability` and the full `pnpm test` pass locally; CI is green on the last push
- [x] 9.2 The `pr-review` skill, and its findings handled
- [ ] 9.3 `openspec archive add-rent-invoice` as the PR's last commit, with the purpose of the `rent-invoices` spec written
