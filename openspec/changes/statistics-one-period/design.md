## Context

`statisticsFigures(flats, view, today)` (`src/features/statistics/figures.ts`) is a pure function that both the server rendering and the browser run, so changing the view needs no request. It returns the bars, a `period` and everything summed over that period: the net result, the amounts by category, the occupancy rate and the costs' share. It also returns the comparison with the period before.

- In the monthly view, `period` is the 12 latest full months, or fewer from the start of the statistics.
- In the yearly view, `period` is the latest bar, that is the latest year that has a full month, and the comparison is with the same months a year earlier.

`StatisticsPage.tsx` names `figures.period` in the net result card and in the income and costs card. The rate cards name no period.

## Goals / Non-Goals

**Goals:**
- One period per view, named once under the view choice, which every figure on the page below it follows.
- The yearly view covers the whole span its bars show.

**Non-Goals:**
- No new views or periods to choose (a custom range, a single year): the yearly view's bars and their tables already give each year's figures.
- The rent and charges over time ("The rent and charges of a flat over time") keeps its own periods. It is a history of amounts, not a sum, and it stays below the rates as now.
- No change to what counts in a month ("The net result of a month").

## Decisions

### The yearly view's period is the bars' span

`period = { from: bars[0].from, to: last }`, where `bars[0].from` is the start of the statistics and `last` is the last full month. The sum, the amounts, the days and the income are already summed over `period`, so the rates and the categories follow with no change of their own.

Alternative: keep the latest year and only name it on every card. That would stop the confusion, but it is not what the user expects of *Vuosittain*, and the monthly view already covers the latest 12 months.

### No comparison in the yearly view

The whole span starts where the statistics start, so there is never an earlier period of the same length. In the yearly view `comparison` is `{ kind: 'none' }`, a new member of `Comparison`, and the page shows neither a difference nor the note that the comparison shows once there is data. The note is for a gap that data will fill, and this one never fills.

Alternative: compare the latest year with the same months of the year before, as now. That would leave one figure on a different period from all the others, which is the confusion this change removes.

### The period's format

The period is written by `formatMonthRange` (`src/lib/format.ts`), as the charts' accessible names and the tables already write a range: *Joulukuu 2025–marraskuu 2026*, *Maaliskuu–marraskuu 2026* within one year, and *Marraskuu 2026* for one month; Swedish *December 2025–november 2026*, English *December 2025–November 2026*. One format for a range on the whole page, and no new helper. The user chose the short form within one year in review.

### The cards stop naming the period

The net result and the income and costs cards drop their period line. The comparison still names the months it compares with (*verrattuna edelliseen jaksoon (…)*), and the charts' accessible names still name their months ("The figures of a chart as a table"). The line under the view choice is plain text tied to the choice (`aria-describedby` on the choice's group), so a screen reader hears it with the view.

## Risks / Trade-offs

- [A long span makes the yearly sum large and the rates a lifetime average] → That is what the user asked for. Each year's own figures stay in the bars and their tables.
- [A user used to the yearly comparison loses it] → The monthly view keeps its comparison of 12 months, and the yearly bars show each year next to the others.
- [The guide's screenshots and text describe the latest year] → The guide group updates `tilasto.mdx` in all three languages, and CI captures the screenshots again.

## Migration Plan

Code only, with no data change. The release goes out with the normal deploy, and rolling back the deploy restores the old view.

## Open Questions

None.
