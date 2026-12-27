## Context

The entries page (`wide-entries`) already shows a list as a table from 1200 px and an item's details beside it at the item's own address, with `DetailsPanel` and `DetailsHeader`. The rent payments have the same shape: a list page and a page for each month of a tenancy.

## Goals / Non-Goals

**Goals:** the board *Vuokranmaksut* from 1200 px, with the phone and tablet layouts unchanged.

**Non-Goals:** a second form for recording a payment; a change to how the statuses or the sums are computed.

## Decisions

### 1. The month's route renders the list with the month beside it

As the entries do: the month's route also loads the flat's rent payments and renders `RentPaymentsPage` with the month's details as a part of it. Below 1200 px CSS hides the list. The list shows the month's own year. *Alternative:* choose the newest month on the list page itself. Rejected: it needs the month's data without its address, and the phone would download it for nothing. So no month is open until one is chosen.

### 2. The year's figures are beside the table, chosen month or not

The received rent, the warning and the button to mark the year as paid are first on a phone. From 1200 px the same elements are the second column. A chosen month's details come above them (on the board below), so that recording a payment needs no scrolling on a laptop. Nothing is rendered twice but the list itself, which is a table or a list by CSS.

### 3. What the columns say

The status is the list's own `StatusChip`. *Viimeisin maksupäivä* is the date of the month's latest payment, and *Maksettu summa* the sum of its payments. The last row sums the column and is named as in the income and costs table, *Kuukaudet yhteensä*, because the rent received in the year is counted by payment date.

### 4. Back and close

The back button of a narrow window works as now: to the flat, or to the list when the month was opened from it. The panel's close button always returns to the list of the month's year and keeps the scroll position.

## Risks / Trade-offs

- [A phone downloads the flat's rent payments with a month] → one flat's payments, a few kB; the server can't know the width.
- [The table is narrow at 1280 px] → it scrolls in its own box if it must.

## Migration Plan

No data. Rolling back is redeploying the previous version.

## Open Questions

None left. Decided without asking, for the user to check: no month is open first, and the last row's meaning (decision 3).
