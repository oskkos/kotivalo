## 1. The usage charges of a month and of a year

- [x] 1.1 `features/usage-charges/months.ts`: `MonthUsageCharge.ended`, set in `usageChargesOfMonth()` when the monthly amount is 0 and the month before's above 0.
- [x] 1.2 `usageChargesOfYear()`: leave out a month whose total is 0 unless a charge is marked `ended` in it.
- [x] 1.3 Vitest in `months.test.ts` under "Usage charges of a month": "An ended usage charge is marked in its first month at 0" and "Months whose usage charges are all 0 are left out"; check that the flat details card's and the year summary's tests still pass.
- [x] 1.4 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/usage-charges src/features/year-summary src/features/properties`.

## 2. The usage charges by month page

- [x] 2.1 `UsageChargesByMonthPage.tsx`: list only charges above 0 on a month, and show _{charge} päättyi_ for a charge marked ended. Messages in fi, sv and en with the `translate` skill (or reuse `charges_ended`).
- [x] 2.2 Component test, and Playwright in `e2e/usage-charges.spec.ts` under "The usage charges by month page": "An ended usage charge is not listed at 0".
- [x] 2.3 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/usage-charges.spec.ts` and `pnpm check:traceability`.

## 3. The ending's label and the hints

- [x] 3.1 `UsageChargeForm.tsx`: with _Päättyminen_, the date label `amounts_charge_end_from` (the financing charge's) and the hint _Käyttömaksua ei peritä tästä kuusta alkaen._; with _Uusi summa_, the hint that a price change keeps the history. Messages with the `translate` skill.
- [x] 3.2 Component tests; Playwright: "The ending asks for the first month without the charge" and "A new amount says the history is kept" in `e2e/usage-charges.spec.ts`. Update any test that asserts the old label.
- [x] 3.3 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/usage-charges.spec.ts` and `pnpm check:traceability`.

## 4. The note about an ended charge like the new one

- [x] 4.1 A pure `endedLike(charges, today, { kind, description })` in `features/usage-charges/`, with Vitest tests (same kind, *other* by description ignoring case and surrounding spaces, the newest ended one, none for a charge in effect).
- [x] 4.2 The add form shows the note with the charge's name, the day it ended and a link to its change form, without blocking saving. Messages with the `translate` skill.
- [x] 4.3 Component test, and Playwright in `e2e/usage-charges.spec.ts` under "Adding a usage charge": "Adding a charge like an ended one".
- [x] 4.4 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/usage-charges.spec.ts` and `pnpm check:traceability`.

## 5. The user guide

- [x] 5.1 With the `generate-user-guides` skill, update `kayttomaksut.mdx` (the month page, the ending's label, the hints, the note), with the changed requirements' hashes, and their capture scripts if a screenshot should show the change.
- [x] 5.2 Run `pnpm guide:check`, `pnpm guide:capture` (a fresh `GUIDE_DEMO_TAG` if the demo accounts are stale) and `GUIDE_STRICT=1 pnpm guide:build`.

## 6. Review and archive

- [x] 6.1 Run the full `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability`.
- [ ] 6.2 Run the `pr-review` skill and settle its findings.
- [ ] 6.3 `openspec archive fix-usage-charge-endings` as the PR's last commit (`docs(openspec): archive fix-usage-charge-endings`).
