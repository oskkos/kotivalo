## 1. The menu of a flat's pages

- [x] 1.1 `features/properties/flat-pages.ts`: the menu's items (label, route) and, for each of the flat's routes that isn't a form, the item it belongs to. Verify: `flat-pages.test.ts` checks the order and that every route of a flat in the route tree is either listed or named as a form
- [x] 1.2 `features/properties/FlatFrame.tsx` (the menu, from `lg`, and the page beside it) and the layout route `properties/$propertyId/route.tsx`; `Page` takes its left margin from the frame's CSS variable. Messages for *Kaikki asunnot*. Verify: Playwright in `e2e/wide-screen.spec.ts` (task 1.4), because CSS decides what is shown
- [x] 1.3 `components/FlatPageHeader.tsx`, used by the pages with the menu that have the arrow, title and address grid. Verify: their component tests still pass
- [x] 1.4 `FlatActionsPanel.tsx`: *Asunnon sivut* only below `lg`. Playwright in `e2e/wide-screen.spec.ts`: the scenarios of "A flat's pages in a menu on wide screens" and the changed ones of "The flat's actions beside its details on wide screens"
- [x] 1.5 CLAUDE.md ("Signed-in pages": the frame, and that a new flat route is listed), `docs/agents/current-state.md`; the guide's `asunnot.mdx` and `index.mdx` in three languages. Verify: `pnpm guide:check`

## 2. The months of the income and costs as a table

- [x] 2.1 `features/ledger/month-table.ts`: `monthTable(ledger)`, columns and rows in cents. Verify: `month-table.test.ts` covers the columns, two charges of one name, a one-off month, damage kept, what isn't counted, and that each row's parts add up to the month's costs
- [x] 2.2 `MonthTable.tsx` and `LedgerPage.tsx`: the totals in a row, the table and the chosen month's card from `lg`; `?month=` in the route. Messages in fi, sv and en. Verify: `LedgerPage.test.tsx`
- [x] 2.3 Playwright: the scenarios of "The income and costs page as a table on wide screens" (`desktop`, and "A phone has the months as cards only" in `e2e/ledger.spec.ts`)
- [x] 2.4 Guide `tulot-ja-kulut-kuukausittain.mdx` in three languages, `docs/agents/current-state.md`

## 3. The entries as a table with the details beside it

- [x] 3.1 `forPropertyYear` returns who logged each entry; the view marks the reader's own. Verify: `transaction.repository.server.test.ts`, `transactions.server.test.ts`
- [x] 3.2 `features/transactions/entries-table.ts` (categories with counts, the shown entries and their sum) and `EntriesTable.tsx`; `TransactionsPage.tsx` from `lg`, `?category=` in the route. Messages in fi, sv and en. Verify: unit and component tests
- [x] 3.3 The details route loads the year's list too and renders the details beside the table. Verify: `TransactionDetails.test.tsx`, `TransactionsPage.test.tsx`
- [x] 3.4 Playwright: the scenarios of the two requirements in `e2e/wide-screen.spec.ts` and `e2e/transactions.spec.ts`
- [x] 3.5 Guide `tulot-ja-menot.mdx` in three languages, `docs/agents/current-state.md`

## 4. Two-digit months on the statistics' time axis

- [x] 4.1 `features/statistics/time-axis.ts`. Verify: `time-axis.test.ts`; `pnpm guide:check`

## 5. Archive

- [x] 5.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [x] 5.2 `openspec archive wide-entries` as the PR's last commit
