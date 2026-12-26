## 1. The wide column and charts at their own width

- [x] 1.1 `src/theme/theme.ts`: `layout.column.wide` (1600) with its doc comment in `LayoutSizes`; `src/components/Page.tsx`: `width="wide"`, `maxWidth` `layout.column.page` below `lg` and `layout.column.wide` from `lg`. Verify: `theme.test.ts` checks the width, `Page.test.tsx` the two `maxWidth`s
- [x] 1.2 `features/statistics/chart-width.ts`: `useChartWidth(ref, phoneWidth)` over `ResizeObserver` (the phone's width on the server, on first render and without `ResizeObserver`), and the height rule (the phone's height, growing with the width up to 1.5 times it). Use it in `NetResultChart`, `IncomeCostsChart` and `RentChargesChart` (`EuroAxis` takes the width and height), so the `viewBox` is the box's px. Verify: `charts.test.tsx` still passes and checks a chart drawn at a given width (a stubbed `ResizeObserver`), with its text at the same font size
- [x] 1.3 CLAUDE.md, "UI and theme": `wide: 1600` in `theme.layout`'s widths and `<Page width="wide">`; `docs/agents/current-state.md`: charts drawn at their width

## 2. The figures in one table

- [x] 2.1 `features/statistics/all-figures.ts`: `allFigures(figures, mode)`, the columns (oldest first, then the total) and the rows (income categories with amounts, income, cost categories with amounts, costs, net result) in cents. Verify: `all-figures.test.ts` covers "The figures in one table" (one month) and "The years in one table" (partial years' headings), and that each column's rows add up to its income, costs and net result
- [x] 2.2 Messages in fi, sv and en: the table's heading (*Luvut taulukkona*) and the total column (*Yhteensä*), with the `translate` skill (no new term expected). Verify: `pnpm test src/messages.test.ts scripts/terms`
- [x] 2.3 `AllFiguresTable.tsx`: a captioned `<table>` with `th scope`, month headings as `11/2026`, the row names' column sticky, amounts with `formatMoney`, inside an `overflow-x: auto` box shown only from `lg`; in `StatisticsPage.tsx` under the income and costs. `FiguresTable` gets `hideFrom="lg"`, used for the net result and the income and costs. Verify: `AllFiguresTable.test.tsx` renders the rows and headings; `StatisticsPage.test.tsx` still passes
- [x] 2.4 Playwright: "The figures in one table" and "The years in one table" in `e2e/wide-screen.spec.ts` (`desktop`), "No table buttons beside the one table" there too, and "A phone has no table of all the figures" in `e2e/statistics.spec.ts` (`mobile`), with helpers in `e2e/support/statistics.ts` (listed in its README). Verify: `pnpm test:e2e e2e/wide-screen.spec.ts e2e/statistics.spec.ts`
- [x] 2.5 `docs/agents/current-state.md`, statistics: the one table on wide screens

## 3. The statistics in two columns

- [ ] 3.1 `StatisticsPage.tsx`: `<Page width="wide">`; from `lg` the body as a grid of two equal columns with the areas `choices`, `net`, `breakdown`, `table`, `trend`, `rates`, `leftout`, `note` (design, decision 2), the choices in a wrapping row; the introduction, the offer to add a flat and the empty text across both columns; below `lg` unchanged. Verify: `StatisticsPage.test.tsx` still passes; the DOM order unchanged
- [ ] 3.2 Playwright in `e2e/wide-screen.spec.ts`: "The statistics side by side on a laptop" (boxes' `x` and `y`, no sideways scroll, `checkAccessibility`), "The statistics column on a large screen" (`test.use` 1920 × 1080), "Chart text at the phone's size" (an axis label's height at 1920 and at 390), and "The statistics page in a small laptop window" (1024 × 768) in place of "The statistics page in a laptop window". Verify: `pnpm test:e2e e2e/wide-screen.spec.ts`
- [ ] 3.3 User guide, `tilasto.mdx` in fi, sv and en with the `generate-user-guides` skill: the stale citations of "The figures of a chart as a table" and the new requirements cited or listed in `not-in-guide.json`, and a sentence on the one table on a computer. Verify: `pnpm guide:check`
- [ ] 3.4 `docs/agents/current-state.md`, statistics: the wide layout

## 4. The side navigation in the bottom bar's order

- [ ] 4.1 `components/SideNav.tsx`: Flats, Statistics, Taxes, Account. Verify: `SideNav.test.tsx` checks the order
- [ ] 4.2 Playwright: "The side navigation in the bottom bar's order" in `e2e/wide-screen.spec.ts`. Verify: `pnpm test:e2e e2e/wide-screen.spec.ts -g "bottom bar's order"`
- [ ] 4.3 User guide, `index.mdx` in fi, sv and en: the side navigation's order and the refreshed citation. Verify: `pnpm guide:check`
- [ ] 4.4 The install dialog's desktop screenshot redrawn with `pnpm screenshots:generate` (a fresh `GUIDE_DEMO_TAG`), committed

## 5. Archive

- [ ] 5.1 CI green on the last push (`gh pr checks`); the `pr-review` skill run and its findings handled
- [ ] 5.2 `openspec archive wide-statistics` as the PR's last commit (`docs(openspec): archive wide-statistics`), after `pnpm check:traceability`
