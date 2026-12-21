## 1. The yearly view's period and figures

- [x] 1.1 `src/features/statistics/figures.ts`: in the yearly view `period` is `{ from: bars[0].from, to: last }`, so the sum, the amounts by category and both rates are of the whole span; `Comparison` gets `{ kind: 'none' }`, which the yearly view returns; the monthly view unchanged
- [x] 1.2 `figures.test.ts`: update "January opens on the previous year" (the sum from `2025-06` to `2026-12`); add "The sum of the years" (`1638000` cents over 26 months), "No comparison in the yearly view" (replacing "The current year against the same months"), the yearly occupancy of "A vacancy between two tenancies" (96 %, 759 of 789 days) and the categories' sums of the years (the improvement's 300000 cents)
- [x] 1.3 `StatisticsPage.tsx`: show nothing for a comparison of kind `none` (no difference, no note), so the page keeps working before group 2
- [x] 1.4 `pnpm check:changed`, commit `feat(statistics): cover every year shown in the yearly view`

## 2. The period under the view choice

- [x] 2.1 `StatisticsPage.tsx`: the period line under `ViewChoice` from `figures.period`, written with `formatMonthRange` (`rangeLabel`), tied to the choice with `aria-describedby`; drop the period lines of the net result card and the income and costs card (the comparison and the charts' accessible names keep theirs); messages in fi, sv and en only if the line needs a label
- [x] 2.2 `StatisticsPage.test.tsx`: "The period under the view choice", "A period within one year", "A period of one month"; the rate and category tests read the same period
- [x] 2.3 `e2e/statistics.spec.ts`: the period line in both views ("The statistics page"), and update "The years" and "The categories of the years" (the improvement counted in the yearly sums); run `pnpm test:e2e e2e/statistics.spec.ts`
- [x] 2.4 Update `docs/agents/current-state.md` (statistics: the yearly view's period, no yearly comparison, the period line)
- [x] 2.5 `pnpm check:changed`, commit `feat(statistics): name the period once under the view choice`

## 3. The user guide

- [ ] 3.1 Update `docs/guide/src/content/docs/tilasto.mdx` and its `sv/` and `en/` pages with the `generate-user-guides` skill: one period for both views, the yearly view over every year, no yearly comparison; refresh the requirement hashes (`pnpm guide:hash statistics`); adjust `docs/guide/capture/tilasto.capture.ts` only if a shot needs the period line, and capture it locally only then
- [ ] 3.2 `pnpm guide:check`, commit `docs(guide): one period on the statistics page`

## 4. Review and archive

- [ ] 4.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 4.2 Run the `pr-review` skill and fix its findings
- [ ] 4.3 `openspec archive statistics-one-period`, commit `docs(openspec): archive statistics-one-period`
