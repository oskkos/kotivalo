## Context

- **The data:** a user's data is spread over about 20 tables, all keyed to a flat (`properties`) or to a tenancy of a flat. Access is per flat: `property_access` (owner or member, archived or not). A former owner has no access row but keeps their own ownership periods (`propertyRepository.listFormerlyOwnedForUser`, used by the year summary).
- **Reads by a list of flats** already exist for the year summary (`year-summary.server.ts`, `loadInputs`): ownership rows and names, tenancies with rents, occupants and fees, rent payments, charges and treatments, usage charges. Entries and deposit returns are read for one year only (`forPropertiesYear`). Receipts and documents have no read by a list of flats.
- **Files:** receipts and documents are in R2 and are served only by `/api/receipts/$receiptId` and `/api/documents/$documentId`, after an access check through `property_access`, with `fileResponse()`.
- **Limits:** Workers Free gives a request 10 ms of CPU and 50 subrequests. D1 allows at most 100 bound parameters in a statement. The year summary PDF already shows the pattern for heavy work on the client: `pdf-render.ts` is loaded with a dynamic import on the click.
- **The canvas** (`Tili.dc.html`) has a "Vie tiedot · CSV, PDF" row on the Account screen.

## Goals / Non-Goals

**Goals:**

- One download with everything a user can see in Kotivalo, readable without Kotivalo, in Excel.
- No Worker CPU spent on files: the Worker only reads rows and serves files as it does today.
- A fixed number of queries for the data, whatever the number of flats.

**Non-Goals:**

- Importing an export back into Kotivalo.
- A machine-readable JSON export. The spreadsheets are the format, and a JSON file can be added later if someone asks for it.
- Choosing what to export (by flat or by year). The whole set is small enough.
- Computed figures: rent statuses, the year summary and form 7H values. The year summary PDF covers them.
- Account deletion, in the next change.

## Decisions

### Rows from one server function, files from the existing routes

`getExportData` (in `features/data-export/functions.ts`) checks the session and returns `ExportData`: the account (name, email, language, appearance, created), the flats with the user's role and archived flag, and the rows of each table for those flats, with the ids the files need (`receiptId`, `documentId`). The browser then fetches each file from `/api/receipts/<id>` and `/api/documents/<id>`.

- **Why not one ZIP route on the Worker:** streaming hundreds of R2 objects through a ZIP writer needs CRC-32 over every byte. That's CPU on the Free plan's 10 ms and one subrequest per file over its 50.
- **Why not presigned R2 URLs:** R2 stays private and every file goes through the access check (CLAUDE.md). The existing routes already do that, and the export adds nothing new to secure.
- **Why one function for the rows:** one request, one session check, and the same "fixed number of queries" pattern as the year summary. A user with 10 flats and several years of entries has a few thousand rows: well under a megabyte of JSON.

### The reads

The loader is `features/data-export/export.server.ts`. Like `year-summary.server.ts`, it takes the repositories as dependencies, so a Workers test can call it directly:

- **Flats:** `listForUser`, `listArchivedForUser` and `listFormerlyOwnedForUser`.
- **For the accessible flats:** the year summary's existing reads (`ownership.rowsFor`, `ownership.namesFor`, `tenancies.forProperties`, `rentsFor`, `occupantsFor`, `feesFor`, `payments.forProperties`, `amounts.forProperties`, `usageCharges.forProperties`).
- **New reads**, in the repositories that own the tables:
  - `transactions.forProperties(ids)`: all years, each with its receipt's id, file name, type and size, from one query joining `receipts` (a left join, so an entry without a receipt is kept).
  - `depositReturns.forProperties(ids)`: all years.
  - `documents.forProperties(ids)`: each with its tenancy's id.
- **For former flats:** `ownership.rowsFor(formerIds)` keeps only the user's own periods. The flat's address (street address, postcode, city) comes from `listFormerlyOwnedForUser`; its room count, floor area and housing company are left empty, because they are the current owners' values now. A former flat has nothing else in the export, as in "A former owner's year summary".
- **Bound parameters:** every new read filters by property ids (at most a few dozen), never by a list of entry or tenancy ids, which could pass D1's limit of 100 parameters. The existing `rentsFor` and friends take tenancy ids; a user's flats have far fewer than 100 tenancies, and the existing year summary already relies on that.

### Spreadsheets in the browser, in the user's language

`features/data-export/csv.ts` is pure and tested in Vitest:

- `csvTable(rows, columns, locale)` writes one file: a header row of message texts, then one line per row.
- **Separator and decimals by language:** `;` and a decimal comma for `fi` and `sv`, which is what Excel set to Finnish or Swedish expects. `,` and a decimal point for `en`.
- **Fields:**
  - Amounts are euros with two decimals and no thousands separator (`1234,56`), so Excel reads them as numbers.
  - Dates are ISO (`2026-03-05`), which Excel reads in every locale.
  - Shares are percents with up to two decimals (`50` or `33,33`).
  - Codes (categories, kinds, contract types) are written as their UI text in the language, using the same messages as the app.
- **Quoting:** a field with the separator, a quote, or a line break is quoted, with quotes doubled. A field starting with `=`, `+`, `-` or `@` that isn't a number gets a leading `'`, so Excel doesn't run a typed note as a formula (CSV injection).
- **Encoding:** UTF-8 with a byte order mark, and CRLF line ends.

The files and their columns are listed in `export-files.ts` as data: one entry per file, with its message key for the file name and its columns. The spec's list of files and the test follow from it.

### Files in the ZIP

- **Paths:** `<folder>/<flat>/<name>`:
  - The folder is `kuitit`/`kvitton`/`receipts` or `dokumentit`/`dokument`/`documents`.
  - `<flat>` is the street address with `/`, `\` and control characters replaced.
  - The name is `<date> <original file name>`. A clash gets ` (2)`.
- **Linking rows to files:** the entries and documents spreadsheets have a column with the file's path in the ZIP, so a row can be matched with its file.
- **Order:** the paths are computed before any file is fetched (`exportPaths(data)`, pure, tested).
- **Fetching:** four files at a time, with `fetch` on the same origin (the session cookie goes along).
- **Errors per file:**
  - A 404 or 403 (the file was deleted meanwhile, or access was removed) puts the path in the missing list of the text file, and the export goes on; the notice after saving says how many files are missing.
  - Any other status (a 5xx, a 429) stops the export with the general error and saves nothing, for the same reason as a lost connection: a ZIP with files silently missing would look complete. An expired session is answered 404 by the file routes, so it counts as missing; a session lasts 30 days from the last use, so it isn't expected during an export.
  - A network error (`isNetworkError`) stops the export: an alert with `failureReason`, and nothing is saved. A half export would look complete.
- **The text file** (`lue-minut.txt`, `läs-mig.txt`, `read-me.txt`): the export's date and time, the user's name and email, one line per spreadsheet saying what it holds, and the missing files, if any.

### The ZIP library: fflate

`fflate` (MIT, about 8 kB gzipped, no dependencies, works in the browser) builds the ZIP:

- **Compression:** the spreadsheets are deflated. Receipts and documents (JPEG, PNG, WebP, PDF) are stored without compression, because they are compressed already and deflating them again only costs time on a phone.
- **Saving:** the result is a `Blob`, saved through an object URL and a temporary `<a download>`.
- **Loading:** `fflate` is loaded with a dynamic import on the click, as `jspdf` is, so it stays out of the account page's bundle.
- **Alternatives:**
  - `JSZip`: larger, and has had no release in years.
  - `client-zip`: streams, but streaming to disk needs the File System Access API, which phones don't have.

### The account page

A section _Omat tiedot_ under the appearance choice:

- **Text:** one line on what the download holds, then the button _Lataa tiedot_.
- **While running:** the button shows _Ladataan… 3/12_ (files fetched of all) and is disabled.
- **When done:** the browser's save dialog or download, and the button returns.

`DownloadButton` lives in `features/data-export/`, and the account page only places it.

### Logging

Logging follows CLAUDE.md: reads are not logged, and the export is a read. A failed `getExportData` throws and is logged as any server error. A failure in the browser is logged by `clientLog` as `data_export.failed` (`warn` with `network: true` for a lost connection), with counts only, never names or amounts.

## Risks / Trade-offs

- **[Memory on a phone]** The files sit in memory until the ZIP is built. Receipts are resized in the browser on upload (a few hundred kB each), so 500 receipts are around 150 MB. → Acceptable for 1–10 flats. If a phone fails, the error says to try on a computer, where memory is not a concern. Streaming to disk can come later.
- **[Many requests]** One request per file on the Worker: 500 files are 500 requests, each with a D1 access check and an R2 read. → Well inside the Free plan's 100,000 requests a day, and four at a time keeps the load gentle.
- **[Excel and CSV]** Excel's handling of CSV depends on the computer's regional setting, not the file. A Finnish user with an English Windows gets `;`-separated files in one column. → The separator follows the app's language, which usually matches the computer's, and the text file says how to import if the columns run together. An `.xlsx` writer would avoid this, but it's a larger dependency for a first version.
- **[Personal data of others]** The export holds tenants' names and contact details and co-owners' display names, all of which the user already sees in the app. → No email address of another user is included. The landlord is the controller of the tenant data (#77).
- **[A file deleted during the export]** The data was read first, so a receipt deleted meanwhile is in the spreadsheet but not in the ZIP. → It's listed as missing in the text file.

## Migration Plan

No migration. The section shows up with the deploy. To roll back, revert the commits; nothing is stored.

## Open Questions

None. The account deletion questions were settled with the user and belong to the next change.
