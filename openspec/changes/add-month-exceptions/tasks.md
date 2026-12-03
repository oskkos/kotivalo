## 1. Tables, migration and repositories

- [x] 1.1 `src/server/db/schema.ts`: `tenancyRentExceptions` (`tenancy_rent_exceptions`) and `recurringAmountExceptions` (`recurring_amount_exceptions`).
  - Columns: `id()`, `isoDate('month')`, `cents('amount')`, a nullable `note`.
  - Foreign keys: cascades from `tenancies`, `properties` and `financing_charges`.
  - Indexes: unique `(tenancy_id, month)`, and the two partial unique indexes from design.md.
- [x] 1.2 Run `pnpm db:generate` and commit the migration. Check that it only adds tables and indexes.
- [x] 1.3 `tenancy.repository.server.ts`: `rentExceptionsFor(tenancyIds)` returns `ExceptionsByTenancy`, oldest first. `periodsOf()` also returns `rentExceptions`.
- [x] 1.4 `recurring-amount.repository.server.ts`: `forProperties()` also returns each flat's exceptions, keyed `maintenance` or by financing charge id, in the same call.
- [x] 1.5 Write statements for both kinds:
  - `setRentException` and `setChargeException`: a delete plus a guarded `INSERT … SELECT` (owner check, a period covering the month), run with `atomically`
  - `removeRentException` and `removeChargeException`: a guarded delete by id, scoped to the flat
  - Each returns whether it applied.
- [x] 1.6 `property.repository.server.test.ts`: both tables in `CHILD_TABLES` and `fill`.
- [x] 1.7 Workers repository tests:
  - reads by a list
  - setting again replaces
  - the guards apply nothing for a member, a month without a period, or another flat
  - the cascades from the tenancy and the financing charge
- [x] 1.8 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the two repository test files and `property.repository.server.test.ts`.

## 2. The term in the term bank

- [x] 2.1 With the `translate` skill, add the term `monthException` to `i18n/terms.json`: fi _poikkeava kuukausi_, sv and en researched and recorded with their sources and statuses, and `match` patterns.
- [x] 2.2 Have the `term-critic` agent review the term bank diff, and fix its findings.
- [x] 2.3 Run `pnpm test scripts/terms` and `pnpm terms:report`.

## 3. The charges' month amounts with one-off months

- [x] 3.1 `recurring-amounts/periods.ts`:
  - the `MonthException` type
  - `amountInMonth(periods, exceptions, month)`, returning the cents and `oneOff?: { usual, note }`
  - `accumulatedCapitalised()` sums `amountInMonth()`
- [x] 3.2 `charges.ts`:
  - `ChargePeriods.exceptions`, required
  - `chargeMonth()` takes the cents and total from `amountInMonth()` and sets `MonthCharge.oneOff`
  - `previous`, `started` and `ended` still come from the periods alone
  - `chargesOfYear()` and the estimate count one-off months
- [x] 3.3 Fix every caller `pnpm typecheck` lists:
  - `recurring-amounts.server.ts`, `details.server.ts`, `year-summary.server.ts`
  - the year summary's `summary.ts` inputs
  - the test fixtures
- [x] 3.4 Vitest:
  - `periods.test.ts` and `charges.test.ts`, under describe "Charges are recorded as monthly periods" ("A one-off amount replaces the periods' amount for its month") and "Charges of a month" ("A one-off month is not a change", "A financing charge's one-off 0 is not an ending", "The whole-year estimate includes a one-off month later in the year")
  - "Accumulated capitalised financing charges" ("A one-off month counts with its one-off amount")
  - `summary.test.ts`: row 2.2 with a one-off month
- [x] 3.5 `year-summary/breakdown.ts`: a one-off month is a run of its own, carrying `oneOff`. Vitest under "The breakdown of a form 7H row": "A one-off month in the charges' runs" (the figures; the label is checked in group 9).
- [x] 3.6 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/recurring-amounts src/features/year-summary src/features/properties`.

## 4. The rent's month amount with one-off months

- [x] 4.1 `tenancies/month.ts`: `TenancyPeriods.rentExceptions`, required. `tenancyMonth()` returns the one-off rent as `rent`, with `oneOff?: { usual, note }`, and the total with it.
- [x] 4.2 `rent-payments/status.ts`:
  - `AmountsData.rentExceptions`, required, and `amountsOf()` passes it
  - `expectedRent()` doesn't prorate a one-off rent and carries `oneOff` on the rent part
- [x] 4.3 Fix every caller `pnpm typecheck` lists:
  - details, the Tenancy page, rent payments, the rent summary
  - deposits (`allocateRentKept`)
  - the year summary
  - test fixtures

  Each loader reads `rentExceptionsFor()` once.
- [x] 4.4 `tenancies/inside.ts`: `stayInside()` refuses with `tenancy_rent_exception_outside` when a one-off month has no day of the new dates. Add the reason to `reasons.ts`, with its messages in fi, sv and en (with the `translate` skill).
- [x] 4.5 Vitest:
  - "The rent of a tenancy": "A one-off rent replaces the rent periods' amount for its month"
  - "Expected rent of a month": "A one-off rent in a full month", "A one-off rent in a partial month is not prorated" and "A rent-free month"
  - "Rent changes stay inside their tenancy": "Ending before a one-off month is refused", "A last rent day inside a one-off month is allowed" and "A start after a one-off month is refused", in `inside.test.ts`
  - a test that `allocateRentKept` uses a one-off rent's expected rent
- [x] 4.6 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/tenancies src/features/rent-payments src/features/deposits src/features/properties`.

## 5. Shared rules, schemas and the month field

- [x] 5.1 `recurring-amounts/exceptions.ts`: a pure `checkMonthException(periodsAmount, amount)` → `month_exception_no_amount` | `month_exception_same_amount` | ok, with Vitest tests.
- [x] 5.2 Zod schemas in `recurring-amounts/schemas.ts` and `tenancies/schemas.ts`:
  - month `YYYY-MM`
  - amount through `parseDecimal`
  - a note trimmed to at most 200 characters, empty becoming null (`month_exception_note_too_long`)
  - the charge key

  With schema tests.
- [x] 5.3 Add the reasons `month_exception_no_amount`, `month_exception_same_amount`, `month_exception_note_too_long` and `month_exception_not_found` to `reasons.ts`, with their messages in fi, sv and en (with the `translate` skill and the term).
- [x] 5.4 `components/form/MonthField.tsx`:
  - a month `Select` (`formatMonthName`) and a year `Select`, from a first year to the current year + 1
  - bound with TanStack Form like `ChoiceField`
  - the reason under it, 44 px targets
  - its messages
  - `MonthField.test.tsx`
- [x] 5.5 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the changed files.

## 6. Server functions for one-off charges

- [x] 6.1 `recurring-amounts/functions.ts` and `recurring-amounts.server.ts`:
  - `setChargeException` and `removeChargeException`: session, owner, charge of the flat, rules, then the repository write
  - log `recurring_amount.exception_set` and `recurring_amount.exception_removed` (ids and month only)
- [x] 6.2 Undoing the maintenance charge's only period also deletes its one-off months, in the same batch. The undo dialog's data carries the count.
- [x] 6.3 Workers tests, under describe "A one-off charge for a month" and "Removing a one-off charge", one test per scenario, each asserting the log line. Add "Undoing the only maintenance charge removes its one-off months" and "Undoing a later period keeps the one-off months" under "Undoing the latest charge change".
- [x] 6.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/recurring-amounts` and `pnpm check:traceability`.

## 7. Server functions for one-off rents

- [x] 7.1 `tenancies/functions.ts` and `tenancies.server.ts`:
  - `setRentException` and `removeRentException`: session, owner, tenancy of the flat, the month inside the tenancy with a rent, rules, then the write
  - log `tenancy.rent_exception_set` and `tenancy.rent_exception_removed`
- [x] 7.2 Correcting and ending a tenancy load the one-off months into `stayInside()`. Removing a tenancy that hasn't started relies on the cascade; a Workers test checks it.
- [x] 7.3 Workers tests, under describe "A one-off rent for a month" and "Removing a one-off rent", one test per scenario, each asserting the log line, and the `tenancy_rent_exception_outside` refusals through the end and correction functions.
- [x] 7.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/tenancies` and `pnpm check:traceability`.

## 8. One-off charges in the UI

- [x] 8.1 Route `src/routes/_authed/properties/$propertyId/amounts/one-off.tsx` (search `charge`, `month`) and `ChargeExceptionForm.tsx`:
  - the charge choice, `MonthField`, the amount, the note with its privacy hint
  - the usual amount and the difference
  - *Tallenna poikkeus*, and *Poista* with a confirmation naming the amount that applies again
  - returns to *Vastikkeet*
- [x] 8.2 `RecurringAmountsPage.tsx`: the card *Poikkeavat kuukaudet*, newest first, with *Lisää poikkeava kuukausi* for owners. Rows open the form for owners only.
- [x] 8.3 `ChargesPage.tsx`: a one-off month shows *Poikkeava kuukausi*, "tavallisesti …" and the note, and a financing charge at a one-off 0 is listed.
- [x] 8.4 `UndoDialog.tsx`: the count of one-off months removed with the only period.
- [x] 8.5 Messages in fi, sv and en, with the `translate` skill.
- [x] 8.6 Component tests for the form, the card and the charges page row.
- [x] 8.7 Playwright:
  - `e2e/recurring-amounts.spec.ts`: "A one-off charge for a month" ("A charge-free month" through the form), "Removing a one-off charge" ("Removing a charge-free month"), and "The charge amounts page" ("The one-off months card", "Adding a one-off month from the charge amounts page", the member scenario)
  - `e2e/charges.spec.ts`: "A one-off month on the charges page"
  - `checkAccessibility` on the form
- [x] 8.8 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/recurring-amounts.spec.ts e2e/charges.spec.ts` and `pnpm check:traceability`.

## 9. One-off rents in the UI

- [x] 9.1 Route `src/routes/_authed/properties/$propertyId/tenancy/$tenancyId/one-off.tsx` (search `month`, `from`) and `RentExceptionForm.tsx`:
  - `MonthField` limited to the tenancy's months with a rent, the amount, the note with its hint
  - the usual rent and the difference
  - *Tallenna poikkeus* and *Poista*
  - returns to the Tenancy page or to the month's payments page
- [x] 9.2 `RentCard.tsx`:
  - this month's one-off rent with its note
  - the one-off months list, newest first
  - *Poikkeava kuukausi* for owners, and rows that open the form for owners
  - the fees card's month total with the one-off rent
- [x] 9.3 `RentMonthPage.tsx`:
  - the breakdown shows a one-off rent with *Poikkeava kuukausi*, the usual rent and the note
  - *Poikkeava vuokra tälle kuukaudelle* for owners, or the one-off row opening its form
- [x] 9.4 Messages in fi, sv and en, with the `translate` skill.
- [x] 9.5 Component tests for the form, the rent card and the month page's breakdown.
- [x] 9.6 Playwright:
  - `e2e/tenancies.spec.ts`: "A one-off rent for a month" ("A discount for one month"), "Removing a one-off rent" ("Removing a discount"), and "The tenancy page" ("The rent card with a one-off month", "Adding a one-off month from the rent card", the member scenario)
  - `e2e/rent-payments.spec.ts`: "A discount set from the month's payments page" and the member scenario
  - `checkAccessibility` on the form
- [x] 9.7 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/tenancies.spec.ts e2e/rent-payments.spec.ts` and `pnpm check:traceability`.

## 10. The 7H breakdown label, the data export and the privacy record

- [x] 10.1 `FlatTaxPage.tsx`: a one-off run shows *Poikkeava kuukausi* and its note. Add a component test, and a Playwright test in `e2e/year-summary.spec.ts` for "A one-off month in the charges' runs".
- [x] 10.2 Data export:
  - `export.server.ts` reads both exception tables by a list of flats (a fixed number of queries)
  - `export-files.ts` adds the `month_exceptions` sheet (fi `poikkeavat-kuukaudet`)
  - `readMe` describes it
  - messages in fi, sv and en

  Vitest for the sheet, and a Playwright test in `e2e/data-export.spec.ts` for "One-off months are included".
- [x] 10.3 `docs/privacy/record-of-processing.md`, Part 2 data: rents with one-off months and their optional note. Update "Last reviewed".
- [x] 10.4 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/year-summary.spec.ts e2e/data-export.spec.ts` and `pnpm check:traceability`.

## 11. The design canvas and the user guide

- [x] 11.1 Design canvas: an artboard `PoikkeavaKuukausi` next to the charge amounts screen, with the one-off form and the *Poikkeavat kuukaudet* card. Publish the canvas.
- [x] 11.2 With the `generate-user-guides` skill, add a section on one-off months, with the new requirements' hashes, to:
  - `vuokralainen.mdx` (the rent card)
  - `vuokranmaksut.mdx` (the month's payments page)
  - `vastikkeet.mdx` (the charge amounts and charges pages)
- [x] 11.3 Capture scripts beside the pages: shots of the rent card with a one-off month, the one-off charge form, and the charges page's one-off month.
- [x] 11.4 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 12. Review and archive

- [x] 12.1 Run the full `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability`.
- [ ] 12.2 Run the `pr-review` skill and settle its findings.
- [ ] 12.3 `openspec archive add-month-exceptions` as the PR's last commit (`docs(openspec): archive add-month-exceptions`).
