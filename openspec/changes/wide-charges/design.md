## Context

The two pages of a pair are computed from the same data: `getChargesByMonth()` returns the charge amounts view and the tenancies' dates, and `getUsageCharges()` serves both usage charge pages. The server doesn't know the window's width, so what differs by width is CSS.

## Goals / Non-Goals

**Goals:** one page per pair from 1200 px, with two pages below it as now.

**Non-Goals:** removing an address; editing a month from the table; a change to the calculations.

## Decisions

### 1. Both routes render both columns, and CSS hides one below 1200 px

Each route renders its own column always and the other one from 1200 px (`AmountsAndMonths`). *Alternative:* redirect one address to the other on a wide window. Rejected: the width is known only in the browser, and a redirect after rendering flickers.

### 2. The year is in the months page's address

Choosing a year on the charge amounts page goes to `/charges?year=…`, which looks the same on a wide window. So the year survives a reload, and the amounts page keeps one address.

### 3. The title

From 1200 px the title is the pair's common name, *Vastikkeet* or *Käyttömaksut*, at both addresses, and the months have a heading of their own. Below 1200 px each page keeps its title. The two titles are two `h1` elements of which CSS shows one.

### 4. The table

A column for each charge that had an amount, a one-off month or its end in the year, and the month's total. A month's marks (a changed amount, a started or ended charge, a one-off month and its note) are on a row of their own under the month, across the columns, so they don't widen the first column. The last row sums the columns. The list of a narrow window isn't shown beside it. The usage charges have a column for the occupants when a charge is per occupant.

### 5. A flat without charges

The months' column is left out from 1200 px, because the other column says that nothing is set and has the buttons. Below 1200 px the months page says it as now.

## Risks / Trade-offs

- [Both columns are in the page on a phone, one hidden] → a few kB; hidden content is left out of the accessibility tree.
- [Many financing charges don't fit the table] → it scrolls sideways in its own box, with the months in view.

## Migration Plan

No data. Rolling back is redeploying the previous version.

## Open Questions

None left. Decided without asking, for the user to check: the year's total card stays (proposal), and decision 2.
