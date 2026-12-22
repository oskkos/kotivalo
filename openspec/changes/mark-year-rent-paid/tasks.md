## 1. The months to mark and the write

- [x] 1.1 `rent-payments/status.ts`: `monthsToMark()` and `MAX_MONTHS_TO_MARK` per design.md ("The months to mark"); `status.test.ts` under "Marking a year's rent as paid": "Only months past their due date are listed", "Months without a rent or with nothing to pay are left out", and the amounts and due dates of two tenancies in one month
- [x] 1.2 `rent-payment.repository.server.ts`: `recordMonths()` with `atomicBatch()`, the first insert guarded by the right, the year's payments and the tenancies as read, the others by the first one's id (design.md, "All or none"); Workers tests: all recorded; none recorded after a payment is added or deleted in between, after a tenancy's end changes, for a member and for another flat's tenancy
- [x] 1.3 `pnpm check:changed`, commit `feat(rent-payments): write a year's payments all or none`

## 2. The server function and the change history

- [x] 2.1 `lib/reasons.ts`: `rent_payments_changed` (`AlertReason`) with its title and text in fi, sv and en
- [x] 2.2 `change-history/`: the kind `rent_payment.year_recorded`, the page `payment_year`, the details `payment_year` and the link with the year (design.md, "One change in the history"); the text *Vuokrat merkitty maksetuiksi* in fi, sv and en; tests in `view.test.ts` and `ChangeList.test.tsx`, also with the subject payment deleted
- [x] 2.3 `schemas.ts`, `rent-payments.server.ts` and `functions.ts`: `markYearPaid` through `recordOnFlat` per design.md ("The browser sends the amounts it showed"), one `recordChange`
- [x] 2.4 `rent-payments.server.test.ts` under "Marking a year's rent as paid": "Each month is paid on its due date", "A partly paid month gets the rest", "Saving the same months twice", "The rent changed in between", "Another flat's tenancy", "A member can't mark a year as paid" (the refusal), "Marking a year is logged once"; the refusal on a read-only flat; a save of 24 months stays within 49 D1 queries
- [x] 2.5 Change history Workers test under "Recording a flat's changes": "Marking a year's rent as paid is one change"
- [x] 2.6 `docs/agents/current-state.md` (the write, the server function, the history kind)
- [x] 2.7 `pnpm check:changed`, commit `feat(rent-payments): mark a year's rent as paid on the server`

## 3. The button and the confirmation

- [x] 3.1 Messages in fi, sv and en with the `translate` skill: the button with the year, the dialog's title, the texts on the payment date and on another year's rent, the missing part, the total, *Tallenna maksut*; the `term-critic` agent only if the term bank changes
- [x] 3.2 `MarkYearPaidDialog.tsx` and the button on `RentPaymentsPage.tsx` per design.md ("The dialog"); component tests under "Marking a year's rent as paid": "No month ticked", "Two tenants in the year", "One unpaid month is recorded on its own", "More than 24 months to mark", no button for someone who can't record, and what was left out kept after `rent_payments_changed`
- [x] 3.3 Playwright in `e2e/rent-payments.spec.ts` under "Marking a year's rent as paid": "Marking a past year as paid", "Leaving a month out", "A co-owner recorded a month in between"; in `e2e/change-history.spec.ts` under "How a change reads": "A year's rent marked as paid opens the year"; the dialog in the axe scan of `e2e/accessibility.spec.ts` if it has room in its time budget, otherwise in the first of these tests; run the edited specs
- [x] 3.4 CONCEPT.md §4.2: replace "No action marks several months as paid at once; …" with the rule; `docs/agents/current-state.md` (the button and the dialog)
- [x] 3.5 `pnpm check:changed`, commit `feat(rent-payments): mark a year's rent as paid from the rent payments page`

## 4. User guide

- [ ] 4.1 With the `generate-user-guides` skill, in fi, sv and en: `vuokranmaksut.mdx` gets a section on marking a year as paid, with a screenshot of the confirmation, and the order for moving a rent history in (ownership, tenancies, rents, then the years); `muutoshistoria.mdx` where it lists the changes; cite the new requirement and refresh the citations `pnpm guide:check` reports stale. The demo data needs a year with two or more unpaid months for the screenshot: check that adding it doesn't change the other pages' screenshots
- [ ] 4.2 `pnpm guide:check`; capture `vuokranmaksut` with a fresh `GUIDE_DEMO_TAG` and look at the screenshot; commit `docs(guide): mark a year's rent as paid`

## 5. Review and archive

- [ ] 5.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 5.2 Run the `pr-review` skill and fix its findings
- [ ] 5.3 `openspec archive mark-year-rent-paid`, with marking a year added to the `rent-payments` spec's Purpose; commit `docs(openspec): archive mark-year-rent-paid`
