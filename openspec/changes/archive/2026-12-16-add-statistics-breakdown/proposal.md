## Why

The statistics page (#37) shows only the total of the costs, so a landlord sees that a month was expensive but not why. Its rent and charges chart also leaves out one-off months (*poikkeava kuukausi*) without saying so: a month with a reduced rent or an extra charge looks like any other, and *Vuokra nyt* can show another amount than the tenant owes this month.

## What Changes

- **One-off months in the rent and charges chart.** The lines, the table and the current amounts use the one-off rent and the one-off charges of their months. The table marks them, and the current amount says what it usually is. The change from a year earlier compares the usual amounts, so one exceptional month doesn't look like a rent increase. The net result already counts one-off months: a one-off charge as such, a one-off rent through the payments recorded for it.
- **A new chart, *Tulot ja kulut*,** under the net result: for each month or year, two stacked bars side by side, the income and the costs by category.
  - Income: rent payments, other income.
  - Costs: maintenance charge, financing charges, usage charges, annual repairs, improvements, other costs.
  - Each category shown is named under the chart with its sum for the period, and the chart has a table like the others.
- **The *Kuukausittain* / *Vuosittain* choice moves** from the net result's card to above it, because it now governs two charts as well as the rates.
- **Rounding by category.** A month's amounts at a person's share are rounded once for each category instead of once for the income and once for the costs, so the categories add up to the totals everywhere on the page. A total can change by a few cents for shares that don't divide evenly.

No tables are added or altered, and no new personal data is processed: the figures come from data the page already reads. The terms and the privacy notice stay as they are.

Screen touched: the statistics page (*Tilasto* on the Design canvas). The canvas has no chart by category, so its look follows the page's existing charts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `statistics`: a new requirement for the income and costs by category; one-off months in the rent and charges over time; rounding by category; the order of the page; the tables and the colours of the charts.
- `accessibility`: the statistics page's axe scan opens all three tables.

## Impact

- `src/features/statistics/`: `months.ts` (amounts by category), `figures.ts`, `trend.ts`, `statistics.server.ts`, `StatisticsPage.tsx`, `RentChargesChart.tsx`, a new chart component and their tests.
- `src/theme/`: colours for the cost and income categories in both schemes.
- `messages/*.json`, the user guide's page `tilasto` in three languages with its capture script, `docs/agents/current-state.md`, `CONCEPT.md`.
- CPU time of `/statistics`: more sums per month on the Workers Free plan's 10 ms. The calculation already takes about 5 ms in Node for ten flats and ten years, and its production time hasn't been measured yet.
- No new dependency, migration, binding or secret.
