No tables or migrations. The figures don't change: group 1 is a refactor that the existing summary tests must pass unchanged.

## 1. The rows computed from items

- [x] 1.1 `summary.ts`: an `Item` type with:
  - `row`, `part` and the full `cents`
  - `date`
  - `share` (basis points on the date)
  - `source`, one of:
    - `payment` (`tenancyId`, `month`, `tenantName`, `fromDeposit`)
    - `entry` (`id`, `category`, `note`)
    - `month` (`month`, `name`)
    - `deposit_damage` (`tenantName`)
- [x] 1.2 `summary.ts`: export `flatItems(input, holder, year, today)`, which builds the items from the same loops `flatYear()` runs now:
  - leave out items whose share is 0
  - keep the capitalised financing charges and improvements in their own list for the Not on form 7H card, as now
- [x] 1.3 `summary.ts`: `flatYear()` sums the items with `Weighted`. Its result type and every figure stay the same.
- [x] 1.4 Extend the inputs so the sources can be filled:
  - `SummaryEntry` gets `id` and `note` (already selected by `forPropertiesYear`)
  - `PaymentOfMonth` as the summary reads it gets `fromDeposit`
  - `SummaryDepositReturn` gets `tenancyId`
  - update `loadInputs()` and the test fixtures
- [x] 1.5 Check that `summary.test.ts`, `summary.cpu.test.ts`, `estimate.test.ts`, `pdf-document.test.ts` and `year-summary.server.test.ts` pass with no change to their expectations.
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/year-summary`.

## 2. The breakdown and the server function

- [x] 2.1 `src/features/year-summary/breakdown.ts`: a pure `rowBreakdown(items, flatYear)` returning `Record<RowNumber, RowBreakdown>`:
  - per part: share groups in date order, each with its total and items
  - the part's amount, taken from `flatYear.rows`
  - for damage compensation, the amount counted and the amount on the Not on form 7H card (`applied` / `surplus` from `depositDamage()`; expose them on the result if needed)
- [x] 2.2 `breakdown.ts`: the item lists:
  - payments and entries one by one, oldest first
  - charge and usage charge months as runs of consecutive months with the same amount and share
- [x] 2.3 `breakdown.test.ts`, under describe "The breakdown of a form 7H row", Vitest tests for these scenarios:
  - "Entries with their notes"
  - "Charges as runs of months"
  - "A share change during the year"
  - "The part's amount is not rounded item by item"
  - "Items without a share are left out"
  - "Damage kept over the annual repairs"
  - "Rent kept from a deposit"
  - "The whole flat's breakdown"

  Each test also checks that every part's breakdown amount equals the row's part.
- [x] 2.4 `rentPaymentRepository.forProperties` also selects `depositReturnId`. Update its Workers test.
- [x] 2.5 `view.ts`: `breakdown` on the flat of `FlatYearView`. `getFlatYear` (`year-summary.server.ts`) builds it with `flatItems()` and `rowBreakdown()`. `getYearSummary` and `getYearSummaryPdf` don't.
- [x] 2.6 `year-summary.server.test.ts`: Workers tests for:
  - "A former owner's breakdown has no links": items of the own period only, `former: true`
  - the view of another owner's figures has the breakdown
- [x] 2.7 `summary.cpu.test.ts`: time `flatItems()` plus `rowBreakdown()` on the existing large fixture.
- [x] 2.8 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/year-summary src/features/rent-payments` and `pnpm check:traceability`.

## 3. The rows open on the form 7H page

- [x] 3.1 Messages in `messages/{fi,sv,en}.json`, with the `translate` skill and the term bank:
  - the open and close label of a row
  - the total, the share and the amount line
  - a run of months with the monthly amount
  - the _Vakuudesta_ label (reuse the existing deposit label if one fits)
  - the payment's month
  - the damage cap note
- [x] 3.2 `FlatTaxPage.tsx`, the row as a disclosure:
  - a `button` around the number, name and parts line, with `aria-expanded`, `aria-controls`, a chevron and a minimum height of 44 px
  - the amount and the copy button stay outside it
  - local open state, closed on load
- [x] 3.3 `FlatTaxPage.tsx`, the breakdown under the row:
  - part headings, the items and the share groups
  - links built from the sources when the page isn't `former`
  - non-breaking spaces between amounts and their labels
  - put it in its own component file if `FlatTaxPage.tsx` grows past reading
- [x] 3.4 `FlatTaxPage.test.tsx`:
  - "Rows start closed and copying keeps a row closed"
  - the open row's items and share line
  - no links when `former`
- [x] 3.5 `e2e/year-summary.spec.ts`, under describe "The breakdown of a form 7H row":
  - "A rent payment in row 2.1": open the row, see the payment and follow its link to the month's payments page
  - open row 2.5 and follow an entry's link
  - `checkAccessibility` on the page with a row open
- [x] 3.6 Design canvas: an artboard `Verot7HErittely` next to `Verot7H`, with row 2.1 open and a share change in row 2.2. Publish the canvas.
- [x] 3.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/year-summary`, `pnpm test:e2e e2e/year-summary.spec.ts` and `pnpm check:traceability`.

## 4. The user guide

- [x] 4.1 With the `generate-user-guides` skill, update `docs/guide/src/content/docs/lomake-7h.mdx`:
  - a section on opening a row and checking its items
  - cite "The breakdown of a form 7H row" and the new hash of "The form 7H page of a flat" (`pnpm guide:hash year-summary`)
- [x] 4.2 `docs/guide/capture/lomake-7h.capture.ts`: a shot with row 2.1 open.
- [x] 4.3 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 5. Review and archive

- [ ] 5.1 Run the full `pnpm test` and `pnpm test:e2e`, and `pnpm check:traceability`.
- [ ] 5.2 Run the `pr-review` skill on the PR and fix its findings.
- [ ] 5.3 `openspec archive add-form-7h-row-breakdown` as the PR's last commit (`docs(openspec): archive add-form-7h-row-breakdown`).
