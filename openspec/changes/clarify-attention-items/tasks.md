## 1. Setting a treatment from before the first period

- [x] 1.1 `src/server/db/periods.ts`: `periodStartEarlier(db, sequence, { value, from, firstStart })`. With the first period's value it moves that period's start to `from`; with another value it inserts a period from `from` to `dayBefore(firstStart)`. Each statement is guarded by the recording check, the first row still starting at `firstStart`, and no row starting before it (design.md, decision 2). Tests in `periods.server.test.ts`: both cases, a later period untouched, and a stale `firstStart` applying nothing
- [x] 1.2 `recurring-amount.repository.server.ts`: `setTreatmentBefore(write)` over the treatment's sequence, with repository tests
- [x] 1.3 `setFinancingTreatment`: a date before the first period's start is checked for the month start and the ownership only, and goes to `setTreatmentBefore`. Every other date works as now (decision 3). It is recorded as `financing_treatment.set` with `corrected: false`
- [x] 1.4 Workers tests in `recurring-amounts.server.test.ts`: "The same treatment from before the first period", "The other treatment from before the first period", "A date between two treatment periods is refused", and that a date before the ownership is still refused
- [x] 1.5 Playwright in `e2e/recurring-amounts.spec.ts`, under "The financing charge treatment": on the treatment form, a date before the first period is saved, and the history shows it
- [x] 1.6 With the `generate-user-guides` skill: in `vastikkeet.mdx` and its `sv/` and `en/` pages, that the treatment can be set to start before the first one, and the new hash of "The financing charge treatment"; then `pnpm guide:check`
- [x] 1.7 `docs/agents/current-state.md`: `periodStartEarlier` and the treatment's date rule
- [x] 1.8 Run `e2e/recurring-amounts.spec.ts` locally, then `pnpm check:changed`, then commit `feat(recurring-amounts): set the treatment for the months before the first one`

## 2. Clearer items in the list of what needs attention

- [x] 2.1 `items.ts`: the `treatment_not_set` item carries `months`, oldest first, and `attentionPath()` opens the treatment page with `?from=` the first of them (decision 4). Update `items.test.ts`: "A financing charge without a treatment", "A treatment set later than the financing charge" and "The treatment set for the earlier months"
- [x] 2.2 `labels.ts`: the treatment item's line is the runs of its months, each with `formatMonthRange()`, joined with `formatList()`, and the line about form 7H stays for the charges item. Component test in `AttentionList.test.tsx`
- [x] 2.3 Messages:
  - `attention_rent_title` "Vuokraa puuttuu" and `attention_charges_missing` "Vastikkeita ei ole lisätty" in `fi.json`
  - `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the message diff (decision 5)
- [x] 2.4 Playwright in `e2e/attention.spec.ts`:
  - The rent and charges titles in the existing tests of "Unpaid rent needs attention", "Missing flat details need attention" and "Grouping what needs attention"
  - A test for "A treatment set later than the financing charge" that opens the form with the start date filled in, saves it and sees the item go
- [x] 2.5 With the `generate-user-guides` skill: the item texts in `asunnot.mdx` and its `sv/` and `en/` pages, and the new hashes of the three `attention` requirements. Then `pnpm guide:check`; capture `asunnot` only if its capture script changes
- [x] 2.6 `docs/agents/current-state.md`: the treatment item's months and link
- [x] 2.7 Run `e2e/attention.spec.ts` locally, then `pnpm check:changed`, then commit `fix(attention): say what is missing in the rent, charges and treatment items`

## 3. Review and archive

- [x] 3.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [x] 3.2 Before archiving, read `pnpm check:traceability`'s report for this change: it lists the change's missing scenario tests only as pending
- [x] 3.3 Run the `pr-review` skill and handle its findings
- [x] 3.4 From the review, agreed with the user on 2026-12-28:
  - The treatment form's own reason, `treatment_date_between_changes`
  - Months before the ownership don't count in the treatment item
  - A run of two months written as a range
  - The rent item's title in Swedish and English: "Obetald hyra", "Rent outstanding"
- [x] 3.5 `openspec archive clarify-attention-items` as the PR's last commit, `docs(openspec): archive clarify-attention-items`
