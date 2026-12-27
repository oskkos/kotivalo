## Why

On a computer a flat's income and costs and its entries are a 720 px column in a 1920 px window: comparing the months means scrolling through cards, and looking at the entries one after another means going back and forth between the list and each entry (issue #323, its second view). Moving from one of a flat's pages to another always goes through the flat's details. The boards for this view were agreed on 2026-12-26.

## What Changes

- From 1200 px, a flat's pages (its details, lists and details pages, not its forms) have the flat's page menu on their left: Flat details, Tenancy, Rent payments, Entries, Income and costs, Charges, Usage charges, Documents, Ownership and sharing, with the current one marked. On the flat's details page it replaces the group *Asunnon sivut* of the panel on the right; *Toiminnot* stays there.
- From 1200 px, the income and costs page shows the year's totals as a row of figures, the year's months as a table (a row for each month; columns for the rent payments, other income, each charge and usage charge, the recorded costs, the costs, the net result and what is not counted) and the chosen month's rows beside it. The chosen month is in the address, `?month=`; the newest month is chosen first.
- From 1200 px, the entries page shows the year's entries as a table with the date, category, note, who logged it, whether it has a receipt and the amount, with a total, and buttons that show only one category. The choice is in the address, `?category=`.
- From 1200 px, an entry's details open beside that table instead of in its place. The entry keeps its own address, so the browser's back button and links work as before.
- The months named on the time axis of the statistics' rent and charges chart are written in two digits (`03/2026`), as in the table of all the figures.
- Below 1200 px nothing changes but the axis: the phone and tablet layouts stay as they are.
- Left out of the boards on purpose: the flat's address above the menu (each page's title already has it), the *Poikkeava kuukausi* button of the chosen month (its rows already open that form), and the *Poista* button of the entry's details (deleting stays on the edit form).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layout`: the income and costs page and the entries pages use the 1600 px column from 1200 px, a flat's other pages start beside the menu; new requirements for the two pages' wide layouts.
- `navigation`: a new requirement for the flat's page menu.
- `properties`: the panel beside the flat's details leaves the flat's pages to the menu from 1200 px.
- `ledger`: a new requirement for the months as a table.
- `transactions`: a new requirement for the entries as a table with the category choice.
- `statistics`: the time axis names its months in two digits.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** the year's entries also carry who logged them (`forPropertyYear`), and an entry's page also reads the list of its year (two more queries for every reader of an entry's details, also on a phone, because the server doesn't know the window's width).
- **Shared components:** `features/properties/FlatFrame.tsx` (the menu beside a flat's pages), a layout route `routes/_authed/properties/$propertyId/route.tsx`, `components/FlatPageHeader.tsx` (back arrow, title and address; from 1200 px the title on the left and no arrow), `Page` (starts beside the menu inside the frame).
- **Features:** `ledger/` (`month-table.ts`, `MonthTable.tsx`, `LedgerPage.tsx`), `transactions/` (`EntriesTable.tsx`, `TransactionsPage.tsx`, `TransactionDetails.tsx`, their routes), `properties/FlatActionsPanel.tsx`, `statistics/time-axis.ts`.
- **Messages:** the menu's name, the tables' names and new headings, *Kaikki* for the category choice, in Finnish, Swedish and English.
- **Personal data:** none new; the name of who logged an entry is already on its details, for the same readers.
- **UI screens and the Design canvas:** *1920 · Tulot ja kulut* (`Levea1920TulotKulut`), *1920 · Kirjaukset ja kirjauksen tiedot* (`Levea1920Kirjaukset`) and the page menu as drawn on every board of a flat's page, on the row *Leveä näyttö 1920 px (#323)*.
- **User guide:** `tulot-ja-kulut-kuukausittain.mdx`, `tulot-ja-menot.mdx`, `asunnot.mdx` and `index.mdx` in three languages.
