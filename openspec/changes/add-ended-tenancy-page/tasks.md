## 1. One set of cards for a tenancy (no change in behaviour)

- [x] 1.1 `TenancyCards.tsx`: the details, occupants, rent, fees, deposit and lease cards out of `TenancyPage.tsx`, with a slot for the rent invoice card (design 2)
- [x] 1.2 `tenancy-actions.tsx`: the links and dialogs (occupants, undoing occupants and rent) out of `tenancy/index.tsx`
- [x] 1.3 `TenancyPage.test.tsx` and `e2e/tenancies.spec.ts` pass unchanged

## 2. The values of the last rent day

- [x] 2.1 `shownDay(tenancy, today)` in `status.ts`, used by `RentCard`, `OccupantsCard`, `FeesCard`, `TenancyRentForm` and `RentExceptionForm` (design 3); unit tests for before the start, running, the last day and after it
- [x] 2.2 `FeesCard`, `OccupantsCard` and `RentCard`: no upcoming change after the last day; the total's and the one-off month's words for an ended tenancy
- [x] 2.3 The messages in Finnish, then Swedish and English with the `translate` skill
- [x] 2.4 Vitest (describe "The page of another tenancy"): "The values of the last rent day", "A last month that is not full"

## 3. The page of another tenancy

- [x] 3.1 `getTenancyPage()` in `tenancies.server.ts` and `functions.ts`: the tenancy, its leases and whether it is the current one (design 4); Workers tests for an owner, a member, a user without access and another flat's tenancy
- [x] 3.2 `tenancyPageLink()` with unit tests (design 1)
- [x] 3.3 The route `$tenancyId/index.tsx` with `TenancyCards` and the actions, the redirect for the current tenancy, the back link, the not-found view and the note of a read-only flat
- [x] 3.4 The deposit card's status and return link for an ended tenancy
- [x] 3.5 The rows under *Muut vuokrasuhteet* open the page for everyone with access; `edit`, `rent`, `one-off`, `deposit` and `fees/*` return through `tenancyPageLink()`
- [x] 3.6 Messages in three languages with the `translate` skill
- [x] 3.7 Playwright (`e2e/tenancies.spec.ts`, describe "The page of another tenancy"): "Opening an ended tenancy from the list", "Adding a water fee to an ended tenancy", "Undoing a fee of an ended tenancy", "A one-off rent form of an ended tenancy", "A coming tenancy has its page", "The current tenancy's address leads to the Tenancy page", "A member sees an ended tenancy but can't change it", "A user without access can't open a tenancy"; update "Correcting an earlier tenancy from the list", "Changing an earlier tenancy's rent from its correction form" and the member's scenario of the Tenancy page
- [x] 3.8 Playwright (`e2e/deposits.spec.ts`): "The deposit card of an ended tenancy"; update "Opening the return from the correction form" and the tests that land on the Tenancy page after a return; helpers in `e2e/support/` and their `README.md`
- [x] 3.9 `docs/agents/current-state.md` and CONCEPT.md's screens describe the page

## 4. The ways to the page from elsewhere

- [x] 4.1 *Aiemmat vuokrasuhteet* in the vacancy note of `FlatDetailsPage.tsx`, with its message in three languages; Playwright (`e2e/flat-details.spec.ts`): "The earlier tenancies of a vacant flat", "A flat that has had no tenancy"
- [x] 4.2 The lease card's add link and the document form's return to the tenancy's page; Playwright (`e2e/documents.spec.ts`): "The lease of an ended tenancy"
- [x] 4.3 The month's payments page links to the month's tenancy; Playwright (`e2e/rent-payments.spec.ts`): "The link to an ended tenancy"
- [x] 4.4 `changeLink()` opens the change's tenancy; `view.test.ts`; Playwright (`e2e/change-history.spec.ts`): "A change of an ended tenancy opens its page"
- [x] 4.5 An ended tenancy's page in the axe check "The tenancy pages pass axe" (`e2e/accessibility.spec.ts`); check the test's duration against its 30 s limit

## 5. Correcting an ending

- [x] 5.1 `correctEnding()` in the repository, one guarded `UPDATE`, with Workers tests for each guard (design 5)
- [x] 5.2 `correctTenancyEnding()` with the checks shared with `endTenancy`, its server function and schema, and the log event `tenancy.ending_corrected` through `recordChange`
- [x] 5.3 The change kind in `kinds.ts` and `texts.ts`; Workers test "A corrected ending is recorded"
- [x] 5.4 Workers tests (describe "Correcting an ending"): "A corrected ending can't overlap the next tenancy", "A correction follows the landlord's notice period", "A month with payments stays inside a corrected ending", "A fee change stays inside a corrected ending", "A corrected ending stays before the deposit return", "A tenancy without an ending has nothing to correct", "A member can't correct an ending"
- [x] 5.5 `EndTenancyForm`'s editing mode, the route `$tenancyId/ending.tsx`, and *Muokkaa päättymistä* on both pages (design 6)
- [x] 5.6 Messages in three languages with the `translate` skill, also the reworded reasons `tenancy_already_ended` and `tenancy_not_ending`
- [x] 5.7 Playwright (`e2e/tenancies.spec.ts`): "Correcting the last rent day of an ended tenancy", "Correcting who gave notice", "Correcting an ending before the last rent day", "A corrected ending makes the tenancy current again"
- [x] 5.8 `docs/agents/current-state.md` and CONCEPT.md's End tenancy screen

## 6. Paid months a fee reopens

- [ ] 6.1 `withFeeAmount()` in `fees.ts` and `paidMonthsReopened()` in `features/rent-payments/`, with unit tests: a new fee, a new period, a corrected period, a partial month, a one-off rent, an overpaid month, an ended fee (design 7)
- [ ] 6.2 The months' paid sums of a tenancy: the repository read and a server function for everyone with access, with Workers tests
- [ ] 6.3 The notice in `TenantFeeForm` for adding and changing, from both fee routes; messages in three languages with the `translate` skill
- [ ] 6.4 Playwright (`e2e/tenancies.spec.ts`): "A fee that reopens paid months", "A fee that reopens no paid month", "A raised fee reopens paid months"
- [ ] 6.5 `docs/agents/current-state.md`

## 7. The user guide

- [ ] 7.1 With the `generate-user-guides` skill, in three languages: _Vuokralainen_ (another tenancy's page, adding a fee afterwards and the paid months), _Vuokrasuhteen päättyminen_ (correcting an ending), _Asunnot_ (the link from a vacant flat), _Vakuus_ (the return from the tenancy's page); the requirement hashes of every page that cites a changed requirement
- [ ] 7.2 Capture the touched pages with a fresh `GUIDE_DEMO_TAG`, look at the shots, and run `pnpm guide:check`

## 8. Review and archive

- [ ] 8.1 The full `pnpm test`, `pnpm check:traceability`, `pnpm knip` and `pnpm guide:check` pass locally, and CI is green on the last push
- [ ] 8.2 Run the `pr-review` skill and handle its findings
- [ ] 8.3 `openspec archive add-ended-tenancy-page` as the PR's last commit
