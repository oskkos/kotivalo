## Why

A user can't take their data out of Kotivalo. They need it to keep their own records, to move to another tool, and to answer a data subject request (#77), which today would be a manual job. This is the first half of #85. Account deletion comes next, in a change of its own, and the export comes first so that a user can take their data before deleting.

## What Changes

- **Downloading one's data** from the account page: a section _Omat tiedot_ with the button _Lataa tiedot_ and a line on what the download holds. One ZIP file, `kotivalo-<YYYY-MM-DD>.zip`:
  - spreadsheet files (CSV) that open in Excel, one per kind of data: the account, flats, ownership, tenancies, rents, occupants, tenant fees, rent payments, deposit returns, entries, charges, the financing charge treatment, usage charges and documents
  - the receipt and document files, in folders by flat, each named in the spreadsheets so an entry can be matched with its receipt
  - a text file (`lue-minut.txt` in Finnish) that says when the export was made and lists any file that could not be included
- **What it holds:** every flat the user has access to, archived ones included, with all of its data. Flats the user formerly owned (no access, as in "A former owner's year summary") contribute only the flat's address and the user's own ownership periods. Other people appear by display name, never by email address. Sessions, sign-in codes and logs are not included. Computed figures (rent status, the year summary) are not included; the year summary PDF already gives them.
- **Built in the browser:** the server function returns the data as JSON, and the browser fetches the files through the existing access-checked routes (`/api/receipts/$receiptId`, `/api/documents/$documentId`), writes the spreadsheets in the user's language and builds the ZIP. The Worker never zips. On the Workers Free plan a request has 10 ms of CPU, and a ZIP of hundreds of receipts would not fit.
- **The spreadsheet format follows the language:** in Finnish and Swedish `;` between columns and a decimal comma, in English `,` and a decimal point. Dates are `YYYY-MM-DD`, amounts are euros with two decimals, and the files are UTF-8 with a byte order mark, so Excel shows ä and ö.
- **Progress and failure:** the button shows how many files have been fetched. A lost connection stops the export with an error and saves nothing. A file the server no longer has is listed in the text file, and the export still completes.
- **Not in this change:** account deletion (the next change: an emailed code, immediate; co-owned flats keep their ownership periods under an anonymised name; flats the user owned alone are deleted as when deleting a flat). Also left out is a tax rate setting from the canvas's Account sketch: 30 % and 34 % are set by law, not chosen per user, and the estimate already follows them (#19).

## Capabilities

### New Capabilities

- `data-export`: downloading one's own data from the account page as a ZIP of spreadsheets and files, what it contains, its format, and how a failure is handled.

### Modified Capabilities

- `account`: "The account page" also shows the _Omat tiedot_ section with the download.

## Impact

- **Tables:** none. The export reads existing tables only.
- **UI screens:** the account page (`/account`) gets an _Omat tiedot_ section. The Design canvas's Account screen (`Tili.dc.html`) has a "Vie tiedot · CSV, PDF" row under _Verotus ja tiedot_. The section follows it with a button rather than a row to a page of its own, because the export has nothing to choose. The canvas's tax rate and bank connection rows are not built.
- **Code:**
  - `features/data-export/`: the server function `getExportData`, the pure builders of the spreadsheets and the ZIP's file list (`csv.ts`, `export-files.ts`), and the download button with its progress
  - repository reads by a list of flats where they are missing: all years of entries and deposit returns, receipts and documents of a list of flats, and the user's own ownership periods of former flats
  - `features/account/AccountPage.tsx`: the new section
  - messages in fi, sv and en: the section, the progress, the errors, the column headings and the file names
- **Dependencies:** `fflate` (MIT) for the ZIP, loaded with a dynamic import on the click, as `jspdf` is.
- **Limits:** the files are held in the browser's memory while the ZIP is built. A user's own uploads are capped at 500 MB, and a shared flat can add files uploaded by others. Phones with little memory may fail on a very large export (see design).
- **User guide:** the account page in the guide gets the download.
- **Related:** #85 (this is part 1), #77 (data subject requests), the next change for account deletion.
