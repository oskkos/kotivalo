## Why

A landlord thinks of a flat as one account: what came in and what went out. Kotivalo spreads that over five places: rent payments on the Tenancy page and the month's payments page, entries on the Entries page, *Vastikkeet kuukausittain*, *Käyttömaksut kuukausittain*, and the totals in the year summary and the statistics. Nothing lists them side by side, so the owner pieces the picture together by hand (#292).

## What Changes

- A new read-only page per flat, *Tulot ja kulut*, opened from the flat details page. It shows one year at a time, the current year first: the year's income, costs and net result, and the months newest first, each with its rows and its own income, costs and net.
- The rows are what the year summary counts for the whole flat: rent payments by the day paid, income and expense entries, the maintenance charge, financing charges and usage charges of each month, and damage kept from a deposit. The amounts are the whole flat's, never a share, so the year's totals are the same as the whole flat's form 7H page (rows 2.1 and 2.2–2.5).
- Recorded rows (payments, entries, deposit returns) are told apart from computed ones (charges and usage charges from their periods), and the page says what the difference means.
- Each row opens where it is recorded or set: a payment the month's payments page, an entry its details, a charge the charges page, a usage charge the usage charges by month page, deposit damage the deposit return. The page itself changes nothing.
- Amounts that are not costs are listed but left out of the costs and the net, each marked: a capitalised financing charge, an improvement entry (its tenths are listed under the year and counted), an improvement added to the acquisition cost, and damage kept beyond the year's annual repairs. A financing charge without a treatment is not listed; the page says the treatment is missing, as the year summary does.
- Vacant months are marked *Tyhjillään* by the rule of #291 (`vacantMonth()`).
- No filters in this version.
- The flat details page gets a link *Tulot ja kulut* below the latest entries.
- Free for everyone with access to the flat, owners and members alike. A former owner without access to the flat doesn't see it.

## Capabilities

### New Capabilities

- `ledger`: the income and costs page of a flat: its rows, totals, marks and links, and what it leaves out of the costs.

### Modified Capabilities

- `properties`: "The flat details page" (the link to the income and costs page).

## Impact

- New feature folder `src/features/ledger/`: a pure module that groups the year summary's items into months and the year (`ledger.ts`), the read and its server function (`ledger.server.ts`, `functions.ts`), the page (`LedgerPage.tsx`) and the route `src/routes/_authed/properties/$propertyId/ledger.tsx`.
- `src/features/year-summary/year-summary.server.ts`: one exported read of a flat's whole year (the inputs it already loads for the form 7H page), so the list and the year summary are computed from the same items. No change to the year summary's figures.
- `src/features/properties/FlatDetailsPage.tsx`: the link.
- Messages in Finnish, Swedish and English: the page's title, totals, marks, footnote and empty state.
- User guide: a new page `tulot-ja-kulut-kuukausittain.mdx` with its `sv/` and `en/` pages and capture script; `asunnot.mdx` (the flat details page) if it lists the details page's links.
- No tables, migrations or new dependencies.
- UI: a new screen, *Tulot ja kulut*, and the flat details page. The Design canvas has no screen for it; the page follows *Vastikkeet kuukausittain* (year choice, a total card, a list of months).
