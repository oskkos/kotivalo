## 1. The table and the month's amount

- [x] 1.1 `src/server/db/schema.ts`: `usage_charge_exceptions` per design.md ("One new table"); `pnpm db:generate` and commit the migration; add the table to `CHILD_TABLES` and `fill` in `property.repository.server.test.ts`
- [x] 1.2 `usage-charge.repository.server.ts`: `forProperties()` reads the exceptions into the required `UsageChargePeriods.exceptions` (one more query); `setException()` (delete then a guarded `INSERT … SELECT` in `atomically`) and `removeException()` (a guarded `DELETE` scoped to the flat); Workers tests in `usage-charge.repository.server.test.ts`, the guards included (another flat, a member, a month without a period)
- [x] 1.3 `usage-charges/months.ts` per design.md ("The month's amount"): the one-off amount with `oneOff: { usual, note }`, the marks from the computed amounts, a year keeping a one-off month at 0; `months.test.ts` under "Usage charges of a month": "A one-off month of a per-occupant usage charge", "A one-off month counts in the year"
- [x] 1.4 `year-summary/summary.ts`: `oneOff` on a usage charge item's source; `breakdown` test under "The breakdown of a form 7H row": "A one-off usage charge in the runs"
- [x] 1.5 Fix every fixture and loader `tsc` lists for the new required field (`exceptions: []` where there are none)
- [x] 1.6 `docs/privacy/record-of-processing.md`: the usage charges' one-off notes beside the charges'; `docs/agents/current-state.md` (usage charges: the table and the month's amount)
- [x] 1.7 `pnpm check:changed`, commit `feat(usage-charges): store one-off months and count them in the month's amount`

## 2. Server functions, history and export

- [x] 2.1 `usage-charges/schemas.ts` and `functions.ts`: `setUsageChargeException` and `removeUsageChargeException` per design.md ("Rules and writes"), with the rules from `checkMonthException()` against the month's computed amount; `recordChange` with `usage_charge.exception_set` and `usage_charge.exception_removed` (ids and month, no amount or note); `change-history/kinds.ts` and `texts.ts` with the messages in fi, sv and en
- [x] 2.2 `usage-charges.server.test.ts` (Workers) under "A one-off usage charge for a month": "A credited water month" (the stored amount and unchanged periods), "A one-off usage charge before the latest change", "Setting a usage charge's month again replaces it", "A usage charge month without an amount is refused", "The computed amount is refused as a one-off", "A one-off usage charge note that is too long is refused", "Another flat's usage charge is not found for a one-off month", "A member can't set a one-off usage charge"; under "Removing a one-off usage charge": "Another flat's one-off usage charge is not found", "A member can't remove a one-off usage charge"; under "Undoing the latest usage charge change": the cascade of "Undoing the only amount removes the one-off months"; the log lines asserted
- [x] 2.3 Change history Workers test under "Recording a flat's changes": "A one-off usage charge is recorded"
- [x] 2.4 `data-export`: usage charge rows in `month_exceptions` from the loaded exceptions, reworded `data_export_about_month_exceptions` and `data_export_col_rent_or_charge` in fi, sv and en; Workers test under "What the data export contains": "One-off usage charges are included"
- [x] 2.5 `docs/agents/current-state.md` (the server functions, history kinds, export)
- [x] 2.6 `pnpm check:changed`, commit `feat(usage-charges): set and remove a usage charge's one-off month`

## 3. The one-off form and the usage charge pages

- [x] 3.1 Messages in fi, sv and en (the `translate` skill, then the `term-critic` agent on the diff), reusing `month_exception_*` where they fit: the usage charge label, the whole-month line, the per-occupant usual line, *Poikkeavat kuukaudet* empty text, *Lisää poikkeava kuukausi* on the usage charges page, the undo count
- [x] 3.2 `UsageChargeExceptionForm.tsx` and the route `usage-charges/one-off.tsx` per design.md ("The form"), with `from` and `year` in `validateSearch` (for group 4) and a member redirected; `UsageChargeExceptionForm.test.tsx`: the usual amount with the occupants, the difference, filling in an existing one-off, removing with the confirmation naming the usual amount
- [x] 3.3 `UsageChargesPage.tsx`: the *Poikkeavat kuukaudet* card and *Lisää poikkeava kuukausi* for owners; `UsageChargesByMonthPage.tsx`: the one-off mark, usual amount and note; `FlatDetailsPage.tsx`: the one-off mark on the *Käyttömaksut* card; the undo confirmation's count; component tests: "The one-off months of the usage charges", "A one-off month by month", "A one-off usage charge this month on the flat details page", the member seeing no *Lisää poikkeava kuukausi*, the undo count of "Undoing the only amount removes the one-off months"
- [x] 3.4 Playwright, in `e2e/usage-charges.spec.ts` (or the spec that has these describes): under "A one-off usage charge for a month": "A credited water month"; under "Removing a one-off usage charge": "Removing a credited water month"; under "The usage charges page": "The one-off months of the usage charges"; a helper for adding a one-off usage charge in `e2e/support/` if needed, listed in its README; run the edited specs
- [x] 3.5 `docs/agents/current-state.md` (the form, the pages)
- [x] 3.6 `pnpm check:changed`, commit `feat(usage-charges): enter and list one-off months of usage charges`

## 4. One-off months from the income and costs page

- [x] 4.1 `ledger.ts`: `LedgerLink` `charge { key, month, year }` and `usage_charge { id, month, year }` in place of `charges` and `usage_charges`; update `ledger.test.ts` "Each row opens its source"
- [x] 4.2 `ledger.server.ts`: `canSetOneOff` (role owner) on the view; Workers test that a member gets `false`
- [x] 4.3 `LedgerPage.tsx`: an owner's charge and usage charge rows open the one-off routes with `from=ledger` and `year`, a member's the charges and usage charges by month pages; `amounts/one-off.tsx` gets `from` and `year`, and both one-off forms return to the ledger and show the link to the charge's page only with `from=ledger` (design.md, "Opening the forms from the ledger"); messages for the link texts in fi, sv and en; `LedgerPage.test.tsx` for an owner and a member; `ChargeExceptionForm.test.tsx` and `UsageChargeExceptionForm.test.tsx` for the link
- [x] 4.4 `e2e/ledger.spec.ts` under "The income and costs page": "Each row opens its source" as Jussi, "An owner sets a one-off month from the income and costs page", "A one-off charge opens filled in from the income and costs page"; run `pnpm test:e2e e2e/ledger.spec.ts`
- [x] 4.5 `docs/agents/current-state.md` (the ledger's links)
- [x] 4.6 `pnpm check:changed`, commit `feat(ledger): open a row's one-off month form for an owner`

## 5. User guide

- [x] 5.1 With the `generate-user-guides` skill: the usage charges page gets a section on one-off months, and the income and costs page (`tulot-ja-kulut-kuukausittain.mdx`) says that an owner opens a row's one-off month from it, in fi, sv and en; refresh every citation `pnpm guide:check` reports stale (usage-charges, ledger, recurring-amounts, properties, year-summary, data-export, change-history); cite the new requirements; update a capture script only where a screenshot shows a one-off month
- [x] 5.2 `pnpm guide:check`; capture a changed page locally with a fresh `GUIDE_DEMO_TAG` and look at its screenshots; commit `docs(guide): one-off months of usage charges`

## 6. Review and archive

- [ ] 6.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 6.2 Run the `pr-review` skill and fix its findings
- [ ] 6.3 `openspec archive usage-charge-month-exception`, commit `docs(openspec): archive usage-charge-month-exception`
