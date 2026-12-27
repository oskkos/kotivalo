## 1. The charges and their months on one page

- [ ] 1.1 `AmountsAndMonths.tsx`, `wideTitle` in `FlatPageHeader`, `MonthSumsTable.tsx`; `ChargeAmounts` and `ChargeMonths` as the columns of both routes. Messages in fi, sv and en. Verify: the pages' component tests
- [ ] 1.2 Playwright: the scenarios of "The charges and their months on one page on wide screens"
- [ ] 1.3 Guide `vastikkeet.mdx` in three languages, `docs/agents/current-state.md`. Verify: `pnpm guide:check`

## 2. The usage charges and their months on one page

- [ ] 2.1 The same for `usage-charges/`, with the occupants' column and *Lisää käyttömaksu* at the top. Verify: the pages' component tests
- [ ] 2.2 Playwright: the scenarios of "The usage charges and their months on one page on wide screens"
- [ ] 2.3 Guide `kayttomaksut.mdx` in three languages. Verify: `pnpm guide:check`

## 3. Archive

- [ ] 3.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [ ] 3.2 `openspec archive wide-charges` as the PR's last commit
