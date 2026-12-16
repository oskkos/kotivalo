## 1. The rent and charges table by period

- [x] 1.1 `trendPeriods(trend)` in `features/statistics/`: the rows newest first with `from`, `to` (undefined for the one that still holds) and the amounts; each one-off month a row of its own and never open-ended (design 1)
- [x] 1.2 Vitest: "The current month is one-off in the table", "Two one-off months with the same amount", "A vacancy in the table", a single period that still holds, and the rows of "The rent and charges as a table" and "A one-off month in the table"
- [x] 1.3 `StatisticsPage.tsx`: the period as the row's heading with `formatMonthRange()` and the open-ended message, the column *Aika*, the hidden caption by period (design 2); messages in three languages with the `translate` skill and its review
- [x] 1.4 Component tests in Finnish, Swedish and English for the open-ended row; Playwright: "The rent and charges as a table" and "A one-off month in the table" updated to the periods
- [ ] 1.5 Look at the table at 390 px in all three languages, with a period across two years

## 2. The time axis

- [x] 2.1 `timeAxis(from, to)`: the years at their Januaries, the first and the last month, and which month labels are left out (design 3); Vitest for the three time axis scenarios, a range that starts in December, one that ends in January, and one month
- [x] 2.2 `RentChargesChart.tsx` draws the labels and the ticks in place of the two years; component test that a year's label is at its January
- [ ] 2.3 Look at the chart at 390 px and 1280 px in both schemes with a few months, 15 months and ten years

## 3. The yearly charts

- [x] 3.1 The accessible names of both bar charts from the first bar's first month to the last bar's last month (design 4); the whole name asserted in the component tests in both views ("The name of a yearly chart")
- [x] 3.2 The partial years' captions as a shared component under both charts, the month in lower case in Finnish and Swedish; component test "A partial year by category"
- [x] 3.3 Playwright in `e2e/statistics.spec.ts`: the yearly view still passes, with the partial year under both charts; "The statistics page passes axe" still passes within its time limit
- [x] 3.4 `docs/agents/current-state.md`

## 4. The user guide

- [x] 4.1 With the `generate-user-guides` skill, `tilasto` in fi, sv and en: the table's periods, the partial years under both charts, and the hashes of the three changed requirements
- [x] 4.2 `pnpm guide:check` passes, and the page is captured with a fresh `GUIDE_DEMO_TAG` and looked at in all three languages

## 5. The full run and the archive

- [ ] 5.1 `pnpm check:traceability` and the full `pnpm test` pass locally; CI is green on the last push
- [ ] 5.2 The `pr-review` skill, and its findings handled
- [ ] 5.3 `openspec archive clarify-statistics-periods` as the PR's last commit
