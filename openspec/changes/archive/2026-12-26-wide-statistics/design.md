## Context

#323 makes the app use the space of a computer's screen, with 1920 px as the reference width; the boards on the design canvas (*Leveä näyttö 1920 px (#323)*) were agreed on 2026-12-26. This change is the first of its five views, the statistics (board `Levea1920Tilasto`).

Now the statistics page is `<Page width="page">`, one 720 px column at every width from 600 px, beside the side navigation from 900 px (`layout` spec). Its parts are cards in a `Stack`, in the order of "The statistics page". The three charts are SVGs with a fixed `viewBox` (`CHART` in `EuroAxis.tsx`, 360 × 200; `RentChargesChart` 360 × 180) drawn at `width: 100%`, so a wider box scales the whole drawing, text included. Each chart has a `FiguresTable` behind a button.

Width rules from CLAUDE.md: widths come from `theme.layout`, never literals; what differs by width is CSS (`sx` breakpoints, `display`), never `useMediaQuery`, so the server and the browser render the same page.

## Goals / Non-Goals

**Goals:**
- The statistics in two columns from 1200 px, up to 1600 px wide, as on the board, the phone layout unchanged.
- All the figures readable at once on a computer, in one table.
- Pieces the later #323 views reuse: the `wide` column and charts that keep their text size.
- The side navigation in the bottom bar's order.

**Non-Goals:**
- The other #323 views (income and costs, documents, receipt checking, tenancy) and the flat's page menu: their own changes.
- The board's *Kulut lajeittain* card (the user decided to leave it out) and its row of figure tiles.
- Any change to what is computed: `figures.ts`, `months.ts` and the server stay as they are.

## Decisions

### 1. Two columns from `lg` (1200 px), in a column of up to 1600 px

Below 1200 px nothing changes. From 1200 px the content beside the side navigation is at least 1096 px, enough for two charts of about 520 px each. From `md` (900 px) it would be 796 px, about 370 px a chart, no wider than on a phone, so two columns would gain nothing there.

`layout.column` gets `wide: 1600`, and `Page` gets `width="wide"`: `maxWidth` 720 below `lg` and 1600 from `lg`. The later #323 views use the same width. *Alternative:* a fixed 1600 px column from 600 px. Rejected: one column of charts would be stretched to 1000 px on a tablet.

### 2. A CSS grid, the parts placed by column, the DOM in the phone's order

From `lg` the page body becomes `display: grid` with two equal columns and `grid-auto-flow: row dense`; below `lg` it stays a flex column. Each part sets its `gridColumn`: the choices row, the table, the note and the empty states span both columns, the net result, the rent and charges (two rows tall) and the occupancy-and-costs rates sit in the left or the right one, and the flats left out fall under the rates. The row of the flats left out is the flexible one (`1fr`), so the height the rent and charges need beyond the rates goes there and leaves no gap under the rates. The DOM order doesn't change, so a screen reader still reads the parts in the order of "The statistics page", and the server renders one page for every width. The holder, flat and view choices share one wrapping flex row (`choices`). The two rate cards share one row, as they do now.

*Alternatives:* named `grid-template-areas`, which was the first plan: rejected, because an area without a part (no flat left out, no trend) leaves an empty row and its gap, where column placement with `dense` simply closes up. A second, wide layout of the page shown only from `lg`: rejected, every part twice in the DOM, its ids and test ids too.

### 3. Charts draw at the width of their box

A hook, `useChartWidth(ref, phoneWidth)` (in `features/statistics/`, next to `EuroAxis.tsx`), measures the chart's box with a `ResizeObserver` and returns its width in px. The chart uses that width as its `viewBox` width, so one unit is one CSS pixel and the text keeps its 11 px. Its height grows less than its width: the phone's height up to 1.5 times it (200 → 300). The bars, axis ticks and line points are computed from the width the chart is given. The server and the first browser render use the phone's width (360), as now, so nothing differs during hydration. Without `ResizeObserver` (jsdom in the component tests) the chart stays at 360.

*Alternatives:* a `max-width` on the charts (wastes the space this change is for); two SVGs per chart shown by width (duplicate accessible names); `useMediaQuery` (forbidden: the server would render another page).

**Trade-off:** before JavaScript runs, a wide chart shows scaled up for a moment and is then redrawn at its width. The page is behind sign-in and loads quickly, so this is accepted. The `CHART` constants become the phone's sizes.

### 4. One table from a pure function

`allFigures(figures, mode)` (`features/statistics/all-figures.ts`) returns the columns (each bar's heading, oldest first, then the total) and the rows (each income category with an amount, the income, each cost category with an amount, the costs, the net result), each cell in cents. It reads only `Figures` (`bars`, `amounts` and the totals), so it adds no calculation, and the rows of a column add up because they are the same numbers the charts show. A unit test checks the rows and the sums.

`AllFiguresTable.tsx` renders it as a `<table>` with a caption and `th scope`, the month headings as `11/2026`, inside a box with `overflow-x: auto`, `display: { xs: 'none', lg: 'block' }`. `FiguresTable` gets `hideFrom="lg"` for the net result and the income and costs, with `display: { lg: 'none' }` around its button and table. `display: none` also hides each from screen readers, so no width has both.

### 5. The side navigation's order

`SideNav.tsx` lists Flats, Statistics, Taxes, Account. `SideNav.test.tsx` checks the order.

## Risks / Trade-offs

- [A chart's height and bars move once the width is measured] → the first render keeps the phone's proportions, so the jump is in size only. The scenario "Chart text at the phone's size" guards the result.
- [12 month columns plus the total don't fit at 1200 px] → the table scrolls inside its own box. Its first column (the row names) stays sticky, so a scrolled table still says what each row is.
- [The desktop Playwright project runs at 1280 px, just over `lg`] → the 1920 × 1080 and 1024 × 768 scenarios set their own viewport with `test.use`.
- [Guide citations go stale when three requirements change] → the guide pages are updated in the commits that change those requirements, and `pnpm guide:check` runs in each.

## Migration Plan

No data. Deployed as usual; rolling back is redeploying the previous version.

## Open Questions

None. The board's figure tiles and the *Kulut lajeittain* card were left out on purpose and can come later if they're missed.
