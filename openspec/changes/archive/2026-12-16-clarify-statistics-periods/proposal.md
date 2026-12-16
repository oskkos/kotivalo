## Why

The statistics page is hard to read in four places, found by using it with real data after `add-statistics-breakdown`:

- The table of the rent and charges lists only the months in which something changed. With rows for February, January and October it looks as if months were missing, and only a screen reader hears the caption that explains it.
- The same chart's time axis has the first year at its left end and the last year at its right end. With October 2025 to December 2026, January 2026 looks like a part of 2025.
- In the yearly view, the accessible names of the bar charts give the latest year's months, though the bars cover every year.
- In the yearly view, only the net result says that a year has just some of its months. Under *Tulot ja kulut* the same year looks like a full, poor one.

## What Changes

- **The rent and charges table shows periods.** Each row says when its amounts held: *Lokakuu–joulukuu 2025*, *Tammikuu 2026*, *Helmikuusta 2026 alkaen*. The column is *Aika* instead of *Kuukausi*. A one-off month always has a row of its own.
- **The chart's time axis marks each year where it starts,** at its January, and names the first and the last month (*10/2025*, *12/2026*) where there is room.
- **The yearly charts' accessible names** cover the months of all the bars, from the first to the last.
- **The income and costs chart marks partial years** as the net result chart does.

The figures themselves don't change. No tables are added or altered, and no new personal data is processed.

Screen touched: the statistics page (*Tilasto* on the Design canvas). The changes are in text, labels and one table, so the canvas is not redrawn.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `statistics`: the time axis of the rent and charges, the rows of their table, the charts' accessible names, and the mark of a partial year in the income and costs.

## Impact

- `src/features/statistics/`: `trend.ts` or a small module beside it (the table's periods), `RentChargesChart.tsx` (the axis), `StatisticsPage.tsx`, and their tests.
- `messages/*.json`: the column heading, the open-ended period, the table's caption.
- The user guide's page `tilasto` in three languages, `docs/agents/current-state.md`.
- The server and the data it sends stay as they are, so the CPU time of `/statistics` changes only by the rendering of a few labels.
- No new dependency, migration, binding or secret.
