## Why

On the statistics page the view choice *Kuukausittain* / *Vuosittain* looks as if it changes nothing below the charts. The yearly view's bars cover every year, but its sum, its income and costs by category, the occupancy rate and the costs' share are those of the latest year only. In December the latest year (January–November) is almost the same as the 12 latest months (December–November), so the rates stay the same when the view changes, and the rate cards don't say which months they count. The user expected the yearly view to be the whole multi-year period.

## What Changes

- Under the view choice, the page names the one period that every figure below it covers, as *<month> <year>–<month> <year>* (*Joulukuu 2025–marraskuu 2026*), the year once when both months are in the same year (*Maaliskuu–marraskuu 2026*), as the charts' names already write a range.
- The monthly view stays as it is: the 12 latest full months.
- **BREAKING (behaviour):** the yearly view covers every year shown, from the start of the statistics to the last full month. The net result's sum, the sums by category, the occupancy rate and the costs' share are those of the whole span, not of the latest year.
- **BREAKING (behaviour):** the yearly view has no comparison with the period before, because there is no earlier period of the same length: the statistics start where the span starts. The monthly view keeps its comparison with the 12 months before.
- The net result and the income and costs cards no longer name the period each; the line under the view choice names it once. The charts' accessible names and the comparison keep naming their months.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `statistics`: "The statistics page" (the period under the view choice), "The net result chart" (the yearly view's sum is the whole span, the period named once), "The comparison with the period before" (monthly view only), "Occupancy rate and costs as a share of income" and "Income and costs by category" (the period shown under the view choice).

## Impact

- `src/features/statistics/figures.ts` (`statisticsFigures`: the yearly view's period and comparison), `StatisticsPage.tsx` (the period line, the cards without their own period), their Vitest tests, `e2e/statistics.spec.ts`.
- Messages in Finnish, Swedish and English only if the line needs one (an accessible label); the format itself comes from `src/lib/format.ts`.
- The user guide page `docs/guide/src/content/docs/tilasto.mdx` (and `sv/`, `en/`) cites the changed requirements.
- No tables, migrations, server functions or new dependencies. The figures are still computed in the browser and on the server from the same months, so changing the view needs no request.
- UI: the statistics page (`/statistics`) only. I haven't checked the Design canvas for this change. The period line is new, and the canvas is not updated.
