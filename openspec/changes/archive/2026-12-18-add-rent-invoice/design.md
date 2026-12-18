## Context

A tenancy (`tenancies`) has the tenant's name and contact details, the due day and its periods: rent, one-off rents, occupants and tenant fees. `expectedRent(periods, tenancy, month)` and `rentDueDate(tenancy, month)` in `features/rent-payments/status.ts` already give a month's expected rent with its parts (the rent, prorated by days or a one-off amount, and each fee, per occupant or flat) and its due date, as the Tenancy page and the rent payments show them. Nothing about where the rent is paid is stored.

The year summary's PDF (`features/year-summary/`) is the one PDF in the app: the server gives a view, a pure `pdfDocument()` turns it into a document model that Vitest reads, and `pdf-render.ts`, the only file importing jsPDF, draws the model in the browser. It is loaded with `createClientOnlyFn(() => import(…))`, so jsPDF stays out of the Worker. `pdf-render.ts` and `pdf-document.ts` are written for the year summary only.

Plus coverage comes from `planRepository(db).summary(userId).covered` (the statistics use it), and who may record on a flat from `recordingCheck()` in `features/plus/recording.server.ts` (`sharing_owner_only` for a member without recording rights, `flat_read_only` when no one may record). A flat Plus covers is never read-only.

The decisions on scope were made in the exploration of #140 on 2026-12-18 (proposal).

## Goals / Non-Goals

**Goals:**
- An invoice a Finnish bank app can pay by scanning or pasting the virtual barcode, with correct reference and barcode digits, proven by tests against worked examples.
- The amounts on the invoice exactly those of the Tenancy page and the rent payments, from the same function.
- No write on a page view: the reference is given in a save the user makes.
- jsPDF and the barcode drawing stay out of the Worker.

**Non-Goals:**
- A reference typed by the landlord, foreign accounts, the RF-based virtual barcode (version 5), a QR code.
- Invoices of earlier tenancies, sending invoices by email, storing invoices or invoice numbers.
- Matching payments by the reference (a bank connection, later).

## Decisions

### 1. Three columns on `tenancies`, not a table of accounts

`rent_account_iban` (text, `FI` + 16 digits), `rent_account_holder` (text) and `reference` (text, 9 digits, unique index), all nullable. The account belongs to the tenancy because the lease names it, and co-owners may use one owner's account, a joint one or change it between tenancies; a per-flat or per-owner account would either rewrite past tenancies or not fit co-ownership. The form starts from the flat's latest other tenancy with an account (by `valid_from`), which takes away the retyping.

`reference` is text, not an integer, because it is an identifier with meaningful digits and RF forms are built from its digits. A unique index allows any number of NULLs in SQLite and PostgreSQL alike. The migration only adds columns, so it passes `breaking.test.ts` and the previous version keeps working.

The repository reads the account apart from the tenancy (`rentAccount()`, `latestRentAccount()`), not as columns of `Tenancy`, so that no tenancy read on a flat Plus doesn't cover can carry the account or the reference by accident; the server decides who gets them.

*Alternative:* a `rent_accounts` table shared by tenancies: a join for one value, and changing it would change every tenancy using it, which the spec forbids.

### 2. The reference is given in the account's first save

The save is one guarded statement: `UPDATE tenancies SET rent_account_iban = ?, rent_account_holder = ?, reference = COALESCE(reference, ?) WHERE id = ?`. The candidate comes from `crypto.getRandomValues` (8 digits, the first 1–9) and `referenceOf(base)` adds the check digit. If the unique index refuses it, the server draws again, up to five times, then fails with `unexpected` (with 90 million bases, five collisions in a row would mean a bug). `COALESCE` keeps an existing reference even if two saves race. It is standard SQL, written in the repository next to the statement with a comment.

*Alternative:* giving every tenancy a reference in a migration. SQLite has no portable way to draw digits with a check digit in SQL, and it would put references on tenancies of flats without Plus. *Alternative:* giving one on first view of the Tenancy page: a write on a read, which the project avoids.

### 3. Version 4 of the virtual barcode, Finnish IBANs only

The virtual barcode's version 4 carries the national reference, version 5 the RF reference; both carry the account as the 16 digits after `FI`, so neither works for a foreign IBAN. Version 4 is enough because the reference is national, and the RF form is printed for a payer who wants it. The IBAN check is the ISO 13616 mod 97 check after moving the first four characters to the end and turning letters into numbers, done on digits in chunks so it stays within safe integers.

Pure functions in `features/rent-invoices/`:
- `referenceOf(base)`, `rfOf(reference)`, `groupReference()`, `groupRf()`
- `parseIban(text)` → `FI` + 16 digits or the reason `iban_invalid`, `groupIban()`
- `virtualBarcode({ iban, cents, reference, dueDate })` → 54 digits, or null when the total is 0 or over 99 999 999 cents
- `code128c(digits)` → the bar and space widths in modules, from the start character C (105), the digit pairs (values 0–99), the check character (the start value plus each pair's value times its position, modulo 103) and the stop pattern.

The worked values in the spec (`48203915` → `482039152`, `RF59…`, the 54-digit barcode) were computed for the proposal and are the first tests.

**Checked against the guide** (done in the implementation, 2026-12-18): *Pankkiviivakoodi-opas*, Finance Finland (Finanssiala ry), version 5.3 (published 8.11.2012, corrected 21.10.2019), https://www.finanssiala.fi/wp-content/uploads/2021/03/Pankkiviivakoodi-opas.pdf. It matches the spec; nothing changes:
- Version 4 is for an IBAN account and a national reference. Fields from the left: quiet zone, start character C, version `4` (1), the IBAN's numeric part without `FI` (16), euros (6), cents (2), reserve `000` (3), the national reference with leading zeros (20), the due date `VVKKPP` (6), the check character, the stop character, quiet zone: 54 digits. The due date may be filled with zeros; the reference is always required.
- The amount: a total over 99 999 999 cents prints either `00000000` or no barcode; the spec's choice is no barcode.
- The symbol is Code 128 (ISO/IEC 15417) in character set C only, with no switching. The check character is modulo 103 over the start character (value 105, weight 1) and the pairs (weights 1, 2, 3 … 27).
- Print size: the barcode is 70–105 mm wide (first bar's front edge to the last bar's back edge; 105 mm preferred), 10.0–12.7 mm high, at most 5.0 mm of free space under it, centred horizontally. The quiet zones are at least 20 mm on each side, with nothing printed in them. No text is printed directly above or under the symbol.
- The symbol is 29 symbol characters of 11 modules plus the 13-module stop: 332 modules, so a module width of 0.3 mm gives 99.6 mm. The renderer uses 0.3 mm and a height of 12 mm.

### 4. One server function gives the months; the browser draws

The Tenancy page's loader gets a small `rentInvoice` part: whether the flat is covered, the account, the holder and the reference (none of them when it isn't covered), and whether the user may edit or download. The dialog calls `getRentInvoiceData({ tenancyId })` once when it opens. Its answer has the tenant's name, the flat's address, the account, the reference, the due day, and the offered months (from the tenancy's start to twelve months after the current month, cut at its end), each with its due date and its `expectedRent` parts and total, computed on the server with the existing functions. Both the invoice and the schedule, any month, any period, any language, are built from that answer without another request.

The answer is refused with `property_not_found` without access, `sharing_owner_only` for a member without recording rights (from `recordingCheck()`), and `rent_invoice_no_plus` on a flat no Plus covers. Setting the account is refused the same way, and with `sharing_owner_only` for every member.

Parts keep their kind codes and descriptions, not text, so the browser renders them in the chosen language. A one-off rent's note is left out of the answer, as it is not printed.

### 5. Shared PDF drawing, two document models of their own

The drawing parts that are not about the year summary (the A4 page and margins, the logo, the font and `pdfText`, text in columns, lines, the page footer) move from `year-summary/pdf-render.ts` to a shared module, `src/components/pdf/`, loaded only in the browser. The year summary's PDF must come out the same: its existing tests stay unchanged and pass. The ESLint exception that lets `pdf-render.ts` import `colors` moves with it (`eslint.config.js`, CLAUDE.md).

`rent-invoices/invoice-document.ts` and `schedule-document.ts` are pure: data + locale + today → a document model with blocks (heading, two address columns, a table of parts, a total, the reference box, the barcode). The barcode block holds `code128c()`'s widths, and the renderer draws them as filled rectangles. Vitest tests the models, as with the year summary; Playwright tests the download.

*Alternative:* a barcode library: the common ones (JsBarcode, bwip-js) draw on a canvas or SVG and add weight to the browser bundle; Code 128C for digits is about a hundred lines with a known check.

### 6. Language

The dialog has the language choice, defaulting to `getLocale()`. Every text in the models comes from Paraglide messages called with `{ locale }`, and amounts and dates from `formatMoney(cents, locale)` and `formatDate(iso, locale)`, which already take a locale. The file name's word (`vuokralasku`, `hyresfaktura`, `rent-invoice`; `maksuaikataulu`, `betalningstidtabell`, `payment-schedule`) comes from messages too; the address part reuses the slug of `pdfFileName()`.

The Swedish and English words (*hyresfaktura*, *betalningstidtabell*, *referensnummer*, *betalningsmottagare*, *virtuell streckkod*) are research for the `translate` skill, with the Tax Administration's and Finance Finland's Swedish and English pages as sources; the words above are only a starting point.

### 7. Recording and logging

Saving the account goes through `recordChange` with the new kind `tenancy.rent_account_set` (subject: the tenancy, so the change opens the Tenancy page and reads with the tenant's name), which also logs it at `info` without values. The reference is part of the same save and has no event of its own. Downloads are reads and are not logged; a failed download is logged in the browser with `clientLog.error` as `rent_invoice.download_failed` with no names or amounts.

### 8. The Kotivalo logo on the PDFs

Both PDFs carry the Kotivalo logo as the year summary's PDF does, from the shared renderer (decided by the user on 2026-12-18). An invoice goes from the landlord to the tenant, so the logo is also a small mark of where it was made.

### 9. Personal data

The payee's IBAN and name are personal data of the landlord, a co-owner or a third person. They are seen by everyone with access to the flat (as tenant details are), exported, and kept with the tenancy. The privacy notice and `docs/privacy/record-of-processing.md` gain them; no new recipient, so `TERMS_VERSION` stays. The IBAN and the name are never logged.

## Risks / Trade-offs

- [A wrong barcode layout makes bank apps refuse or misread the invoice] → worked examples as tests, the guide checked before coding (decision 3), and a manual check: scan a generated invoice with at least one Finnish bank app before merging. If no app is at hand, say so in the PR.
- [The barcode prints too small or blurry to scan] → module width and height from the guide, drawn as vector rectangles, and the virtual barcode's digits are always printed for pasting.
- [A landlord prints an invoice for a month whose rent later changes] → the invoice is made from today's data and dated; nothing is stored, so a new download gives the new amount.
- [Members see the account number] → it is shared tenancy data like the tenant's phone number; the privacy notice says who sees it.
- [The shared PDF module changes the year summary's PDF by accident] → the year summary's document and render tests stay unchanged in the extraction commit; a look at one generated year summary PDF before and after.
- [Plus ends and the tenant keeps paying with the reference] → the reference is kept, only hidden; it returns with Plus, so payments stay recognisable.

## Migration Plan

One additive migration (three nullable columns and a unique index), applied before the deploy as usual. Rolling back the code leaves the columns unused. No backfill.

## Open Questions

- The exact Swedish and English terms (decision 6), to be settled with the `translate` skill and the `term-critic` agent.
