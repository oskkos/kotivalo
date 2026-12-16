## Context

`rentAndCharges()` (`features/statistics/trend.ts`) sends the chart's `steps`: the first month and each month in which an amount or its one-off mark differs from the month before. The table shows one row for each step, headed by the step's month. `RentChargesChart.tsx` writes `trend.from`'s year at the left end of the axis and `trend.to`'s at the right end.

`formatMonthRange()` (`lib/format.ts`) already writes a period as the page's other texts do: "Tammikuu 2026", "Lokakuu–joulukuu 2025", "Joulukuu 2025–marraskuu 2026".

## Goals / Non-Goals

**Goals:**
- Every row and every year on the page says which months it covers.
- The same way of writing periods as elsewhere on the page.

**Non-Goals:**
- Changing any figure, or what the server sends.
- A row for every month, or showing changes recorded for the future: the table ends at the current month, as the chart does.
- A time axis with a label for each month.

## Decisions

### 1. Periods from the steps, in a pure function

`trendPeriods(trend)` turns the steps into rows, newest first, each with `from`, `to` and the amounts. `to` is the month before the next step, and undefined for the row that still holds. The server's answer stays as it is, because the steps have everything needed.

Two rules for one-off months (*poikkeava kuukausi*):
- **A row of its own for each.** Two one-off months in a row with the same amount are one step in the chart. The mark is in the singular, so a joint row would read wrong.
- **Never open-ended.** A one-off amount of the current month doesn't go on, so its row is the month alone, not "Joulukuusta 2026 alkaen".

### 2. Month names, not numbers

The rows use `formatMonthRange()`, and the open one a new message, *{month}sta {year} alkaen* / *Från {month} {year}* / *From {month} {year}*. The Swedish month is in lower case inside the sentence.

*Alternative:* "10/2025–12/2025", "1/2026", "2/2026–". It is narrower on a phone, but the page writes its other periods with names, a screen reader reads "10/2025" poorly, and within one year the names need the year only once. The price is that a long period wraps onto two or three lines at 390 px, as "Marraskuu 2026" already does in the other tables.

The column is *Aika* / *Tid* / *Period*, because a row can cover years. The words go through the `translate` skill like the rest.

### 3. The time axis

A pure function `timeAxis(from, to)` gives the labels with their months, and the chart places them:
- each January in the range: a short tick on the zero line's axis and the year under it
- the first and the last month, as *M/YYYY*, at the ends of the axis

The years win: a month's label is left out when it would touch a year's or the other end's. The widths are estimated from the number of characters at the chart's fixed font size, since the drawing is server-rendered and can't measure text. When the first month is a January, its label is the year alone. A range inside one year has only the month labels; one month has one label.

Ten years are ten labels of four digits in 282 units, which fits with about 28 units for each. The plot's right margin is 22 units, so that a year that starts in the last month of ten years has its name at its January too, without moving it over the year before.

*Alternative:* only moving the last year's label to its January. The first label would then still say "2025" for a line that starts in October.

Numbers are right here, unlike in the table: the space is small, and the chart's accessible name has the same period in words.

### 4. The yearly charts

- The accessible name's `{period}` is from the first bar's `from` to the last bar's `to` in both charts. In the monthly view this is the period of the sum, as now.
- The partial years' captions (*2026: Vain tammikuu–marraskuu 2026*) become a small shared component, used under both charts. Its first word after *Vain* is now in upper case in Finnish and Swedish ("Vain Tammikuu–…"); the component writes it in lower case.

## Risks / Trade-offs

- **A table cell that wraps at 390 px** → looked at in the three languages in the browser; the table already scrolls sideways in its own region if it must.
- **Estimated label widths** → the estimate is on the wide side, so a month label is left out rather than drawn over a year. Looked at for a range of a few months, 15 months and ten years.
- **The guide's citations:** three requirements change, so the guide's page is updated in the same change.
