## Context

The year summary already turns a flat's year into items: `collect()` in `src/features/year-summary/summary.ts` goes through the year's rent payments, entries, deposit returns, charge months and usage charge months once and returns each as an `Item` with its form 7H row (or `null` when it is counted in no row), the holder's share, its date and its `source` (`payment`, `entry`, `month`, `deposit_damage`). `flatItems()` exposes the items and the `outside` items (capitalised financing charges, improvements to the acquisition cost, remainders); `flatYear()` sums them into the rows, caps deposit damage at the annual repairs, and gives the checks. The form 7H page's breakdown (`breakdown.ts`) already lists these items per part with links.

With the holder `{ kind: 'whole' }` every item's share is 10000 on a day any owner had a share, so the items are the whole flat's own amounts. `loadFlatYear()` in `year-summary.server.ts` loads one flat's inputs (`loadInputs()`: ownership, `loadPropertyData()`, the year's entries and deposit returns) after the access check `userFlats()`.

The charges page and the usage charges by month page show the same months, and since #291 mark vacant months with `vacantMonth()` (`src/features/tenancies/vacancy.ts`) and `VacantMark`.

## Goals / Non-Goals

**Goals:**

- One page that lists a flat's income and costs month by month, whose year totals are always the whole flat's form 7H rows.
- No second set of rules: the rows come from the year summary's items.
- Every row opens where it is recorded or set.

**Non-Goals:**

- No share view: the amounts are the whole flat's. The year summary has each owner's share.
- No filters, search or export. Added later if the lists get long.
- No editing on the page.
- No change to what the year summary counts.
- A former owner's own period on this page. They keep the year summary.

## Decisions

### The rows are the year summary's whole-flat items

`year-summary.server.ts` exports `loadWholeFlatYear(deps, propertyId, year?)`: the access check of the flat pages (the flats with access, archived included, not the formerly owned ones), `loadInputs()` for the one flat, and for the holder `whole` the result of `flatItems()` and `flatYear()` (rows, outside, checks), the input's entries and its tenancy dates, with the years offered (`summaryYears(ownership, whole, today)`) and the chosen year (the current year by default, clamped to the years). It adds no query to the form 7H page, which keeps `loadFlatYear()`.

*Alternative:* reading the payments, entries and periods again in a ledger repository and summing them in the ledger. Rejected: it would copy the treatment, one-off month, per-occupant, cash basis and deposit damage rules, and the two pages could drift apart.

### A pure module groups the items

`src/features/ledger/ledger.ts`, `ledgerOfYear({ items, outside, entries, tenancies, year, today })`, returns:

- `months`: newest first, the current year's up to the current month, each month that has rows. A month's rows are the items and the outside items whose date (a payment's `paidOn`, an entry's date, a month item's first day, a return's date) is in it, payments and entries by date first, then deposit damage, then the month's charges and usage charges in the order `collect()` adds them. Each row carries `counted: boolean`, `kind` (`income` for row 2.1, `cost` otherwise), `computed: boolean` (`source.kind === 'month'`) and a `mark` for why it is not counted (`capitalised`, `improvement_tenths`, `acquisition_cost`). A month's income, costs and net are the sums of its counted rows. `vacant` is `vacantMonth(tenancies, month)`.
- `tenths`: the year's improvement tenths (`part === 'improvement_tenths'`), with their entry and which tenth, listed under the year.
- the year's improvement entries: `collect()` puts no improvement in the items at its full amount (a ten-year one is only its tenths; one to the acquisition cost is an `outside` item in the year paid), so the ledger takes the year's improvement entries from the input's entries (`deductionOf(entry) === 'ten_year'`) and lists each in its month at its full amount, not counted, marked `improvement_tenths`. One to the acquisition cost is listed from its `outside` item, marked `acquisition_cost`. A remainder (`improvement_remainder`, tenths left when every owner's share ends) is listed under the year as not counted.

The year's income, costs and net come from `flatYear()`'s rows, not from adding up the months, so they are the form 7H page's by construction: income is row 2.1, costs rows 2.2–2.5, net their difference. The capitalised sum is `outside.capitalised`, damage over the annual repairs `outside.depositDamage`. The treatment-not-set months come from the `treatment_not_set` check.

The months' sums add up to the year's, except for the damage over the annual repairs (named under the year) and rounding: an improvement's tenth is rounded per line on the page but per part in the row, so the tenths' lines can differ from the row's part by a cent per improvement. With the whole flat at 10000 basis points no other item is rounded.

### An improvement is listed twice, on purpose

The entry is a payment in its month, so the month lists it at its full amount; but only a tenth of it is deducted in each of ten years, so the month doesn't count it, and the year lists the tenth that counts. Earlier years' improvements show only their tenth. An improvement added to the acquisition cost is listed in its month and counted nowhere, as on the form 7H page.

### What a row opens

| Source | Opens |
|---|---|
| payment | `/properties/$propertyId/rent/$tenancyId/$month` (the month it pays) |
| entry, improvement, tenth | `/properties/$propertyId/transactions/$transactionId` |
| month item, maintenance or financing charge | `/properties/$propertyId/charges?year=<year>` |
| month item, usage charge | `/properties/$propertyId/usage-charges/months?year=<year>` |
| deposit damage | `/properties/$propertyId/tenancy/$tenancyId/deposit` |

A month item is a charge or a usage charge by its `part` (`maintenance_charge`, `financing_charge` or a usage charge kind).

### The page

`LedgerPage.tsx` follows *Vastikkeet kuukausittain*: the header with back, the year choice (`YearChoice`), a card with the year's income, costs and net result and, when present, the capitalised financing charges, the year's tenths and the damage not counted, then the months as a list. Each month is a heading row with its name, `VacantMark` when vacant, and its net; its rows below, each a link with the name, the detail (the tenant and the month paid, the category and note, *Poikkeava kuukausi* and note), *Laskettu* on computed rows, the mark of a row not counted, and the amount (a cost with a minus sign only when negative: costs are shown as costs, not as negative numbers, and damage kept as `−150,00 €`). The month's income, costs and net close the month. A footnote says what *Laskettu* means. The route is `src/routes/_authed/properties/$propertyId/ledger.tsx` with `validateSearch` for `year`, loading `getLedger`.

Names come from the existing labels: the category labels of entries, `kindLabel` and `chargeLabel` for charges, `chargeName` for usage charges. The term bank's `netResult` is *nettotulos*; *Tulot* and *Kulut* as in the statistics' *Tulot ja kulut*.

### The link on the flat details page

A link row *Tulot ja kulut* at the bottom of the latest entries section, built like *Käyttömaksut kuukausittain* in the usage charges card, with no amount, so the details page reads nothing more.

### Access

`getLedger` is a GET server function calling `loadWholeFlatYear` with the signed-in user's deps (the year summary's `YearSummaryDeps`). Not found for a flat without access, a former owner's included. Owners and members see the same page; nothing is Plus.

## Risks / Trade-offs

- [The months don't add up to the year when damage exceeds the annual repairs] → The year names the damage not counted, as the form 7H page does, so the difference is explained on the page.
- [A cent of rounding in the tenths] → Only with improvements; the year's costs stay the row's figure. Accepted rather than rounding the lines to fit.
- [CPU on a flat with many years] → One flat, one year: the same work as its form 7H page, which already runs per request.
- [An improvement shown twice could read as double-counted] → The month's row is marked as not counted and the year's line names its tenth (*1/10*).
- [The page shows months before the user's own share for a co-owner who joined later] → The amounts are the whole flat's, as on the charges pages, which members and co-owners already see.

## Migration Plan

No tables or migrations. The new page adds one read on its own route. Rolling back means deploying the previous version.

## Open Questions

None.
