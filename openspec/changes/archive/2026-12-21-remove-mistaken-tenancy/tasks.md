## 1. Removing whatever the dates, guarded by money

- [x] 1.1 `removeMistaken()` in `tenancy.repository.server.ts` in place of `removeNotStarted()`: one `DELETE` with `ownTenancy`, no rent payment and no deposit return, without the date guard (design 1); its entry in the read-only guard test (`plus/read-only.server.test.ts`)
- [x] 1.2 `removeTenancy()` in `tenancies.server.ts`: the reads and the order of the reasons, the reasons after a missed write (design 2); `tenancy.removed` recorded as today
- [x] 1.3 `lib/reasons.ts`: `tenancy_remove_has_deposit_return` added, `tenancy_already_started` removed, with their messages in three languages (the `translate` skill)
- [x] 1.4 Workers tests (`tenancies.server.test.ts`, describe "Removing a tenancy added by mistake"): "Removing a tenancy whose tenant withdrew", "Removing an earlier tenancy entered wrongly" (its rent periods, occupants and fees gone), "Removing the current tenancy added to the wrong flat", "A tenancy with rent payments can't be removed", "A tenancy with a deposit return can't be removed" (also a return that kept only damage), "A payment recorded meanwhile blocks the removal", "A member can't remove a tenancy"; the test of "A started tenancy can't be removed" goes; the rent-payments test "Removing a tenancy with payments is refused" and the documents test "A lease stays when its tenancy is removed" pass unchanged

## 2. The removal offered for every tenancy

- [x] 2.1 The edit route passes `onRemove` whatever the dates, and today to the dialog (design 3)
- [x] 2.2 `RemoveTenancyDialog`: the tenant and `datesLabel()`, what goes and what stays, and for a started tenancy the note to end a tenancy that really ended; `tenancy_remove_text` with `{dates}` and the new `tenancy_remove_started` in three languages (the `translate` skill)
- [x] 2.3 Component tests for the dialog: the text of a tenancy to come and of a started one, the reason of a refusal shown in the dialog
- [x] 2.4 Playwright (`e2e/tenancies.spec.ts`, describe "Removing a tenancy added by mistake"): rename the describe of "Removing a tenancy whose tenant withdrew"; add "Removing an earlier tenancy entered wrongly", "Removing the current tenancy added to the wrong flat" and "A tenancy with a deposit return can't be removed" (the helpers of `e2e/support/deposits.ts`)
- [x] 2.5 `docs/agents/current-state.md` and CONCEPT.md's Tenancy row

## 3. The user guide

- [x] 3.1 With the `generate-user-guides` skill, in three languages: _Vuokrasuhteen päättyminen_, where the section on removing a tenancy that hasn't started becomes removing one added by mistake; the requirement hashes of every page that cites a changed requirement
- [x] 3.2 `pnpm guide:check`; no capture script changes, so no local capture

## 4. Review and archive

- [x] 4.1 CI is green on the last push
- [x] 4.2 Run the `pr-review` skill and handle its findings
- [x] 4.3 `openspec archive remove-mistaken-tenancy` as the PR's last commit
