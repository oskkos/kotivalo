## 1. The payment date defaults to the due date

- [x] 1.1 Add `defaultPaidOn(dueDate, today)` in `features/rent-payments/` (the earlier of the two) with unit tests for a past month, a month before its due date, rent paid in advance and a tenancy's first month
- [x] 1.2 Give `RecordPaymentDialog` the month's due date (`rentDueDate()`) from its callers, the details page's rent card and the month's payments page, and default the date with `defaultPaidOn()`
- [x] 1.3 Component tests for the "Recording a rent payment" scenarios on the default date; update the tests and e2e specs that save without changing the date and expected today's date
- [x] 1.4 Update `docs/agents/current-state.md` (rent payments) and run `pnpm check:changed`

## 2. "Owned since" is required and starts empty

- [x] 2.1 Make `newPropertyInput.ownedSince` required (`date_invalid` when empty) and start the field empty in `routes/_authed/properties/new.tsx`; the server's create takes an `IsoDate`
- [x] 2.2 Unit and component tests for "A flat without "Owned since" is not saved", ""Owned since" starts empty" and "A flat bought today"
- [x] 2.3 Make the e2e helper `fillInFlat` fill in `1.1.2020` in the test's locale format when the test gives no `ownedSince`, and note it in `e2e/support/README.md`; check the guide's demo setup, which uses the same helpers
- [x] 2.4 Update `docs/agents/current-state.md` (properties) and run `pnpm check:changed`

## 3. Land on the flat, with the charges prompt

- [x] 3.1 Navigate to `/properties/$propertyId` with the created id after saving a new flat; `addFlat` in `e2e/support/flats.ts` waits for the details page and then opens `/`, so its callers stay on the list
- [x] 3.2 Add `neverHadCharges()` beside `amountRows()` with unit tests (no periods, a future maintenance charge, a financing charge alone, a usage charge alone)
- [x] 3.3 Show the prompt in `Amounts` on `FlatDetailsPage.tsx` for `plan.canRecord` when `neverHadCharges()`: the vacant box's dashed card, one line and *Lisää vastikkeet* to the charge amounts page, no rows, no *Vastikkeet kuukausittain*, no header *Muuta*
- [x] 3.4 Finnish messages `amounts_prompt_text` and `amounts_prompt_add`, and Swedish and English with the `translate` skill (term bank: *vastike*, *lomake 7H*)
- [x] 3.5 Component tests for "A prompt to add a flat's charges" (member without recording rights, read-only flat) and Playwright tests for "Adding a flat opens its details page", "Every new flat opens its details page", "A new flat prompts for its charges", "The prompt opens the charge amounts page" and "A charge set ends the prompt", with the axe scan on the prompt
- [x] 3.6 Update `docs/agents/current-state.md` (properties) and run `pnpm check:changed`; run the Playwright specs this group adds or edits

## 4. Pointing to the charges after a new tenant

- [ ] 4.1 Add `neverHadCharges` to the Tenancy page's view (`getTenancyPage`), from the flat's charge periods, with a Workers test (none, a maintenance charge, a financing charge)
- [ ] 4.2 Navigate from `tenancy/new.tsx` with `state: { tenantAdded: true }`; the Tenancy page shows `ChargesNextCard.tsx` when the state is set and `neverHadCharges`, then clears the state with `replace`
- [ ] 4.3 Finnish messages `tenancy_charges_next_title`, `tenancy_charges_next_text`, `tenancy_charges_next_amounts` and `tenancy_charges_next_usage`, and Swedish and English with the `translate` skill
- [ ] 4.4 Playwright tests for every scenario of "Pointing to the charges after adding a tenant", with the axe scan on the card
- [ ] 4.5 Update `docs/agents/current-state.md` (tenancies) and run `pnpm check:changed`; run the Playwright specs this group adds or edits

## 5. The funnel script

- [ ] 5.1 `scripts/funnel/query.ts` with `FUNNEL_SQL` (decision 6), and the Workers project's `include` in `vitest.config.ts` widened to `scripts/**/*.server.test.ts`
- [ ] 5.2 `scripts/funnel/query.server.test.ts`: the scenarios of "Counting how far new accounts get" and "The funnel holds no personal data" against a migrated local D1
- [ ] 5.3 `scripts/funnel/table.ts` (`formatFunnel`, `funnelCommand`) with unit tests for "The command reads production" and "The table with percentages"; `scripts/funnel.ts` runs Wrangler with `execFileSync` and fails without a table on an error, with a test for "A failed run prints no table"
- [ ] 5.4 The `funnel` package script, `scripts/funnel.ts` as an entry in `knip.json`, a README section "Reading the funnel" (how to run it, a D1-read token, what the numbers show and don't), and the command in CLAUDE.md
- [ ] 5.5 Run `pnpm check:changed`

## 6. The user guide

- [ ] 6.1 With the `generate-user-guides` skill, update in Finnish, Swedish and English: `aloitus.mdx` (from the empty list to the first flat's page), `asunnot.mdx` (adding a flat lands on its page, "Owned since" is required, the charges prompt), `omistusosuudet.mdx` ("Owned since"), `vuokralainen.mdx` (the card after the first tenant), `vastikkeet.mdx` (the prompt, and a flat without charges) and `vuokranmaksut.mdx` (the default date); refresh the cited hashes with `pnpm guide:hash`
- [ ] 6.2 Update the capture scripts whose steps change (`asunnot`, `vuokralainen`, `vuokranmaksut`), and capture those pages locally with a fresh `GUIDE_DEMO_TAG`
- [ ] 6.3 List the `funnel` requirements in `docs/guide/not-in-guide.json` (an operator's script, not something a user sees) and pass `pnpm guide:check`

## 7. Review and archive

- [ ] 7.1 After the last group is pushed and CI is green, run the `pr-review` skill and settle its findings
- [ ] 7.2 `openspec archive next-step-after-adding-flat` as the PR's last commit
