## 1. The months by category

- [x] 1.1 Before any code, ask the user for the CPU time of `/statistics` in production (Cloudflare dashboard, Workers, `kotivalo`). If it is already near 10 ms, stop and agree on the window first (design, Risks)
- [x] 1.2 `features/statistics/breakdown.ts`: the eight categories in order with their side, and the category of each entry category (design 1); Vitest that every entry category has one
- [x] 1.3 `months.ts`: `amounts` by category in place of `income` and `costs`, rounded once each, and the charges from `amountInMonth()` (design 2, 3); `figures.ts` sums the totals and carries the amounts in the bars and the period
- [x] 1.4 Vitest: every scenario of "The net result of a month" with "The categories add up to the costs" and "One-off amounts in the net result"; of "Income and costs by category": "Financing charges together", "Other income and other costs", "A one-off charge by category"; the earlier tests pass with no other changed figures
- [x] 1.5 `months.cpu.test.ts` run before and after on the same machine, both times written in the file; no slower than before

## 2. One-off months in the rent and charges

- [x] 2.1 `trend.ts`: the rent through `tenancyMonth()` with the tenancy's one-off rents, the charges through `amountInMonth()`, the one-off marks in the steps, the usual amount of the current month, and the change from the usual amounts (design 4); `statistics.server.ts` passes the one-off months
- [x] 2.2 Vitest: "A one-off rent in the line", "A one-off charge in the line", "A one-off month doesn't change the comparison", a one-off rent in a tenancy's first month, two one-off months in a row; replace the test that expects one-off months to be left out
- [x] 2.3 A Workers test that a one-off rent and a one-off charge reach the page's data
- [x] 2.4 `StatisticsPage.tsx`: the usual amount under a one-off current amount and the mark in the table, with messages in three languages (the `translate` skill; the term *poikkeava kuukausi* is in the bank); component tests
- [x] 2.5 Playwright: "This month is a one-off month", "A one-off month in the table"

## 3. The income and costs chart

- [ ] 3.1 The palette role `chart` in both schemes (design 5) in `tokens.ts`, `theme.ts` and `roles.ts`, and every category in `theme.test.ts` ("The charts' colours in both schemes"); run the `dataviz` skill's palette check on the final values
- [ ] 3.2 `IncomeCostsChart.tsx` with its legend (design 5); component tests: the stacking order, a missing category, a month without income, one month and twelve
- [ ] 3.3 The card *Tulot ja kulut* with its table (design 6), and the view choice on its own row above the net result (design 7), with messages in three languages (the `translate` skill and its review); the introduction's text names the new chart
- [ ] 3.4 Playwright in `e2e/statistics.spec.ts`: "The page of a flat with recorded months", "Nothing recorded yet", "A month by category", "A category without amounts is left out", "The categories of the years", "The categories of one flat", "The income and costs as a table"; helpers in `e2e/support/statistics.ts`
- [ ] 3.5 "The statistics page passes axe" with three tables, within its time limit, and "The statistics page in a laptop window" still passes
- [ ] 3.6 Look at the chart at 390 px and 1280 px in both schemes, with twelve months and with several years: thin segments, labels, a big improvement
- [ ] 3.7 `docs/agents/current-state.md` and the Statistics row in `CONCEPT.md`

## 4. The user guide

- [ ] 4.1 With the `generate-user-guides` skill, `tilasto` in fi, sv and en: the income and costs by category, the view choice, one-off months in the rent and charges (with the app's word *poikkeava kuukausi* in place of *kertaluonteinen kuukausi*), the third table, and a screenshot of the new chart in the capture script
- [ ] 4.2 `pnpm guide:check` passes, and the page is captured with a fresh `GUIDE_DEMO_TAG` and looked at in all three languages

## 5. The full run and the archive

- [ ] 5.1 `pnpm check:traceability` and the full `pnpm test` pass locally; CI is green on the last push
- [ ] 5.2 The `pr-review` skill, and its findings handled
- [ ] 5.3 `openspec archive add-statistics-breakdown` as the PR's last commit, with the statistics spec's purpose naming the income and costs by category
