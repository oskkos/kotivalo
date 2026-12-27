## 1. The months as a table with a month beside it

- [x] 1.1 `DetailsHeader` takes a line under the title; `RentMonthPage.tsx` becomes `RentMonthDetails.tsx`, the month's payments without a page around them. Verify: its component tests
- [x] 1.2 `RentTable.tsx` and `RentPaymentsPage.tsx` from `lg`, with `selected`; the month's route loads the list too. Messages in fi, sv and en. Verify: `RentPaymentsPage.test.tsx`
- [x] 1.3 Playwright: the scenarios of "The rent payments as a table on wide screens" (`desktop`, and the phone's in `e2e/rent-payments.spec.ts`)
- [x] 1.4 Guide `vuokranmaksut.mdx` in three languages, `docs/agents/current-state.md`. Verify: `pnpm guide:check`

## 2. Archive

- [x] 2.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [x] 2.2 `openspec archive wide-rent-payments` as the PR's last commit
