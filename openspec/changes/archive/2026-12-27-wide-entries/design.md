## Context

#323 makes the app use a computer's screen; the statistics (`wide-statistics`) came first and left `<Page width="wide">` (720 px below 1200 px, 1600 px from it). This change is the second view, a flat's income and costs and its entries, and adds the flat's page menu that all the later views sit beside.

Each of a flat's pages renders its own `<Page width="page">` with its own header (back arrow, title, address). There is no layout route for a flat. The user agreed on 2026-12-26 to the menu on the flat's list and details pages (not its forms), to one column per charge, to a table that scrolls in its own box, and to an entry's details beside the list at their own address.

## Goals / Non-Goals

**Goals:**
- The boards *Tulot ja kulut* and *Kirjaukset* from 1200 px, the phone and tablet layouts unchanged.
- The flat's page menu, reused by the documents and tenancy views.

**Non-Goals:**
- Wide layouts for the flat's other pages: they get the menu and keep their 720 px column.
- A new calculation: the table shows the ledger's own rows and sums.

## Decisions

### 1. The menu comes from a layout route and needs no data

`routes/_authed/properties/$propertyId/route.tsx` renders `FlatFrame` around its `Outlet`. The frame looks up the current route's id in a list of the flat's pages (`flat-pages.ts`), which gives the menu item to mark; for a route that isn't listed (the forms) it renders the page alone. The menu's links need only the flat's id from the address, so the layout has no loader and adds no request. When the page says the flat was not found, the frame leaves the menu out (a match with the status `notFound`).

*Alternative:* each page renders the menu itself. Rejected: fifteen pages would repeat it, and it would remount on every move. *Alternative:* a loader for the address shown above the menu on the board. Rejected: one more request a page for text that is already under each title.

### 2. A page beside the menu starts at the menu

`Page` centres its column with `margin: auto`. Inside the frame a 720 px page would float in the middle of 1300 px, and its title would jump when moving to a 1600 px page. The frame therefore sets a CSS variable that `Page` uses for its left margin, `0` from 1200 px, so every page of a flat starts at the same place.

### 3. One header for the pages with the menu

The header grid (arrow, centred title, address) is copied in each page. `FlatPageHeader` takes its place in the pages this change touches and in the other pages that show the menu and use the same grid. From 1200 px the arrow is hidden (the menu does its work) and the title is on the left and larger.

### 4. The months as a table, from a pure function

`monthTable(ledger)` (`features/ledger/month-table.ts`) turns the ledger's months into columns and rows of cents. Columns, in order: the rent payments, other recorded income (only when there is some), each charge and usage charge by its own id (two charges with one name stay apart), the recorded costs (entries and damage kept), the costs, the net result, and what is not counted (only when there is some). Each cell is the sum of the month's own `LedgerRow`s, and the costs, the net result and the income are the month's own sums, so the table can't disagree with the phone's cards. The year's costs are the form 7H rows and include the tenths of improvements, which belong to no month; the table's last row therefore sums the months and is named *Kuukaudet yhteensä*, and the year's own totals stay in the row of figures above.

### 5. The chosen month is the phone's own card

On a phone the months are a list of cards. From 1200 px CSS hides every card but the chosen month's and places it beside the table. Nothing is rendered twice, and the card's links work as they do now. The chosen month is `?month=YYYY-MM`; without it, or for a month with no rows, the newest month is chosen. The months in the table are links to it.

*Alternative:* a panel of its own with a close button, as on the board. Rejected: closing it only leaves an empty space, and the card would be in the page twice.

### 6. An entry's route renders the list with the entry beside it

The details route loads the entry and then the list of its year, and renders `TransactionsPage` with the entry's details as a part of it. Below 1200 px CSS hides the list, so the page looks as it does now. The rows in the table are links to the entry with the current `?category=`, and don't scroll the page to the top. A close button in the details goes back to the list.

*Alternative:* the chosen entry as a search parameter of the list. Rejected: a phone needs the entry's own page anyway, and one entry would have two addresses.

**Trade-off:** a phone downloads the year's list with the entry (a few kB, two queries). Accepted: the server can't know the width, and `useMediaQuery` is not used.

### 7. The category choice

Buttons as on the documents page: *Kaikki* and each category of the year's entries with its count, shown when there is more than one. The choice only filters what the wide table shows, in the browser; the total row follows it and the year's income and expenses above don't. It is in the address so that it stays when an entry opens. A category with no entries in the year counts as *Kaikki*.

### 8. Who logged an entry

`forPropertyYear` joins `user` and returns `createdBy` as `get` does; the view marks the reader's own as `loggedByYou`. A flat with several people is where the column helps, so it is always shown, but gives way first: with the details open it is hidden below 1536 px.

## Risks / Trade-offs

- [At 1280 px the month table has about 560 px beside the chosen month] → it scrolls in its own box with the month names fixed, and the chosen month's card has its sums in full.
- [The list and the table are both in the page's HTML] → `display: none` hides each from screen readers, so no width has both.
- [The two extra queries on an entry's page] → they run in parallel with nothing else and read one year of one flat.

## Migration Plan

No data. Rolling back is redeploying the previous version.

## Open Questions

None left. Decided without asking, for the user to check: the newest month is chosen first, the panel for the month has no close button, the last row's name *Kuukaudet yhteensä*.
