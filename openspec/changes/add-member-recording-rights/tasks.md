## 1. Schema, migration and the right's lifecycle in roles

- [x] 1.1 Add `recordingGrantedAt: instant('recording_granted_at')` to `propertyAccess` in `src/server/db/schema.ts`, with a comment on the invariant (set only on a member's row); `pnpm db:generate` and commit the migration; `pnpm db:migrate:local`
- [x] 1.2 `setRoles()` in `ownership.repository.server.ts`: the update to `owner` clears `recording_granted_at`; the update to `member` is limited to rows whose role is `owner` now and clears it (design, decision 2)
- [x] 1.3 Workers tests in `ownership.repository.server.test.ts` (the right set directly in the fixture): "A former owner doesn't keep recording rights" and "Undoing a share ends the right" (roles and column), a member's right surviving a change between two owners, and the invariant (no owner row with the right) after a change, an undo and a first-date correction
- [x] 1.4 Add the table's new column to the flat deletion cascade fixture if `fill` sets columns explicitly; `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/ownership`

## 2. The plan rule for a member with the right

- [x] 2.1 `plan.ts`: rename today's body to `ownerMayRecord()`; `mayRecord()` adds the member branch with aliases of its own (design, decision 3); update the header comment
- [x] 2.2 `standing.ts`: `StandingFlat.recording` and `ownersRecord`, standings `'recorder'` and `'recorderReadOnly'`, `canRecordIn()` (design, decision 4)
- [x] 2.3 `standing.cases.ts`: member cases for each scenario of "Recording on a flat shared with a member" (covered, owner's active flat, owner read-only, member's own Plus, one of two owners, not counted toward the member's limit, no right) with their `scenario` names
- [x] 2.4 `plan.repository.server.ts`: `standing()` reads `recording` and `ownersRecord` for the user's member flats in the same query; the table test's SQL side builds the owner user for each member case (Plus, single active flat, or two counted flats with none kept)
- [x] 2.5 `sharing.repository.server.ts` `recordingAccess()` returns `recording`; `recordingCheck` refuses `sharing_owner_only` only for a member without the right (design, decision 5); tests in `read-only.server.test.ts` for "A member without the right is refused" and the `flat_read_only` refusal of a member whose owners can't record
- [x] 2.6 `pnpm test src/features/plus src/server/db`, `pnpm lint`, `pnpm typecheck`

## 3. Granting and revoking on the server

- [x] 3.1 `sharingRepository.setRecording()` (one guarded `UPDATE … RETURNING`, design, decision 8) and `recording` per person in `listPeople()`
- [x] 3.2 Schema `setRecordingSchema` (`propertyId`, `memberId`, `granted`) in `features/sharing/schemas.ts`; server function `setMemberRecording` in `sharing.server.ts` / `functions.ts` with the refusals `sharing_owner_only` and `recording_rights_member_only` (new `AlertReason` in `src/lib/reasons.ts` with its `reason_…` and `_title` messages in fi, sv, en)
- [x] 3.3 `recordChange()` with `sharing.recording_granted` / `sharing.recording_revoked` (subject: the member's user id): add both to `CHANGE_KINDS` in `change-history/kinds.ts`, `change_sharing_recording_granted` / `_revoked` messages in three languages, `changeLink()` to the Ownership and sharing page
- [x] 3.4 Workers tests in `sharing.server.test.ts`: every scenario of "Granting recording rights to a member" that the server decides (grant, revoke, another owner revokes, a member can't grant, only for members, invited again starts without it) with the log events; "Granting recording rights is recorded" in the change history tests
- [x] 3.5 Workers tests of "What a member with recording rights may do" on the server: an entry, a rent payment and the financing charge treatment saved for a member with the right; ownership change and invitation refused with `sharing_owner_only`
- [x] 3.6 `pnpm test src/features/sharing src/features/change-history`, `pnpm check:traceability`, `pnpm lint`, `pnpm typecheck`

## 4. Views carry the standing; the bottom bar's new entry flats

- [x] 4.1 Each view that carries `role` and `canRecord` (entries, documents, Tenancy, month's payments, rent payments by year, charge amounts, charges by year, usage charges and by month, flat details) carries `recording` from `recordingAccess()` (design, decision 6), with the queries it has
- [x] 4.2 The new entry form's flats (`transactions.server.ts`): flats the user hasn't archived whose standing allows recording; the explanation for only shared flats when every flat is `'member'` or `'recorderReadOnly'`
- [x] 4.3 Workers tests for the views' standing of a member with and without the right, and for the new entry flats ("A member's flat with recording rights is offered")
- [x] 4.4 `pnpm test` on the touched server tests, `pnpm lint`, `pnpm typecheck`

## 5. Pages follow `canRecord`; the member note

- [x] 5.1 Replace `role === 'owner' && canRecord` with `canRecord` in `TransactionsPage`, `DocumentsPage`, `TenancyPage` (and its cards), `RentMonthPage`, `RecurringAmountsPage`, `ChargesPage`, `UsageChargesPage`, `UsageChargesByMonthPage`, `FlatDetailsPage` and `flatActions()`; owner-only actions keep `role`
- [x] 5.2 One member note for a member without the right (`member_no_recording_note`: you can't record on this flat; an owner can give you recording rights), replacing `transactions_member_note`, `documents_member_note`, `tenancy_member_note`, `rent_month_member_note`, `amounts_member_note` and the usage charges' note; the read-only line for `'recorderReadOnly'`; the bottom bar's only-shared text reworded; messages in fi, sv, en with the `translate` skill
- [x] 5.3 Component tests where the pages have them; update the e2e tests that read the old member notes
- [ ] 5.4 (done with group 7, whose switch grants the right; the server function `setMemberRecording` lands there too, since nothing uses it earlier) Playwright `e2e/member-recording.spec.ts` (`test.describe('What a member with recording rights may do')`): the six scenarios, the right granted through the server function or a test helper until the switch lands in group 7 (`e2e/support/sharing.ts` `grantRecording`); "A member's flat with recording rights is offered" and "A member of shared flats only can't add entries" in the new entry spec
- [x] 5.5 `pnpm test:e2e` on the touched specs, `pnpm check:traceability`, `pnpm lint`, `pnpm typecheck`

## 6. The *Vain luku* chip and band for every flat the user can't record on

- [x] 6.1 `PlanChip`: *Vain luku* for `'readOnly'`, `'member'` and `'recorderReadOnly'`, *Plus* for a covered flat the user can record on without Plus of their own; one chip, *Vain luku* first (design, decision 7)
- [x] 6.2 `ReadOnlyBand` takes the reason (`plan`, `noRight`, `owners`) with its texts; `FlatDetailsPage` shows it for those standings; messages in fi, sv, en
- [x] 6.3 Component tests for the chip and the band by standing
- [ ] 6.4 (the two without the right here; the two with it in group 7, which grants it through the switch) Playwright in the Plus spec under "Read-only and covered flats in the app": "A member's flat without the right is marked read-only", "A member with the right sees no read-only chip", "The band for a member without recording rights", "The band when the owners can't record"; the existing scenarios still pass
- [x] 6.5 `pnpm test:e2e` on the Plus spec, `pnpm check:traceability`, `pnpm lint`

## 7. The *Saa kirjata* switch on the Ownership and sharing page

- [ ] 7.1 `SharingPage.tsx`: on each member's row a `Switch` *Saa kirjata* for owners (label with the member's name, 44 px target, busy state, alert on refusal), *Jäsen · saa kirjata* for everyone; messages in fi, sv, en; the term *kirjausoikeus* (recording rights) added to `i18n/terms.json` with the `translate` skill and reviewed by the `term-critic` agent
- [ ] 7.2 Component test in `SharingPage.test.tsx` (switch for owners only, the mark for everyone)
- [ ] 7.3 Playwright `test.describe('Granting recording rights to a member')` in the sharing spec: grant, revoke, another owner revokes, a member sees the right but no switch; `grantRecording` in `e2e/support/sharing.ts` goes through the switch now
- [ ] 7.4 `pnpm test:e2e e2e/sharing.spec.ts e2e/member-recording.spec.ts`, `pnpm check:traceability`, `pnpm lint`

## 8. Reminders and the data export

- [ ] 8.1 `reminderRepository.recipients()` selects owners and members with the right and returns `recording`; `due.ts` treats a recipient with the right as an owner for the flat's reminders, the tax season reminder unchanged; Workers and unit tests for "A member with recording rights gets the reminders" and the changed first scenario
- [ ] 8.2 The export's access rows carry the right; the role reads *Jäsen, saa kirjata* (`data_export_role_member_recording` in three languages); unit test of the CSV and Playwright "A member's recording rights are in the export" in the data export spec
- [ ] 8.3 `pnpm test src/features/reminders src/features/data-export`, `pnpm test:e2e e2e/data-export.spec.ts`, `pnpm check:traceability`

## 9. Terms, privacy notice and docs

- [ ] 9.1 The processor bullet in `features/privacy/content/terms.{fi,sv,en}.ts`; `TERMS_VERSION` 3 and `TERMS_DATE`; the recording right in the data list of `privacy.{fi,sv,en}.ts` and `PRIVACY_DATE`; the structure test of the three languages passes
- [ ] 9.2 Playwright "The terms state the members' recording rights" and "The privacy notice names the recording rights" in the privacy spec
- [ ] 9.3 `docs/privacy/record-of-processing.md`: the new column, who sees it, how long it is kept
- [ ] 9.4 CONCEPT.md §4.4 (a 0 % share with recording rights) and §4.6 (whose plan counts), CLAUDE.md "Current state" (the right, `ownerMayRecord`, the standings), `openspec/config.yaml` if it names the rule
- [ ] 9.5 `pnpm test src/features/privacy`, `pnpm test:e2e e2e/privacy.spec.ts`, `pnpm lint`

## 10. User guide

- [ ] 10.1 With the `generate-user-guides` skill: the sharing page (granting and revoking *Saa kirjata*, what a member with the right may do, how it ends) and the Plus page (the *Vain luku* chip on members' flats, whose plan counts) in fi, sv and en, citing the changed and added requirements with `pnpm guide:hash`; capture scripts for the switch and the member's band
- [ ] 10.2 `pnpm guide:check`; `pnpm guide:capture` with a fresh `GUIDE_DEMO_TAG` (the terms changed) and `GUIDE_STRICT=1 pnpm guide:build`

## 11. Full checks, review and archive

- [ ] 11.1 `pnpm test`, `pnpm test:e2e`, `pnpm check:traceability`, `pnpm knip` all pass
- [ ] 11.2 Review with the `pr-review` skill and fix its findings
- [ ] 11.3 `openspec archive add-member-recording-rights` as the PR's last commit
