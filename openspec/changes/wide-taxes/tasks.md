## 1. The year summary as a table

- [x] 1.1 `view.ts` and `year-summary.server.ts`: the five rows on a card, the summary's flats on the form 7H page. Verify: `pnpm test src/features/year-summary/year-summary.server.test.ts`
- [x] 1.2 `FlatsTable.tsx` and the columns of `YearSummaryPage.tsx`, the messages. Verify: `YearSummaryPage.test.tsx`
- [x] 1.3 Playwright: the scenarios of "The year summary as a table on wide screens" and the changed ones of "The flats grid on wide screens"
- [x] 1.4 Guide `vuosiyhteenveto.mdx` in three languages, `docs/agents/current-state.md`

## 2. The form 7H page in three columns

- [x] 2.1 The list of flats and the columns of `FlatTaxPage.tsx`. Verify: `FlatTaxPage.test.tsx`
- [x] 2.2 Playwright: the scenarios of "The form 7H page on wide screens"
- [x] 2.3 Guide `lomake-7h.mdx` and `index.mdx` in three languages, the install dialog's screenshots, `docs/agents/current-state.md`. Verify: `pnpm guide:check`

## 3. Archive

- [ ] 3.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [ ] 3.2 `openspec archive wide-taxes` as the PR's last commit
