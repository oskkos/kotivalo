## Context

`flatStatistics()` (`features/statistics/months.ts`) sums each full month of a flat into `income` and `costs` at the holder's share, rounds each once and sends the months to the browser, where `statisticsFigures()` adds up the bars, the period and the rates. `rentAndCharges()` (`trend.ts`) draws the recorded periods through `valueInMonth`, which ignores one-off months on purpose (add-statistics, design 10). The user wants them in every chart and table.

The one-off months are already read: `own.amounts.exceptions` by charge and `rentExceptions` on each tenancy from `loadPropertyData()`. No new query is needed.

The charts are plain SVG at 360 units wide, with no hover tooltips, and their figures in a table. The month calculation takes about 5 ms in Node for ten flats and ten years (`months.cpu.test.ts`), against the Free plan's 10 ms for the whole request.

## Goals / Non-Goals

**Goals:**
- The costs and the income of a month or a year by category, adding up to the totals the page already shows.
- One-off months visible wherever the rent or the charges are.
- No more CPU time in `flatStatistics()` than now.

**Non-Goals:**
- Splitting a rent payment into the rent and the tenant fees: a payment is recorded as one sum.
- Each financing charge or usage charge as a category of its own, or choosing the categories shown.
- Breaking the costs down by flat, or the rent and charges chart for several flats.
- Marking one-off months in the net result or the new chart: there a one-off amount is simply the month's amount, and several flats are summed.

## Decisions

### 1. The categories

| Bar    | Category (fi)        | From                                                                          |
| ------ | -------------------- | ----------------------------------------------------------------------------- |
| Income | *Vuokranmaksut*      | rent payments, rent kept from a deposit included                              |
| Income | *Muut tulot*         | entries `tenant_water_charge` and `other_income`, damage kept from a deposit  |
| Costs  | *Hoitovastike*       | the maintenance charge                                                        |
| Costs  | *Rahoitusvastikkeet* | all financing charges, whatever their treatment                               |
| Costs  | *Käyttömaksut*       | all usage charges                                                             |
| Costs  | *Vuosikorjaukset*    | entries `annual_repair`                                                       |
| Costs  | *Perusparannukset*   | entries `improvement`                                                         |
| Costs  | *Muut menot*         | entries `water_charge`, `insurance`, `other_expense`                          |

Repairs and improvements are apart because they are what usually makes a month stand out. Six cost categories is also the most for which the colours could be kept apart (decision 5).

*Alternatives:* one category for all expense entries: simpler, but a 3 000 € renovation and an insurance bill look the same. One for each entry category: eight cost segments in a bar about 9 px wide, most of them empty or a sliver.

### 2. Amounts by category from the server, totals from them

`MonthFigures` gets `amounts`, the cents of the eight categories in a fixed order (`BREAKDOWN` in a new `breakdown.ts`, with each category's side), in place of `income` and `costs`. `figures.ts` sums the totals from it, so a total can't disagree with its parts. `Bar` and `Figures` carry the amounts too: the legend shows the period's, the table each bar's.

Rounding moves from the side to the category. It is the only place where the figures change: by at most a cent or two a month, and only at shares that don't divide evenly.

*Alternative:* round the side as now and give the leftover cents to the largest category. The totals stay as they are, but a category's amount then depends on the others, which is harder to explain and to test, for a difference nobody will see.

### 3. Charges without the charge page's marks

The loop calls `chargeMonth()`, which also works out the marks of the charges page (changed, started, ended) and looks up the treatments. It is replaced with `amountInMonth()` for the maintenance charge and for each financing charge, which gives the same amounts, one-off months included, with less work. That should pay for the added sums; `months.cpu.test.ts` shows whether it does, and is run before and after in the same commit.

### 4. One-off months in the trend

A month's rent comes from `tenancyMonth()` (`features/tenancies/month.ts`), which already has the rule for a tenancy's first month and its one-off rent, in place of the copy of that rule in `trend.ts`. Charges come from `amountInMonth()`.

- `TrendPoint` gets, for the rent and the charges, whether the month is one-off. A step starts where an amount or that mark changes, so a one-off month is a row of the table and the month after it another.
- The line is drawn as it is now: a one-off month is a step up or down one month wide. Over ten years that is about 2.5 units, a narrow spike, still visible; the table has the amount.
- The current amount is the month's own. When it is one-off, `month_exception_detail` (*Poikkeava kuukausi, tavallisesti …*) is under it, as on the charges page.
- The change from a year earlier compares the usual amounts of both months. *Alternative:* compare the amounts as they are. A rent-free month a year ago would then show a raise of a whole month's rent.

### 5. The chart

`IncomeCostsChart.tsx`, plain SVG like the others: `euroScale()` over the totals of both sides, from zero up. Each month or year has a slot with the income bar on the left and the costs bar on the right, 2 units apart. At twelve months a slot is about 24 units, so a bar is about 9. Segments are stacked from the zero line in the order of the table above, with a 1–2 unit gap of the card's colour between them; a segment too low for the gap is drawn without it.

Colours, as a new palette role `chart` with a value in both schemes:

| Category           | Light            | Dark             |
| ------------------ | ---------------- | ---------------- |
| Rent payments      | `primary.main`   | `primary.main`   |
| Other income       | `#008a17`        | `#0aac23`        |
| Maintenance charge | `#257de0`        | `#338ced`        |
| Financing charges  | `#d4580f`        | `#e76624`        |
| Usage charges      | `#008f75`        | `#00a888`        |
| Annual repairs     | `#6a4ce2`        | `#9887ef`        |
| Improvements       | `#a87400`        | `#d28e05`        |
| Other costs        | `#d6457f`        | `#e24d8b`        |

The six cost colours pass the `dataviz` skill's palette check on the card of each scheme (3:1 against it, neighbours apart also with a colour vision deficiency), and so does every pair with one category missing between them. With two or more missing, some pairs get close for a colour-blind reader (for example usage charges next to other costs). So colour is never the only cue: the order of the segments is fixed, the legend is in the same order, and the table has the amounts. A colour belongs to its category, also when others are missing.

The rent has the same colour as the net result's bars and the rent line. The check's lightness and chroma rules don't accept the brand's plum as a chart colour; its contrast and its distance from the green beside it pass, and those are what matters here.

The legend lists the categories with an amount in the bars shown, under *Tulot* and *Kulut* with each side's total, and beside each its sum for the period. It is a list, not part of the SVG. In the yearly view the bars cover all years and the sums the latest one, as with the net result, so the period is named above them; a category only earlier years have shows `0,00 €`.

No tooltips, for the reasons of add-statistics, design 9.

### 6. The table

A row for each month or year, newest first, with a column for each category in the legend. The totals are in the net result's table. Up to nine columns don't fit a phone; `FiguresTable`'s container already scrolls sideways and can be reached by keyboard.

### 7. The view choice above the cards

*Kuukausittain* / *Vuosittain* goes to a row of its own after the selectors, shown when there are figures. In the net result's card it would change another card too. The URL and the behaviour stay.

## Risks / Trade-offs

- **CPU over the limit in production.** The page went live on 2026-12-16 and its CPU time hasn't been checked. → Check it in Cloudflare before the first group; decision 3 takes work away; the fallback is still a shorter window, which is the user's decision.
- **A big improvement flattens the other bars.** → As in the net result chart: the money left in that month. The legend and the table have the amounts.
- **Thin segments can't be read from the chart.** → The legend's sums and the table.
- **A longer page on the phone.** → The new card comes after the net result, and the tables stay closed.
- **The figures change by cents for some co-owners.** → Accepted (decision 2).

## Migration Plan

No schema change. The server and the page change together; a page open during the deploy keeps its data until it is reloaded, as `/statistics` isn't refetched on a stay. A rollback restores the earlier page.

## Open Questions

None that block the implementation.
