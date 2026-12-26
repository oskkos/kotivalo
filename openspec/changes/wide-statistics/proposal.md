## Why

On a computer the statistics page is a 720 px column in a 1920 px window: the charts are small, the figures sit behind buttons, and most of the screen is empty cream (issue #323, the first of its views). The wide boards drawn for #323 on the design canvas were agreed on 2026-12-26; this change builds the first of them, the statistics, and the shared pieces the later views reuse.

## What Changes

- From 1200 px, the statistics page uses a column of up to 1600 px and shows its parts in two columns: the selectors and the view choice in one row at the top, the net result and the income and costs by category side by side, the figures in one table under them, and the rent and charges beside the two rates and the flats left out. Below 1200 px the page stays as it is now (one column, at most 720 px), and the phone layout doesn't change.
- New on wide screens: one table, *Luvut taulukkona*, always shown under the charts: the months (or years) of the view as columns with a total, and the income categories, the income, the cost categories, the costs and the net result as rows. On wide screens it replaces the "show the figures as a table" buttons of the net result and the income and costs; the rent and charges keep their button. Phones keep the buttons and get no new table.
- The charts draw at the width of their box, so a wide chart keeps the phone's text size instead of scaling its text up with it.
- The side navigation lists its sections in the bottom bar's order: Flats, Statistics, Taxes, Account (now Flats, Taxes, Statistics, Account).
- Shared for the later #323 views: a page column width `wide` (720 px below 1200 px, 1600 px from 1200 px) in the theme and in `Page`, and the charts' width measurement.
- Left out of the board on purpose: the *Kulut lajeittain* card (the user's decision: the legend under the chart already gives those sums), and the row of figure tiles at the top (the net result's sum and comparison stay in its card, as on a phone; the two rates sit beside the rent and charges). Selectors stay in the content, not in the title row.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layout`: the statistics page's column is 1600 px from 1200 px; a new requirement places its parts in two columns there and keeps chart text at phone size.
- `statistics`: a new requirement for the figures in one table on wide screens; "The figures of a chart as a table" drops the buttons of the net result and the income and costs on wide screens.
- `navigation`: the side navigation's order follows the bottom bar.

## Impact

- **Tables:** none. No schema change or migration.
- **Theme and shared components:** `layout.column.wide` (1600) in `src/theme/theme.ts`; `Page` accepts `width="wide"`; a chart width hook used by the three statistics charts (`NetResultChart`, `IncomeCostsChart`, `RentChargesChart`, with `EuroAxis`).
- **Statistics:** `StatisticsPage.tsx` (the grid from `lg`), `FiguresTable.tsx` (hidden from `lg` where the one table replaces it), a pure function for the one table's rows and columns, and its component.
- **Navigation:** `components/SideNav.tsx` (order).
- **Messages:** the one table's heading and its total column, in Finnish, Swedish and English.
- **Tests:** Playwright in `e2e/wide-screen.spec.ts` (the `desktop` project at 1280 × 800, with 1920 × 1080 and 1024 × 768 set per test) and one mobile test in `e2e/statistics.spec.ts`; Vitest for the table function, the component and the side navigation.
- **UI screens and the Design canvas:** the statistics page, board *1920 · Tilasto* (`Levea1920Tilasto`) on the row *Leveä näyttö 1920 px (#323)*; the side navigation as drawn on every board of that row.
- **User guide and screenshots:** `tilasto.mdx` and `index.mdx` in three languages (the changed requirements, the side navigation's order), and the install dialog's desktop screenshot redrawn with `pnpm screenshots:generate` (the side navigation's order shows in it).
