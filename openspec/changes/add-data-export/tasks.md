## 1. Reads by a list of flats

- [x] 1.1 `transaction.repository.server.ts`: `forProperties(propertyIds)`, every year, oldest first, each row with its receipt (id, file name, content type, size) from one left join on `receipts`; filtered by property ids only.
- [x] 1.2 `deposit-return.repository.server.ts`: `forProperties(propertyIds)`, every year, with the tenancy id.
- [x] 1.3 `document.repository.server.ts`: `forProperties(propertyIds)`, with the tenancy id, file name, content type and size.
- [x] 1.4 Workers tests for the three reads: two flats and a third that isn't asked for, an entry with and one without a receipt, entries in 2024 and 2026, an empty id list.
- [x] 1.5 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` on the three repository test files.

## 2. The spreadsheet format

- [x] 2.1 `features/data-export/csv.ts`, pure: `csvTable(columns, rows, locale)` returns the file's text. It covers the separator and the decimal by language, quoting, the formula guard, the BOM and CRLF. Field helpers: `euros(cents, locale)`, `percent(basisPoints, locale)`, ISO dates as they are.
- [x] 2.2 `csv.test.ts`, describe "The data export's spreadsheet format", one test per scenario, plus a test each for an empty field, a negative amount and a share of 33,33 %.
- [x] 2.3 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/data-export`.

## 3. The export's files and their columns

- [x] 3.1 `features/data-export/export-data.ts`: the types of `ExportData`, the JSON the server function returns (account, flats with role, archived and former flags, and the rows per table with ids, and display names of owners).
- [x] 3.2 `features/data-export/export-files.ts`, pure:
  - `exportFiles(data, locale)` returns each spreadsheet's file name and text, in the order of the spec. Codes are written with the app's own message functions (categories, kinds, contract types, roles, treatment).
  - `exportPaths(data, locale)` returns each receipt's and document's path in the ZIP, with sanitised flat names and ` (2)` for clashes.
  - `readMe(data, missing, locale, now)` returns the text file.
- [x] 3.3 Messages in fi, sv and en: the file names (`tili.csv`, `asunnot.csv`, …), each column heading, the folder names, the text file and the role texts _Omistaja_, _Jäsen_, _Entinen omistaja_. Write them with the `translate` skill, so the term bank is followed, and have the `term-critic` agent review any term bank change.
- [x] 3.4 `export-files.test.ts`: the files are present for a user without flats with headings only, an archived flat is marked, a former flat has only the user's periods, the same names on the same day get ` (2)`, a street address with `/` is made safe, the entry row names its receipt's path, and `readMe` lists missing files.
- [x] 3.5 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/data-export src/messages.test.ts scripts/terms`.

## 4. The server function

- [x] 4.1 `features/data-export/export.server.ts`: `loadExportData(deps)` with the repositories as dependencies.
  - The flats come from `listForUser`, `listArchivedForUser` and `listFormerlyOwnedForUser`, then the year summary's reads and group 1's reads for the accessible flats, and `ownership.rowsFor` for the former ones, keeping only the user's own periods.
  - It uses a fixed number of queries, whatever the number of flats.
- [x] 4.2 `features/data-export/functions.ts`: `getExportData` (GET), which checks the session and returns `loadExportData` for the signed-in user.
- [x] 4.3 `export.server.test.ts` (Workers), describe "What the data export contains", one test per scenario:
  - the archived flat
  - another user's flat
  - co-owners by name, and no email address anywhere in the JSON
  - the former owner's flat
  - all years
  - a user without flats
  - The session check of `getExportData` has no test: a server function runs only inside TanStack Start's runtime, which Workers tests don't have, as for every other feature's `functions.ts`.
- [x] 4.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/data-export`.

## 5. The download on the account page

- [x] 5.1 Add `fflate` (`pnpm add fflate`).
- [x] 5.2 `features/data-export/zip.ts`: `buildExport(data, locale, fetchFile, onProgress)`.
  - It fetches the files four at a time through `/api/receipts/<id>` and `/api/documents/<id>`.
  - A non-200 response goes on the missing list. A network error rejects.
  - It zips with fflate: the spreadsheets deflated, the files stored.
  - It returns a `Blob`.
  - fflate is imported dynamically.
- [x] 5.3 `features/data-export/DownloadButton.tsx`:
  - the button with the progress (_Ladataan… 3/12_)
  - saving through an object URL
  - the error alert with `failureReason`
  - `clientLog` `data_export.failed` with counts only
  - Component test for the disabled state and the progress text.
- [x] 5.4 `AccountPage.tsx`: the section _Omat tiedot_ with its line and `DownloadButton`, under the appearance choice. Add its messages in fi, sv and en.
- [x] 5.5 `e2e/support/data-export.ts`: `downloadExport(page)`. It selects _Lataa tiedot_, waits for the download and returns its file name and its entries unzipped with fflate.
- [x] 5.6 `e2e/data-export.spec.ts`:
  - describe "Downloading one's data" with its three scenarios
  - describe "Receipts and documents in the data export" with its four scenarios (the 404 case through `page.route`)
  - describe "A failed data export" with `page.route(...).abort('internetdisconnected')`
  - update the account page test for "Opening the account page from the flats list" (_Lataa tiedot_ is shown)
  - Add an axe scan of the account page with the section to `e2e/accessibility.spec.ts` if the walk doesn't already cover it.
- [x] 5.7 CLAUDE.md: the export in "Current state", `data-export.ts` in the e2e helpers.
- [x] 5.8 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/data-export src/features/account`, `pnpm test:e2e e2e/data-export.spec.ts e2e/account.spec.ts e2e/accessibility.spec.ts` and `pnpm check:traceability`.

## 6. The user guide

- [x] 6.1 With the `generate-user-guides` skill, add the download to the account page of the guide, citing "Downloading one's data", "What the data export contains", "Receipts and documents in the data export" and "A failed data export", and update the citation of "The account page". List "The data export's spreadsheet format" in `docs/guide/not-in-guide.json` only if the page doesn't describe the format.
- [x] 6.2 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 7. Full checks, review and archive

- [ ] 7.1 Run `pnpm test`, `pnpm test:e2e`, `pnpm check:traceability` and `pnpm guide:check`; all pass.
- [ ] 7.2 Run the `pr-review` skill and fix its findings.
- [ ] 7.3 `openspec archive add-data-export` as the PR's last commit (`docs(openspec): archive add-data-export`).
