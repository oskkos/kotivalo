## 1. The column, the migration and the repository

- [x] 1.1 `src/server/db/schema.ts`: `IMPROVEMENT_DEDUCTIONS = ['ten_year', 'acquisition_cost']` and the nullable `transactions.improvementDeduction` (`improvement_deduction`).
- [x] 1.2 Run `pnpm db:generate`. Add to the generated migration, before committing it: `UPDATE transactions SET improvement_deduction = 'ten_year' WHERE category = 'improvement'`. Check that it only adds the column and sets it.
- [x] 1.3 `features/transactions/deduction.ts`: a pure `deductionOf(entry)` that gives an improvement's choice, with a null read as `ten_year` (design.md, "The migration sets…"), and null for the other categories. Vitest tests.
- [x] 1.4 `transaction.repository.server.ts`:
  - `create` and `update` store the choice. It is null unless the category is `improvement`.
  - `forPropertiesYear` becomes `forYearSummary(ids, year)`: the year's entries plus the ten-year improvements of the nine years before, in one query, each with `improvementDeduction`.
  - The entry reads used by the details, the form and the export return the choice.
- [x] 1.5 Workers tests:
  - storing and changing the choice
  - another category stores null
  - `forYearSummary` returns an improvement of nine years back, not one of ten years back, and not an earlier year's other entries or acquisition cost improvements
  - the query bound in `list-reads.server.test.ts` is unchanged
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/transactions src/features/year-summary/list-reads.server.test.ts`.

## 2. The term in the term bank

- [x] 2.1 With the `translate` skill, add the term `straight_line_depreciation` to `i18n/terms.json`: fi _tasapoisto_, with sv and en researched and recorded with their sources and statuses, and `match` patterns. Check that `basic_improvement` and `acquisition_cost` fit the new messages.
- [x] 2.2 Have the `term-critic` agent review the term bank diff, and fix its findings.
- [x] 2.3 Run `pnpm test scripts/terms` and `pnpm terms:report`.

## 3. The tenths, the card and the check

- [x] 3.1 `summary.ts`:
  - an `Item` may carry a `divisor` (default 1)
  - `Weighted` sums `cents × basisPoints` per part and rounds once with the divisor, in integers
  - a test that a part without a divisor rounds as before
- [x] 3.2 `features/year-summary/improvements.ts`: a pure `improvementYear(entries, ownership, holder, year, today)` that returns:
  - `tenths`: row 2.5, part `improvement_tenths`, `divisor` 10, with which tenth it is
  - `toAcquisitionCost`: the year's acquisition cost improvements
  - `remainder`: the tenths moved to the acquisition cost when the counted share fell

  The counted share as in design.md.
- [x] 3.3 `summary.ts`:
  - `collect()` takes the improvements from `improvementYear()`
  - `SummaryEntry` gets `improvementDeduction`
  - `PART_ORDER` gets `improvement_tenths` after `other_expense`
  - `FlatYear.outside` gets `improvementRemainder`, and `improvements` means the acquisition cost ones
  - the check `improvement_before_letting` with its entries
- [x] 3.4 Fix every caller `pnpm typecheck` lists: the year summary's loader (reading `forYearSummary`), the view, the estimate and the test fixtures. The pages and the PDF keep showing what they show now; their new texts come in groups 5 and 6.
- [x] 3.5 Vitest in `improvements.test.ts` and `summary.test.ts`, under:
  - describe "Ten-year deduction of an improvement", the scenarios after the first:
    - "Ten years and no more"
    - "The tenths of a year are rounded once"
    - "A share bought later does not add to the tenth"
    - "Selling part of the share"
    - "Selling the whole share"
    - "An improvement before the share is not counted"
    - "The whole flat's tenth"
  - "Form 7H rows of the own share": "A tenth of an improvement in row 2.5"
  - "The Not on form 7H card":
    - "An improvement added to the acquisition cost", replacing "An improvement is shown, not counted"
    - "An improvement deducted in tenths is not on the card"
  - "Checks in the year summary": "An improvement before the first tenancy" and "An improvement during a tenancy is not checked"
  - a former owner's year (`ownDaysOnly`) with a tenth
- [x] 3.6 `summary.cpu.test.ts`: the CPU bound still holds with nine years of improvements.
- [x] 3.7 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/year-summary`.

## 4. The breakdown of row 2.5

- [ ] 4.1 `breakdown.ts`:
  - the `improvement_tenths` items, with the payment date, the note or the category, the full amount and `n/10`
  - groups by counted share
  - a group line _a tenth_ between the total and the share
  - the part's amount from the row
- [ ] 4.2 Vitest in `breakdown.test.ts` under "The breakdown of a form 7H row": "The tenths of an improvement in row 2.5" (the figures; the texts are checked in group 6).
- [ ] 4.3 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/year-summary/breakdown.test.ts`.

## 5. The deduction choice on the entry

- [ ] 5.1 `schemas.ts`:
  - `improvementDeduction` is required for `improvement` (`transaction_improvement_deduction_invalid`) and dropped for the other categories
  - the reason goes in `src/lib/reasons.ts`
  - schema tests
- [ ] 5.2 The server functions pass the choice to the repository. Logging stays `transaction.created` / `transaction.updated` with ids only, never the choice. Workers tests:
  - "Saving an improvement to the acquisition cost"
  - "Changing the choice"
  - "Another category stores no choice"
  - "An improvement without a choice is refused"
- [ ] 5.3 `TransactionForm.tsx`: a `ChoiceField` _Vähennystapa_ under the category, shown for Improvement only, starting on the ten-year deduction for a new entry and on the stored choice when editing, with its hint. Update the improvement's category hint.
- [ ] 5.4 The entry details: the choice, with the tax years (`2026–2035`) and row 2.5, or that it is added to the acquisition cost.
- [ ] 5.5 Messages in fi, sv and en with the `translate` skill (the choice, its options and hint, the details lines, the reason), with the term bank's words.
- [ ] 5.6 Component tests in `TransactionForm.test.tsx` and `TransactionDetails.test.tsx`:
  - "The details of an improvement deducted in tenths"
  - "The details of an improvement added to the acquisition cost"
  - the updated "An improvement is not deducted all at once"
- [ ] 5.7 Playwright in `e2e/transactions.spec.ts`, under "Choosing how an improvement is deducted":
  - "A new improvement starts on the ten-year deduction"
  - saving and editing the choice through the form
- [ ] 5.8 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/transactions src/messages.test.ts scripts/terms`, `pnpm test:e2e e2e/transactions.spec.ts` and `pnpm check:traceability`.

## 6. The form 7H page, the year summary page and the PDF

- [ ] 6.1 `FlatTaxPage.tsx` and `RowBreakdownView.tsx`:
  - the part _Perusparannusten tasapoistot_ in row 2.5
  - its items with `n/10` and the line _a tenth_
  - the Not on form 7H card's two improvement lines and the note on letting ending
  - the check _Perusparannus ennen vuokrausta_ with its entries linking to them (no links on a former owner's page)
  - The texts of the part, the card and the check get the Finnish original in sv and en (`row-text.ts`, `original-text.ts`) where the term is marked `showOriginal`.
- [ ] 6.2 `YearSummaryPage.tsx`: the "Not included" note without "improvements are not counted yet". The check's chip text goes in `check-text.ts`.
- [ ] 6.3 `pdf-document.ts`: the new part, the card's lines and the check, from `FlatYear`. Vitest in `pdf-document.test.ts`.
- [ ] 6.4 Messages in fi, sv and en with the `translate` skill.
- [ ] 6.5 Component tests in `FlatTaxPage.test.tsx` and `YearSummaryPage.test.tsx` for the new texts and the breakdown line.
- [ ] 6.6 Playwright in `e2e/year-summary.spec.ts`, under "Ten-year deduction of an improvement": "The tenth in the year paid", logging the improvement through the form (`logEntry` gets the deduction option).
- [ ] 6.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/year-summary src/messages.test.ts scripts/terms`, `pnpm test:e2e e2e/year-summary.spec.ts e2e/accessibility.spec.ts` and `pnpm check:traceability`.

## 7. The data export

- [ ] 7.1 `export-files.ts`: a column _Vähennystapa_ in the entries file with the choice's text in the user's language, empty for the other categories. The `getExportData` rows carry the choice.
- [ ] 7.2 Vitest in `export-files.test.ts`, and the scenario "An improvement's deduction choice is included" under "What the data export contains" (in Playwright `e2e/data-export.spec.ts` or Vitest, whichever already holds that requirement's scenarios).
- [ ] 7.3 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/data-export` and `pnpm check:traceability`.

## 8. The user guide

- [ ] 8.1 With the `generate-user-guides` skill, update _Tulot ja menot_ (the deduction choice) and _Lomake 7H_ (row 2.5's tenths, the card, the check before letting) in fi, sv and en, citing the new and changed requirements with `pnpm guide:hash`, with their capture scripts.
- [ ] 8.2 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 9. Checks, review and archive

- [ ] 9.1 Run the whole `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability` once.
- [ ] 9.2 Run the `pr-review` skill and handle its findings.
- [ ] 9.3 `openspec archive add-improvement-deduction` as the PR's last commit.
