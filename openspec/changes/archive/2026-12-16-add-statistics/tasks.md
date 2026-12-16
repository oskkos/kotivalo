## 1. The monthly figures of a flat

- [x] 1.1 `features/statistics/months.ts`: the pure `flatStatistics(input, holder, today)` (design 1–3): the start, and each full month's income, costs, days counted and days occupied, at most from January nine years back
- [x] 1.2 Vitest for every scenario of "The start of a flat's statistics" and "The net result of a month", and the days behind "Occupancy rate and costs as a share of income" (the vacancy, days before the first tenancy, two tenancies on one day, days without a share)
- [x] 1.3 `months.cpu.test.ts`: ten flats and ten years under 10 ms in the fastest of ten runs, aiming under 5 ms (design 4); write the measured time in the file. If it is over, stop and tell the user before shortening the window

## 2. Periods, comparison, rates and the trend

- [x] 2.1 `features/statistics/figures.ts`: from the flats' months, the chosen flats and the view: the period, the bars with a partial year's months, the sum, the comparison or why there is none, the two rates (design 5)
- [x] 2.2 `features/statistics/trend.ts`: the rent and charge steps, the current amounts and their change from a year earlier (design 10)
- [x] 2.3 Vitest: "The latest 12 months", "January opens on the previous year", every scenario of "The comparison with the period before", "A vacancy between two tenancies", "Two flats by days", "Days before the first tenancy don't count", "Costs as a share of income", "Costs over the income", "The rent and charges now and a year ago", "A vacancy is a gap"

## 3. The server function

- [x] 3.1 `transactionRepository.forStatistics(ids, from)` (design 7) with Workers tests
- [x] 3.2 Move `holderOf()` and `holderView()` to `features/year-summary/holder.ts` as pure functions; the year summary's tests pass unchanged
- [x] 3.3 `features/statistics/schemas.ts` (`person`, `flat`, `view`, each left out when invalid), `view.ts`, `statistics.server.ts` (`loadStatistics(deps, person)`: covered flats only, the people with counts, the flats left out with reasons, design 5 and 6) and `functions.ts`
- [x] 3.4 Workers tests: "The server leaves out a flat without Plus", "An archived flat is in the statistics", "A former owner's flat is not in the statistics", "The statistics close when Plus ends", "An unknown person in the statistics URL", "A flat the user can't see is not in a co-owner's figures", a user without a session refused, and the same number of queries for one flat and three

## 4. Messages and the charts

- [x] 4.1 Terms *tilasto*, *nettotulos* and *käyttöaste* in `i18n/terms.json` and the page's messages in Finnish, then Swedish and English, with the `translate` skill and the `term-critic` review
- [x] 4.2 `features/statistics/scale.ts`: round euro ticks with zero always among them; Vitest for all positive, all negative, mixed, and all zero
- [x] 4.3 Load the `dataviz` skill, then `NetResultChart.tsx`, `RentChargesChart.tsx` and `FiguresTable.tsx` (design 9): the accessible names, the button and the table; component tests with a month below zero and a gap in the rent
- [x] 4.4 The charts' colour pairs in `theme.test.ts` at 3:1 in both schemes ("The charts' colours in both schemes")

## 5. The page

- [x] 5.1 `HolderChoice` typed by `HolderView`; a flat selector in the same look
- [x] 5.2 `StatisticsPage.tsx` and the route `src/routes/_authed/statistics.tsx` (`<Page width="page">`, `loaderDeps` with `person` only, `shouldReload`): the figures, the note, the flats left out, the empty states and the introduction with `PlusLine`; component tests for the states, "No income in the period" and the dash of a rate
- [x] 5.3 `e2e/support/statistics.ts` (opening the page, a month relative to today, the selectors, the tables) and its line in the support README
- [x] 5.4 `e2e/statistics.spec.ts`, opening the page by its address: "The page of a flat with recorded months", "Nothing recorded yet", "A Plus user without flats", "A co-owner's Plus opens the statistics", "Fewer than 12 months", "A month below zero", "The years", "No income in the period", "The lines without recorded payments", "The whole flat's amounts for a co-owner", "All flats together", every scenario of "Choosing whose statistics" and "Choosing the flat in the statistics" not covered above (with no request on changing the flat or the view), "The net result as a table", "The rent and charges as a table"; and one browser test each for "The comparison with the period before" ("Not enough data to compare") and "Occupancy rate and costs as a share of income"
- [x] 5.5 "The statistics page passes axe" in `e2e/accessibility.spec.ts` as a test of its own (the money pages' test is near its time limit), and "The statistics page in a laptop window" in `e2e/wide-screen.spec.ts`

## 6. The navigation and the Plus card

- [x] 6.1 The Statistics icon and section in `nav-items.tsx`, the fifth item in `BottomNav.tsx` and the item in `SideNav.tsx` (design 11), and the bottom bar on the statistics page; update their component tests and comments
- [x] 6.2 Playwright: "The bottom bar opens the statistics" with no label cut at 390 px in any language, "The side navigation opens the statistics", "A free user sees the introduction", "The statistics introduction is marked"
- [x] 6.3 The Plus card's messages list the statistics in three languages; update "A free user sees the free tier and their use" and "A Plus user sees Plus"
- [x] 6.4 `pnpm screenshots:generate` with a fresh `GUIDE_DEMO_TAG`, as the bottom bar and the desktop layout change look; commit the PNGs
- [x] 6.5 CONCEPT.md: the navigation as built, the Statistics row, and the open question on ownership shares closed; `docs/agents/current-state.md`: the statistics; `openspec/config.yaml` if its summary changes

## 7. The user guide

- [x] 7.1 With the `generate-user-guides` skill, a page `tilasto` in fi, sv and en with the Plus badge: what the figures count, where they start, why a year can differ from the Taxes page, the comparison, the rates, the rent and charges, the selectors; its capture script, and its place in `docs/guide/lib/sidebar.ts` (Asunnot) and the front page's list
- [x] 7.2 Update what the change makes stale: the front page's navigation and the Kotivalo Plus page in three languages
- [x] 7.3 `pnpm guide:check` passes, and the touched pages are captured and looked at in all three languages

## 8. The full run and the archive

- [x] 8.1 `pnpm check:traceability`, `pnpm check:worker-size` after a production build, and the full `pnpm test` pass locally; CI is green on the last push
- [x] 8.2 The `pr-review` skill, and its findings handled
- [x] 8.3 `openspec archive add-statistics` as the PR's last commit, with the purpose of the `statistics` and `navigation` specs written
