## Context

The year summary already turns payments, entries, charge periods, usage charges and deposit returns into dated amounts at a person's share (`collect()` in `features/year-summary/summary.ts`), one year at a time, on the cash basis and by form 7H row. The statistics need the same sources over up to ten years, by month, with other rules: the rent's own month, improvements and financing charges in full, a start per flat.

`loadPropertyData()` reads every year's tenancies, payments, charges and usage charges of a list of flats with a fixed number of queries. Only the entries and deposit returns are read by year in the summary. `planRepository(db).standing(userId)` gives the ids of the user's covered flats. Whose figures to show is decided by `holderOf()` inside `year-summary.server.ts`, and chosen with `HolderChoice.tsx`.

The app has no charts and no chart library. The Workers Free plan allows 10 ms of CPU a request and 3 MB for the Worker (budget 1500 KiB, `scripts/ci/worker-size.ts`). The year summary's calculation takes about 3 ms for ten flats and one year in Node.

## Goals / Non-Goals

**Goals:**
- One set of monthly figures per flat, from which every number, bar and table row is summed, so they always agree.
- The same share rules as the year summary, from the same functions.
- Changing the view or the flat without a request.
- The calculation within the CPU limit for ten flats and ten years, measured before any UI is built on it.

**Non-Goals:**
- Changing the year summary's figures or `collect()`.
- Storing or caching computed figures.
- A general chart component for other pages.
- Yield on the purchase price, loans (#35), a forecast (#142), automatic insight texts, exporting the statistics.

## Decisions

### 1. A calculation of its own, not ten year summaries

`features/statistics/months.ts` has a pure `flatStatistics(input, holder, today)`. It goes through the payments, entries and deposit returns once, adding each to its month, and then once through the months from the start for charges, usage charges and days. It reuses `shareOn` and `holderShare` (`year-summary/shares.ts`), `amountInMonth` (`recurring-amounts/periods.ts`), `usageChargesOfMonth` and `CATEGORIES`.

```ts
interface FlatStatistics {
  start: Month | null      // null: nothing recorded at the holder's share
  months: {                // from start to the last full month, no gaps
    income: number         // cents at the holder's share, rounded once
    costs: number
    days: number           // counted for occupancy
    occupied: number
  }[]
}
```

*Alternative:* running `flatItems()` for each year and regrouping. It drops financing charges without a treatment, puts improvements in tenths, counts rent by payment date and, at an estimated 15 ms for five years, breaks the CPU limit.

### 2. A payment's month is the rent's, its share the payment date's

Which share applies is taken from the year summary unchanged, so each payment is worth the same on both pages and only its place in time differs. Using the share on the rent month's first day instead would drop the first rent of a flat bought in the middle of a month.

### 3. The start of a flat's statistics

The exploration agreed on the first recorded payment or entry. Improvements are left out of that rule: the ten-year deduction (#120) makes people record improvements up to nine years back, and one such record would bring back exactly the false losses the rule is for. An improvement after the start counts as agreed.

The start depends on the holder, as items on days without a share don't count for them.

### 4. One pass, measured early

`months.cpu.test.ts` follows `summary.cpu.test.ts`: ten flats, ten years of payments, entries and charges, the fastest of ten runs under 10 ms. It lands in the same commit as the calculation. The aim is under 5 ms, because reading the rows and serialising the answer use the same budget. If it isn't met, the order is: look up periods with a moving index instead of `find()`, then shorten the window from ten years to five (a spec change to agree on).

Only Node is measured; the production CPU time of `/statistics` is checked in Cloudflare after the deploy.

### 5. The server sends the months, the browser sums them

`loadStatistics(deps, person)` returns, per flat with figures, its id, address, `FlatStatistics` and rent and charge steps, plus the holder, the people with their counts, and the flats left out with a reason. For ten flats and ten years that is 1,200 small month records. `figures.ts` (pure) builds the view from it: the period, the bars, the sum, the comparison and the rates for the chosen flats and view. SSR and the browser run the same function.

The route's `loaderDeps` has only `person`. A change of `flat` or `view` stays on the same match, and `shouldReload: ({ cause }) => cause !== 'stay'` keeps it from refetching, while coming back from a new entry does. An e2e test counts the requests. Changing `person` has its own `loaderDeps`, so it always loads.

*Alternative:* sending amounts and computing shares in the browser. It moves CPU off the Worker but sends payments and everyone's shares for a page that shows sums.

### 6. Covered flats are chosen before anything is read

The server takes the user's active and archived flats and the standing's `covered` ids, and reads the data of only the covered ones. Uncovered flats are returned as an address and a reason. Former flats (`listFormerlyOwnedForUser`) are never asked for: nobody's Plus features reach a person without access.

### 7. Reads

- `transactions.forStatistics(ids, from)`: id, flat, category, amount, date and improvement deduction of all entries from a date, without receipts and notes, in chunks (`inChunks`).
- `depositReturns.forProperties(ids)`, `ownership.rowsFor(ids)`, `ownership.namesFor(ids)` and `loadPropertyData()` as they are.

The number of queries doesn't grow with flats or years. The page only reads, so it logs nothing.

### 8. Sharing the person selector

`holderOf()` and `holderView()` move from `year-summary.server.ts` to `year-summary/holder.ts` as pure functions that take the user's id. `HolderChoice` already takes plain props; their types come from `HolderView` instead of `YearSummaryView`. Its texts are the year summary's and fit as they are (*Kenen luvut*, *Oma osuutesi*, *Koko asunnot (100 %)*).

### 9. Charts as plain SVG

`NetResultChart.tsx` (bars) and `RentChargesChart.tsx` (stepped lines) draw into a `viewBox` with positions from a pure `scale.ts`: round euro ticks, always including zero. Both render on the server, need no measurement of the window, and add no dependency.

- Colours are palette roles used through `style`, as in `PlusMark.tsx`. The chosen pairs go into `theme.test.ts` at 3:1.
- A negative bar is below the zero line as well as in another colour. The two lines differ in dash and have their names beside them.
- The `<svg>` has `role="img"` and a name from messages. The exact figures are in the table, opened by a button with `aria-expanded`. There are no hover tooltips: the page is for phones first, and twelve bars at 390 px are narrower than a 44 px touch target.

*Alternatives:* Recharts or MUI X Charts. Both are large for two small charts, MUI X Charts measures the container in the browser, and either would need its own accessibility work.

### 10. Rent and charges steps

`trend.ts` (pure) gives, for each month of the window, the rent of the tenancy running in it (the latest started, its periods through `valueInMonth`, or the start day's period in its first month) and the sum of the maintenance and financing charge periods. One-off months are left out, because the trend is about the usual level. The server returns only the months where either changes, which are also the table's rows.

### 11. Navigation

Bottom bar: Flats, Statistics, New entry, Taxes, Account (CONCEPT.md §3, and the canvas). Side navigation: Statistics between Taxes and Account, as the navigation spec already decided. Five columns at 390 px leave about 68 px each, enough for the longest label (*Statistics*) at 12 px; the e2e test checks that no label wraps or is cut.

Both items are added in their own commit after the page works.

### 12. Words

New terms in the term bank, with the `translate` skill: *tilasto*, *nettotulos*, *käyttöaste*. The sketch says *Nettotuotto*, which in Finnish is also used for a yield in percent; the page shows euros, so *Nettotulos*. The flat details page's *Vuokratulot kulujen jälkeen* stays the tax-side figure, so the two aren't mixed up.

## Risks / Trade-offs

- **Rent that was received but not recorded looks like a loss** from the start month onwards. → The flats list and the Taxes page already show unpaid months; the statistics' note says that the figures come from what has been recorded. A warning on the page itself can come later if users stumble on it.
- **A year's income differs from the Taxes page.** → Intended and said on the page. Within a year the difference is the rent paid in another year than its own.
- **The comparison is missing for a long time** for new users and after buying a flat: it needs up to 24 months. → The page says why, choosing one flat narrows it, and the rent and charges chart shows a trend from the first day.
- **A big renovation dwarfs the other bars.** → Agreed: the money left in that month. The table has the exact figures.
- **CPU over the limit in production** although the test passes in Node. → The measure after the deploy (decision 4), and the fallback of a shorter window.
- **The trend rests on one interview.** → Both trends that the data gives without loans are in; what comes next is decided after real use.

## Migration Plan

No schema change. The page goes live with the deploy; a rollback removes it and loses nothing.

## Open Questions

None that block the implementation.
