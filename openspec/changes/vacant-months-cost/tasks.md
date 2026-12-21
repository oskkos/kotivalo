## 1. The vacant months' costs in the year summary's figures

- [x] 1.1 `src/features/tenancies/vacancy.ts`: `vacantMonth(tenancies, month)` over `{ validFrom, validTo }`, true when no tenancy's dates touch the month; `vacancy.test.ts` with a tenancy ending on a month's last day, one ending on its first day, one starting on its last day, an open-ended tenancy and none
- [x] 1.2 `src/features/year-summary/summary.ts`: `collect()` uses `vacantMonth()`; a month is vacant only when its items in rows 2.2–2.5 are above 0 and the holder had a share on its first day; the `vacant` check gets `rows: { row: RowNumber; cents: number }[]`, from the vacant months' `month` items with a row, weighed by part with `weigh()`, rows of 0 left out, in row order
- [x] 1.3 `summary.test.ts` under "Checks in the year summary": "The vacant months' costs by row", "A capitalised financing charge is not in the vacant months' costs", "A share change during the vacant months", "A vacant month with only a capitalised financing charge"; "Vacant months with charges" with the new check shape; "The whole flat's vacant months' costs" where the whole flat's figures are tested
- [x] 1.4 Update the fixtures that build a `vacant` check (`YearSummaryPage.test.tsx`, `pdf-document.test.ts`, `pdf-render.test.ts`) with `rows`
- [x] 1.5 `pnpm check:changed`, commit `feat(year-summary): count the vacant months' costs by row`

## 2. The vacant months' costs on the form 7H page and in the PDF

- [x] 2.1 Messages in fi, sv and en (the `translate` skill): `flat_tax_check_vacant_text` with `{ rows }`, a row piece `flat_tax_check_vacant_row` (`rivillä {row} {amount}`, the amount kept with its label with a non-breaking space) and the total `flat_tax_check_vacant_total`; the word for vacant as in `tenancy_card_vacant`
- [x] 2.2 `check-text.ts`: the vacant check's explanation with the rows joined with `formatList`, the total only with more than one row; the chip unchanged
- [x] 2.3 `FlatTaxPage.test.tsx`: the check's explanation with the rows and the total, and with one row and no total; `pdf-document.test.ts`: "The vacant months' costs in the PDF"
- [x] 2.4 `e2e/year-summary.spec.ts` under "Checks in the year summary": "The vacant months' costs by row" on the form 7H page (a flat whose tenancy ended, with a maintenance charge, an income-recognised financing charge and two usage charges); run `pnpm test:e2e e2e/year-summary.spec.ts`
- [x] 2.5 Update `docs/agents/current-state.md` (year summary: the vacant months check's amounts and the rule)
- [x] 2.6 `pnpm check:changed`, commit `feat(year-summary): show the vacant months' costs in the check`

## 3. The tenancy dates for the charges page

- [ ] 3.1 `src/features/recurring-amounts/recurring-amounts.server.ts`: `getChargesByMonth(deps, propertyId)`, what `getRecurringAmounts` returns and the flat's tenancy dates `{ validFrom, validTo }[]`, after the same access check; the tenancy repository in its deps; the server function in `functions.ts`
- [ ] 3.2 Workers test: an owner and a member get the dates of every tenancy of the flat, ended ones too; a user without access gets not found
- [ ] 3.3 `charges.tsx` loads with `getChargesByMonth`; the other routes keep `getRecurringAmounts`
- [ ] 3.4 `pnpm check:changed`, commit `feat(recurring-amounts): read the tenancy dates for the charges page`

## 4. Vacant months marked on the month pages

- [ ] 4.1 Messages in fi, sv and en: the *Vapaa* mark (reuse `tenancy_card_vacant` if the wording fits a month row) and the footnote sentence of each page
- [ ] 4.2 `ChargesPage.tsx` and `UsageChargesByMonthPage.tsx`: the mark beside each vacant month's name with `vacantMonth()`, and the sentence in the footnote
- [ ] 4.3 `ChargesPage.test.tsx`: "Vacant months on the charges page"; `UsageChargesByMonthPage.test.tsx`: "Vacant months by month"
- [ ] 4.4 `e2e/charges.spec.ts` under "The charges page" and `e2e/usage-charges.spec.ts` under "The usage charges by month page": a flat with a gap between two tenancies shows the mark on the gap's months only; run both specs
- [ ] 4.5 Update `docs/agents/current-state.md` (charges page, usage charges by month page)
- [ ] 4.6 `pnpm check:changed`, commit `feat(tenancies): mark vacant months on the charges and usage charges pages`

## 5. The user guide

- [ ] 5.1 Update `vuosiyhteenveto.mdx`, `vastikkeet.mdx` and `kayttomaksut.mdx` and their `sv/` and `en/` pages with the `generate-user-guides` skill: the vacant months' costs by row in the check, the *Vapaa* mark; refresh the hashes (`pnpm guide:hash year-summary`, `recurring-amounts`, `usage-charges`); change a capture script only if a shot needs a vacant month, and capture that page locally only then
- [ ] 5.2 `pnpm guide:check`, commit `docs(guide): the vacant months' costs`

## 6. Review and archive

- [ ] 6.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 6.2 Run the `pr-review` skill and fix its findings
- [ ] 6.3 `openspec archive vacant-months-cost`, commit `docs(openspec): archive vacant-months-cost`
