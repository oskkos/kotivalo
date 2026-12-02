## Context

`flatYear()` in `src/features/year-summary/summary.ts` goes through a flat's payments, entries, charge months, usage charge months and deposit returns. It calls `add(row, part, cents, date)` for each one:

- `Weighted` adds up `cents × share` by part.
- Each part is rounded once (half up).
- A row is the sum of its parts.

The single items are lost along the way, so nothing can show them. The form 7H page (`FlatTaxPage.tsx`) renders the parts as one line under each row (`partsText`). Its data comes from `getFlatYear` as `FlatYearView` (`view.ts`). Design decision 5 of the year summary keeps payment rows and tenancies outside the year away from the browser.

The data the breakdown needs is already loaded by `loadInputs()` in `year-summary.server.ts`:

- `transactions.forPropertiesYear` selects the entries' `id` and `note`. `SummaryEntry` drops them today.
- Payments carry `tenancyId`, `month`, `amount` and `paidOn`. Tenant names come with the tenancies.
- Charge months come from `chargeMonth()` (with a financing charge's `name`) and `usageChargesOfMonth()` (with `id` and `description`).

What's missing is whether a payment is rent kept from a deposit (`rent_payments.deposit_return_id`).

## Goals / Non-Goals

**Goals:**
- Show, under each part of an open row, the items the part is counted from. The user can then check the figure against their own records and spot a missing or misplaced entry before filing.
- The breakdown always agrees with the row: the amount it ends with is the part's amount, from the same calculation.
- Reach an item's own page in one tap, where the item can be corrected.

**Non-Goals:**
- Changing any figure or the rounding.
- A breakdown on the year summary's cards, in the PDF or on the Not on form 7H card. Those can follow later, from the same items.
- Editing on the form 7H page.
- Remembering which rows are open across visits.

## Decisions

### 1. The rows are computed from a list of items, and the breakdown groups the same list

`flatYear()` first builds `items: Item[]`. Each item has:

- the `row`, the `part` and the full `cents`
- the date that decides its share (`date`)
- the `share` in basis points on that date
- a `source`, which says what the item is and what the UI needs to show and link it:
  - `{ kind: 'payment', tenancyId, month, tenantName, fromDeposit }`
  - `{ kind: 'entry', id, category, note }`
  - `{ kind: 'month', month, name }` for a charge or usage charge month
  - `{ kind: 'deposit_damage', tenantName }`

The rows are then `Weighted` sums of the items, exactly as now. A new pure function `rowBreakdown(items, rows, outside)` groups the same items into each row's breakdown:

```
row → parts[] → { groups: [{ share, cents, items[] }], amount, cap? }
```

**Why:** one source for both. A breakdown computed separately, for example by re-reading the inputs in the page's server function, could drift from the rows when a rule changes.

**Alternative:** keep the items inside `Part` (`Part.items`). Rejected because it would carry them into the cards, the PDF view and the copy logic, which have no use for them.

### 2. Full amounts, the share and the part's amount, not items at the share

The items are shown in full amounts. Under them come their total, the share and the part's amount. When the share changed in the year, the items are grouped by share (in date order), and each group shows its total and share. The part's amount is shown once under all groups, and it is the part's `Weighted` result.

**Why:** a part is rounded once from the exact sum. Items shown at the share and rounded one by one wouldn't add up to the part, usually by a cent or a few: 12 × 296,64 € ≠ 3 559,64 €. When the user checks the figure, a sum that doesn't match looks like a bug.

**Alternatives:**

- Show the items at the share with a rounding line. This is honest but looks wrong.
- Round each item, which changes every figure, the PDF and the tests.

A group-by-group result is not shown either: two rounded group results could also miss the part by a cent.

### 3. Monthly charges as runs

Maintenance charges, each financing charge and each usage charge are listed as runs of consecutive months with the same monthly amount and the same share. The month range is formatted like `formatMonthRuns`: one month is "Tammikuu 2025", two or more are "Tammi–kesäkuu 2025".

**Why:** twelve identical lines add nothing, and a run shows where the amount changed.

A per-occupant usage charge whose amount changes with the occupants starts a new run. That is correct, because the monthly amount did change.

A run never crosses a share change, because the runs sit inside the share groups.

### 4. Items with a share of 0 are left out

An item whose date (or month's first day) has a share of 0 for the person counts nothing and is not listed.

This also answers what a former owner may see. Their breakdown only holds items from their own ownership period, which they had access to ("Former owners keep read access to their own ownership period"). Another owner's figures and the whole flat are shown only to people with access to the flat, who can see these items on the flat's pages anyway.

### 5. Damage kept from a deposit shows the cap

The damage compensation part of row 2.4 is capped at the annual repairs (`depositDamage()`). Its breakdown lists the returns, the share and the compensation at the share, before the cap, and then the amount counted in the row and, when capped, the amount on the Not on form 7H card; with no annual repairs nothing is counted and only the amount on the card is shown. `rowBreakdown` takes these from the same `damage` result `flatYear()` uses (`applied`, `surplus`).

### 6. Sent to the form 7H page only

- `getFlatYear` adds `breakdown: Record<RowNumber, RowBreakdown>` to the flat in `FlatYearView` when the person had a share.
- `getYearSummary` and `getYearSummaryPdf` don't compute it.
- `flatYear()` keeps its result type, and the items are exposed by a separate exported function used by both (`flatItems()`). The cards and the PDF pay nothing.

The view carries the entries' notes and tenant names only for the items listed (decision 4). That is the one widening of design decision 5: single payment and entry rows now reach the browser for the 7H page, and only for days with a share.

The payments read for the summary (`rentPaymentRepository.forProperties`) also selects `depositReturnId`, for the _Vakuudesta_ label. No new query is needed.

### 7. Links are hrefs on the server's terms

The view says whether items link (`former: false`). The UI then builds:

- for a payment: `/properties/$propertyId/rent/$tenancyId/$month`
- for an entry: `/properties/$propertyId/transactions/$transactionId`

Both pages are open to everyone with access to the flat. A deposit return item gets no link, because the deposit return page is for owners only and a member would reach a dead end.

### 8. The row as a disclosure

Each row keeps its layout: number, name, the parts line and the amount. The number, name and parts line become a `button` with `aria-expanded` and `aria-controls` and a chevron, at least 44 px high. The amount and the copy button stay outside the button, so copying never toggles the row.

The open state is local React state, closed on load. It is not in the URL, because a reload or Back closing the rows is fine.

The breakdown renders under the row, inside the same card, with the part names as small headings. Amounts and their labels use non-breaking spaces (the #109 rule).

## Risks / Trade-offs

- **The refactor of `flatYear()` changes a figure by accident.** → Mitigation: the refactor lands first with no new behaviour, and the existing `summary.test.ts` and `summary.cpu.test.ts` must pass unchanged. The new breakdown test also checks, for every scenario, that each part's breakdown amount equals the row's part.
- **A bigger view for flats with many entries.** At most a few hundred items a year: a few tens of kilobytes. → Accepted, and only the 7H page loads it.
- **CPU time on the Workers free plan (10 ms).** `summary.cpu.test.ts` guards the summary's cost. → Building the items is the same loop as now. The grouping is linear. The CPU test covers `flatItems()` plus `rowBreakdown()`.
- **Entry notes are free text written by any owner.** They are shown to everyone who could read them on the entry's page already. → No new exposure, apart from former owners' own period (decision 4).

## Open Questions

None.
