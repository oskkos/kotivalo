## Why

On a computer a flat's rent payments are a 720 px list in a 1920 px window, and looking at the months one after another means going back and forth between the list and each month (issue #323, its sixth step). The board was agreed on 2026-12-26.

## What Changes

- From 1200 px, the rent payments page shows the chosen year's months as a table (the month, the tenant when there are several, the due date, the payment date, the status and the amount paid, with their sum), and beside it the rent received in the year, the warning about unpaid months and *Merkitse vuoden … vuokrat maksetuiksi*.
- From 1200 px, a month's payments open beside that table instead of in its place, with the month's row marked. The month keeps its own address.
- Recording and deleting a payment and the one-off rent work as they do now, with the same dialogs and form (decided on 2026-12-27: the board's fields inside the panel are left out).
- Below 1200 px nothing changes.
- Different from the board: the last row is *Kuukaudet yhteensä* and sums what is paid for the year's months. The rent received in the year, by payment date, stays in its own card: the two differ when a rent is paid in another year than its month.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rent-payments`: a new requirement for the months as a table with the chosen month beside it.
- `layout`: the rent payments page and a month's payments page use the 1600 px column from 1200 px.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** none new. A month's page also reads the flat's rent payments, at every width, because the server doesn't know the window's width.
- **Shared components:** `components/DetailsPanel.tsx` (its header takes a line under the title).
- **Features:** `rent-payments/` (`RentTable.tsx`, `RentPaymentsPage.tsx`, `RentMonthPage.tsx` becomes `RentMonthDetails.tsx`) and the month's route.
- **Messages:** the table's name, its columns and the panel's close button, in Finnish, Swedish and English.
- **Personal data:** none new.
- **UI screens and the Design canvas:** *1920 · Vuokranmaksut* (`Levea1920Vuokranmaksut`).
- **User guide:** `vuokranmaksut.mdx` in three languages.
