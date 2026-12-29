## 1. A contract not made in the data model

- [x] 1.1 `src/server/db/schema.ts`: `contractPending: integer('contract_pending', { mode: 'boolean' }).notNull().default(false)` on `tenancies`, with a comment that `contract_made` then holds a placeholder no one is shown (design.md, decision 1). `pnpm db:generate`, and commit the migration: a single `ALTER TABLE … ADD`
- [x] 1.2 `tenancy.repository.server.ts`:
  - reads map `(contract_made, contract_pending)` to `contractMade: IsoDate | null`
  - `createWithRent`'s insert-select and the update write the flag and, for `null`, today in Finland as the placeholder
  - a new `markContractMade(tenancyId, propertyId, date, now)`: the guarded `UPDATE … WHERE contract_pending = 1 RETURNING id` (decision 5)
- [x] 1.3 `Tenancy`, `NoticeTenancy`, the rules' input and the export's data: `contractMade: IsoDate | null` (decision 2)
  - `notice.ts`: a contract not made counts as newer
  - `rules.ts`: the future check applies only to a date
  - every reader that the type change shows handles `null`
- [x] 1.4 `schemas.ts`: `contractState` in `tenancyFields`, transformed to `contractMade: IsoDate | null` (decision 3); `createTenancy` and `updateTenancy` pass it through
- [x] 1.5 Readers:
  - `TenancyCards.tsx`'s row reads *Ei vielä* (`tenancy_contract_not_made_value`)
  - `ending.tsx`'s landlord hint uses `tenancy_end_hint_landlord_not_made` for `null`
  - the data export writes an empty *Sopimus tehty*
- [x] 1.6 Messages:
  - in `fi.json`: `tenancy_contract_not_made_value` "Ei vielä" and `tenancy_end_hint_landlord_not_made`
  - `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the message diff
- [x] 1.7 Tests:
  - unit, in `notice.test.ts`: "Landlord's notice under a contract not made"
  - unit, in `rules.test.ts` and `schemas.test.ts`, under "Tenancy dates and details": "A contract not made needs no date" and "A started tenancy can have its contract not made", with the schema's transform
  - Workers: the repository's mapping and placeholder, and "A tenancy from before keeps its date" (a row inserted without the column, as the previous schema did)
  - Workers, in `tenancies.server.test.ts`: the two scenarios above through `createTenancy`, and a correction to not made
  - Workers, in `export.server.test.ts`: "A contract not made has no date in the export"
  - component, in `EndTenancyForm.test.tsx`: "The ending form's hint for a contract not made"
- [x] 1.8 Docs:
  - `CONCEPT.md`: §4.2's line on *Contract made* (a contract not made counts as newer) and the `tenancies` row of the data model (`contract_pending`)
  - `docs/agents/current-state.md`: the column, the placeholder and the domain's `null`
- [x] 1.9 `pnpm check:changed`, then commit `feat(tenancies): store a tenancy whose contract is not made yet`

## 2. Marking a contract made on the server

- [x] 2.1 `tenancies.server.ts`: `markContractMade(deps, propertyId, tenancyId, date)` behind `recordOnFlat`, with the same recording check as `updateTenancy`:
  - refuses a future date (`tenancy_contract_made_in_future`)
  - runs the repository's guarded update
  - explains a miss with `tenancy_not_found` or `tenancy_contract_already_made`
  - calls `recordChange(deps, 'tenancy.contract_made', …)` (decision 5)
- [x] 2.2 `functions.ts`: the POST server function `markContractMade` with its Zod input in `schemas.ts`
- [x] 2.3 `src/lib/reasons.ts`: `tenancy_contract_already_made` as an `AlertReason`, with its messages (`reason_…` and `reason_…_title`) in fi, and sv and en with the `translate` skill
- [x] 2.4 The change history (decision 8): the kind `tenancy.contract_made` read as *Sopimus merkitty tehdyksi* with the tenancy as its record, and its label in `muutokset.csv`; messages in fi, and sv and en with the `translate` skill
- [x] 2.5 Workers tests, in `tenancies.server.test.ts`, under "Marking a tenancy's contract made":
  - the mark, with the stored date
  - "The contract can't be marked made in the future"
  - "A contract already made can't be marked again"
  - the member's refusal (server half of "A member can't mark a contract made")
  - "Marking is logged" with `createCaptureLogger()`
- [x] 2.6 Workers test, in the change history's tests: "Marking a contract made is recorded", with how it reads
- [x] 2.7 `term-critic` review of the message diff of 2.3 and 2.4; `pnpm check:changed`, then commit `feat(tenancies): mark a tenancy's contract made`

## 3. The choice on the tenant forms

- [x] 3.1 `TenancyForm.tsx` (decision 4):
  - the `ChoiceField` *Onko sopimus tehty?* (`contractState`) above *Sopimus tehty*, following the start with `stateEditedRef` until chosen when adding, showing the tenancy's state when correcting
  - *Sopimus tehty* and its hint hidden under *Ei vielä*
  - the *Vuokrasopimus* section rendered and sent only under *On tehty*
  - the ending section's `entered` with `contractMade: null` under *Ei vielä*
- [x] 3.2 `features/tenancies/store-lease.tsx` (not `lease.ts`: the layers let only UI files call a server function): move `storeLease` out of `TenancyForm.tsx` into a shared helper that sends `addDocument` with the lease's name and date (decision 5); the form uses it
- [x] 3.3 Messages:
  - in `fi.json`: `tenancy_form_contract_state` "Onko sopimus tehty?", `tenancy_form_contract_not_made` "Ei vielä" and `tenancy_form_contract_made` "On tehty"
  - `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the message diff
- [x] 3.4 `e2e/support/tenancies.ts`: `addTenant` selects *On tehty* before filling `contractMade` when one is given; update `e2e/support/README.md`. Read the existing specs that add a tenant with a start after today and no `contractMade`, and change any assertion on *Sopimus tehty*
- [x] 3.5 Component tests in `TenancyForm.test.tsx`:
  - under "Adding a tenant": "Contract made defaults to the start date", "A coming tenancy defaults to a contract not made", "Today's start defaults to a contract made" and "The owner's choice stays when the start changes"
  - under "Attaching the lease on the new tenant form": "No lease section for a contract not made" and "A lease chosen before Ei vielä is not stored"
  - under "Correcting a tenancy": "The correction form shows the contract not made"
- [x] 3.6 Playwright in `e2e/tenancies.spec.ts`:
  - "Adding a tenant before the contract is made", asserting the row *Ei vielä*; the chip comes in group 4, so it is asserted there
  - "Undoing a contract marked made by mistake", starting from a tenancy added with *On tehty* and corrected to *Ei vielä*
- [x] 3.7 Docs: `CONCEPT.md` §3, the *New tenant* row (the choice); `docs/agents/current-state.md` (the choice and its defaults)
- [x] 3.8 Run `e2e/tenancies.spec.ts` and `e2e/documents.spec.ts` locally, then `pnpm check:changed`, then commit `feat(tenancies): ask whether the contract is made on the tenant forms`

## 4. Showing a contract not made and marking it made

- [ ] 4.1 `TenancyCards.tsx` (decision 6):
  - the chip *Sopimus tekemättä* beside the current tenancy's status
  - the same chip on the other tenancies' rows
  - the action slot for the mark under the current card's rows
- [ ] 4.2 `ContractMadeDialog.tsx` (decision 5):
  - the date, today by default
  - the warning and `FileField`
  - *Merkitse tehdyksi* and *Peru*
  - `prepareUpload()` first, then `markContractMade`, then the shared lease helper
  - reasons under the date and the file, or as an alert
- [ ] 4.3 `tenancy-actions.tsx`: the `contractMade` action and its dialog. The Tenancy page and the page of another tenancy hold a lease that wasn't saved in their state and show `LeaseNotSavedAlert` with the marked-contract variant
- [ ] 4.4 The flats list: `CardTenancyStatus.contractPending` in `listTenancyStatuses`, and the chip in `FlatStatusChip.tsx`
- [ ] 4.5 Messages:
  - in `fi.json`: `tenancy_contract_not_made` "Sopimus tekemättä", `tenancy_contract_mark` "Merkitse sopimus tehdyksi", `tenancy_contract_mark_save` "Merkitse tehdyksi", `tenancy_contract_marked_lease_not_saved_title` and `tenancy_contract_marked_lease_not_saved`
  - `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the message diff
  - if the chip's tint is new on a surface, its text pair goes in `theme.test.ts`
- [ ] 4.6 Component tests:
  - `TenancyCards.test.tsx`: "A coming tenancy's contract not made is shown in the list", "A contract made shows its date" and "A contract made has no mark"
  - `FlatStatusChip.test.tsx`: "The card shows a contract not made" and "A next tenancy's contract not made isn't on a let flat's card" (the latter with `listTenancyStatuses` in a Workers test)
  - the dialog's test: "A file that can't be used stops the mark" and "The mark stays when the lease isn't stored" (with `storage_quota_full`)
- [ ] 4.7 Playwright:
  - in `e2e/tenancies.spec.ts`, under "Marking a tenancy's contract made": "Marking the contract made", "Marking the contract made with the signed lease" and "A member can't mark a contract made"
  - the chip in "Adding a tenant before the contract is made"
  - in the flats list's spec, under "Listing flats": "The card shows a contract not made"
  - the full quota can't be reached in a browser, so its scenario is covered in Vitest (4.6)
- [ ] 4.8 Docs: `docs/agents/current-state.md` (the chip, the dialog, the action and the flats list's status)
- [ ] 4.9 Run the Playwright specs this group edits locally, then `pnpm check:changed`, then commit `feat(tenancies): show a contract not made and mark it made`

## 5. The attention item

- [ ] 5.1 `features/attention/items.ts`: the kind `contract_not_made` after `tenancy_ending`, its pure rule, and `dateOf` by the start (decision 7). `AttentionTenancy` and the list's query get `contractMade`
- [ ] 5.2 `labels.ts` and the list's link to the Tenancy page; messages in fi (*Sopimus tekemättä* with the tenant and the start), and sv and en with the `translate` skill, then a `term-critic` review
- [ ] 5.3 Unit tests in `items.test.ts`, under "A contract not made needs attention": "The day after the start", "A contract marked made has no item", "An ended tenancy has no contract item" and "Contract items are ordered by their start"; and the order of kinds under "What needs attention"
- [ ] 5.4 Playwright in the attention spec: "The day after the start", with a tenancy added with *Ei vielä* starting before today, whose item opens the Tenancy page
- [ ] 5.5 Docs: `docs/agents/current-state.md` (the new kind)
- [ ] 5.6 Run the attention spec locally, then `pnpm check:changed`, then commit `feat(attention): a contract not made needs attention`

## 6. The user guide

- [ ] 6.1 With the `generate-user-guides` skill:
  - `vuokralainen.mdx` and its `sv/` and `en/` pages: the choice *Onko sopimus tehty?*, *Sopimus tekemättä*, *Merkitse sopimus tehdyksi* with the lease, and undoing it with *Muokkaa*; new hashes of "Adding a tenant", "The tenancy page" and "Correcting a tenancy", and a citation of "Marking a tenancy's contract made"
  - `asunnot.mdx` and its pages: the card's chip and the attention item
  - `vuokrasuhteen-paattyminen.mdx` and its pages: the notice rule for a contract not made
  - `dokumentit.mdx` and its pages: the lease attached when marking the contract made
- [ ] 6.2 List "Existing tenancies have their contract made" and "A contract not made in the data export" in `docs/guide/not-in-guide.json` with their reasons, unless a page cites them
- [ ] 6.3 Run `pnpm guide:check`. Capture a page only if its capture script changed, with a fresh `GUIDE_DEMO_TAG`
- [ ] 6.4 Commit `docs(guide): a tenancy whose contract is not made yet`

## 7. Review and archive

- [ ] 7.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [ ] 7.2 Before archiving, read `pnpm check:traceability`'s report for this change: it lists the change's missing scenario tests only as pending
- [ ] 7.3 Run the `pr-review` skill and handle its findings
- [ ] 7.4 `openspec archive add-contract-not-yet-made` as the PR's last commit, `docs(openspec): archive add-contract-not-yet-made`
