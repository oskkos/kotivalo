## 1. Tables, migration and the Plus status

- [x] 1.1 `src/server/db/schema.ts`:
  - `plusSubscriptions` (`plus_subscriptions`): `user_id` as the primary key referencing `user` with `ON DELETE CASCADE`, `source` as a text enum `['manual']`, `granted_at` as `instant()`
  - `propertyAccess.keptActiveAt` (`kept_active_at`, `instant()`, nullable), with a doc comment on when it is set (design.md, decision 3)
- [x] 1.2 Run `pnpm db:generate`. Append `UPDATE property_access SET kept_active_at = created_at WHERE role = 'owner';` to the generated migration before committing it. Check that the migration only adds a table and a column, plus that update.
- [x] 1.3 `schema.server.test.ts`: the new table and column exist. A Workers test imports the migration file with Vite's `?raw`, runs its `UPDATE` statement on owner and member rows inserted with a null `kept_active_at`, and checks owner rows get `created_at` and member rows stay null.
- [x] 1.4 Account deletion: `anonymiseStatements` deletes the user's `plus_subscriptions` row. Workers test `Holding Kotivalo Plus` / `Deleting the account ends Plus`.
- [x] 1.5 `src/test/plus.ts`: `grantPlus(db, userId)` and `removePlus(db, userId)` for Workers tests.
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` on the schema and account deletion test files.

## 2. Terms in the term bank

- [x] 2.1 With the `translate` skill, add to `i18n/terms.json`, each with sv and en researched, sources, statuses and `match` patterns:
  - `freeTier`: fi _ilmaisversio_
  - `readOnly`: fi _vain luku_, for a flat
  - `activeFlat`: fi _aktiivinen asunto_
  - `storageQuota`: fi _tallennustila_, if the bank doesn't have it yet
- [x] 2.2 Add `Kotivalo Plus` to `UNTRANSLATED` in `eslint.config.js`. It is a product name in every language.
- [x] 2.3 Have the `term-critic` agent review the term bank diff, and fix its findings.
- [x] 2.4 Run `pnpm test scripts/terms` and `pnpm terms:report`.

## 3. The rule: standing, guard and repository

- [x] 3.1 `src/lib/free-tier.ts`: `FREE_FLAT_LIMIT = 1` (in `lib/`, because the server core may not import a feature).
- [x] 3.2 `features/plus/standing.ts`: the pure `planStanding({ hasPlus, flats: { id, role, archived, covered, kept }[] })`, returning each flat's standing (`plus`, `covered`, `active`, `readOnly`, `member`, `archivedReadOnly`), `mustChoose`, `counted` and `limit`, per design.md decision 3.
- [x] 3.3 `features/plus/standing.cases.ts`: one table of named cases, each with its expected result:
  - Plus
  - covered by another holder
  - 0 % member
  - archived with and without Plus
  - at the limit unkept
  - one kept of three
  - none kept
  - two kept
  - a covered flat beside an active one
- [x] 3.4 `standing.test.ts` runs every case, under the describes `Flats covered by Plus`, `The free tier's flat limit` and `Flats over the free tier's limit`, with their scenario names where a case is a scenario.
- [x] 3.5 `src/server/db/plan.ts`: `hasPlus`, `covered`, `counted`, `mayRecord(db, actorId, propertyId)`, and `withinFreeLimit(db, userId)` for adding and restoring. Each is a Drizzle condition with no SQLite-only functions, with a header comment like `periods.ts`.
- [x] 3.6 `features/plus/plan.repository.server.ts`:
  - `hasPlus(userId)`
  - `standing(userId)`: a fixed two queries feeding `planStanding()`
  - `canRecord(userId, propertyId)`: selects `mayRecord`
- [x] 3.7 Workers tests in `plan.repository.server.test.ts`:
  - every case of `standing.cases.ts` through `mayRecord` and through `standing()`, the same answers as the pure function
  - the `Holding Kotivalo Plus` scenarios (granted, without a grant, removed)
  - the coverage scenarios of `Flats covered by Plus`, the holder's share dropping to 0 % recorded through the ownership repository
  - the `Flats over the free tier's limit` scenarios: Plus ends with three flats; a share in a second flat; a co-owner's Plus ending; at the limit no choice; two kept
- [x] 3.8 Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` on the new test files.

## 4. Granting Plus by hand and in tests

- [x] 4.1 `platform/test-inbox.server.ts`: `testPlusResponse(request)` for `POST /api/test/plus?email=…&plus=true|false`. It grants or removes the row, and answers 404 unless `EMAIL_TRANSPORT` is `capture`. Route file `src/routes/api/test/plus.ts`, like `terms-version.ts`.
- [x] 4.2 Workers tests: it grants and removes Plus while capturing, and answers 404 with the `resend` transport.
- [x] 4.3 `e2e/support/plus.ts`: `setPlus(request, email, plus = true)`.
- [x] 4.4 README: the section "Granting Plus by hand", with the `wrangler d1 execute kotivalo --env production --remote --command …` statements that grant Plus by email address and remove it.
- [x] 4.5 CLAUDE.md: the test hook, and `plus.ts` among the e2e helpers.
- [x] 4.6 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the test inbox tests.

## 5. Storage quota by plan

- [x] 5.1 `server/files/quota.ts`: `FREE_STORAGE_BYTES` (100 MiB) and `PLUS_STORAGE_BYTES` (5 GiB). Remove `STORAGE_QUOTA` and the file count.
- [x] 5.2 `src/server/db/storage-usage.ts`, rewritten per design.md decision 6:
  - `usageOf(db, userId)`: covered flats' files for a Plus holder, plus the user's own uploads on uncovered flats, each file once
  - `fitsStorageQuota(db, uploaderId, propertyId, size, replacing?)`: the in-write condition against each quota the file counts toward
  - `quotaAllows(...)`: the same as a read, for the pre-check
- [x] 5.3 `transactions.server.ts`, `transaction.repository.server.ts`, `documents.server.ts`, `document.repository.server.ts`: pass `propertyId`, use `quotaAllows` instead of `fitsQuota`, and drop `usage` from the documents view.
- [x] 5.4 `DocumentsPage.tsx`: remove the storage use line and `documents_usage` from the three message files. Update the component test.
- [x] 5.5 `src/lib/format.ts`: `formatFileSize` shows gigabytes from 1 GiB. Vitest for `5 Gt`, `5 GB` and `1 Gt`.
- [x] 5.6 `reason_storage_quota_full` without the numbers, in fi, sv and en (with the `translate` skill).
- [x] 5.7 Workers tests `Storage quota by plan` with every scenario of the spec, replacing the tests of `Storage quota for receipts` and `Storage quota for documents`. The component test of the message moves with them.
- [x] 5.8 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` on the changed files, `pnpm test:e2e e2e/documents.spec.ts`, and `pnpm check:traceability`.

## 6. The free tier's flat limit on the server

- [x] 6.1 `property.repository.server.ts`:
  - `create()` sets `kept_active_at`, and its access insert is guarded by `withinFreeLimit` unless the user has Plus
  - `restore()` is guarded the same way when the flat would count, and sets `kept_active_at` on success
  - both return why they didn't apply
- [x] 6.2 `properties.server.ts`: `createProperty` and `restoreProperty` return `free_flat_limit` and log `property.free_limit_reached` (warn, with `propertyId` for a restore).
- [x] 6.3 `src/lib/reasons.ts`: `free_flat_limit` as an alert reason, with its messages in fi, sv and en (with the `translate` skill).
- [x] 6.4 Workers tests:
  - `The free tier's flat limit`: a second flat refused; archived, covered and 0 % flats don't count; Plus has no limit
  - `Restoring an archived flat`: restoring over the limit is refused; a member restores over the limit
  - the archiving scenarios that now need Plus
- [x] 6.5 Give Plus to the tests that add several flats for one user:
  - e2e: `appearance`, `archive-flat`, `delete-flat`, `flats-rent`, `housing-company`, `navigation`, `properties`, `year-summary`, and any other the run finds, with `setPlus` after `signIn`
  - Workers: with `grantPlus`
- [x] 6.6 Guide: `docs/guide/capture/demo.setup.ts` grants Plus to both demo accounts with the test hook before filling them in. The manifest screenshots' setup uses the same.
- [x] 6.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` on the properties tests, and `pnpm test:e2e` on the changed specs.

## 7. The free tier's flat limit in the UI

- [x] 7.1 `features/plus/FreeLimitNotice.tsx`: the explanation, with a link back to the flats list. The new flat route's loader reads the standing and shows it instead of `PropertyForm` when the user is at the limit.
- [x] 7.2 The archived band and menu show the `free_flat_limit` alert when restoring is refused.
- [x] 7.3 Messages in fi, then sv and en with the `translate` skill.
- [x] 7.4 Playwright `e2e/plus.spec.ts`:
  - `The free tier's flat limit` / `The new flat page explains the limit`
  - `Restoring an archived flat` / `Restoring over the free tier's limit is refused`, with an axe check of the notice
- [x] 7.5 Run `pnpm lint`, `pnpm typecheck`, the component tests, `pnpm test:e2e e2e/plus.spec.ts` and `pnpm check:traceability`.

## 8. Read-only flats on the server: entries, documents, rent payments, deposits

- [x] 8.1 `features/plus/recording.server.ts`: `recordingCheck(deps, propertyId)` returns `property_not_found`, `sharing_owner_only`, `flat_read_only` or nothing, and logs `plus.read_only_refused`. `flat_read_only` goes in `src/lib/reasons.ts` as an alert reason, with messages in fi, sv and en.
- [x] 8.2 In `transactions`, `documents`, `rent-payments` and `deposits`:
  - the repository's `isOwner` becomes `mayRecord` from `src/server/db/plan.ts`
  - the feature's `roleCheck` calls `recordingCheck`
- [x] 8.3 Workers tests `What a read-only flat allows` / `Each kind of recording is refused`: one table-driven test with a row per write, here the entry, receipt, document and deposit return writes and the rent payment writes, each refused with `flat_read_only` and changing nothing.
- [x] 8.4 Give Plus (`grantPlus`) to the Workers tests of these features that now fail because one user records on several flats.
- [x] 8.5 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the four features' server tests.

## 9. Read-only flats on the server: tenancies, charges, usage charges

- [x] 9.1 The same change in `tenancies` (tenancies, rent, occupants, tenant fees, one-off rents), `recurring-amounts` (charges, financing charges, treatment, one-off charges) and `usage-charges`.
- [x] 9.2 Extend the table of `Each kind of recording is refused` with these features' writes.
- [x] 9.3 Workers tests:
  - `A read-only flat's data stays readable`: entry, receipt and document reads, the year summary, the export
  - `Ownership can be changed on a read-only flat`
  - `A read-only flat's details can be edited`
  - `An archived flat is read-only on the free tier`
  - `An archived flat stays open with Plus`
- [x] 9.4 Give Plus to the Workers tests of these features that now fail.
- [x] 9.5 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the three features' server tests.

## 10. Choosing the active flat on the server

- [x] 10.1 `plan.repository.server.ts`: `chooseActive(userId, propertyId)`. One `atomically()` batch sets the row and clears the user's others, guarded so it applies only while the user must choose and the flat counts. It returns whether it applied.
- [x] 10.2 `features/plus/functions.ts`:
  - `chooseActiveFlat`: `active_flat_choice_closed` when nothing applied, logs `plus.active_flat_chosen` or `plus.choice_refused`
  - `getPlanStatus`: the plan, counted against the limit, bytes used against the limit
  - `active_flat_choice_closed` goes in the reasons, with messages in three languages
- [x] 10.3 Workers tests `Choosing the active flat`:
  - choosing keeps the flat and clears the others
  - `The choice can't be changed`
  - `Archiving the active flat opens the choice again`
  - choosing a flat that doesn't count is refused
  - `getPlanStatus` for the account card's scenarios
- [x] 10.4 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the plus tests.

## 11. Read-only flats on the flats list and the details page

- [x] 11.1 The flats list loader returns `planStanding()`. `PropertyList.tsx` shows the chips: _Vain luku_ for `readOnly`, and _Plus_ for `covered` when the user has no Plus. It shows `ChooseActiveFlatCard` while `mustChoose`.
- [x] 11.2 `ChooseActiveFlatDialog.tsx`: the counted flats as a radio list by street address, the note that the choice is final, _Peru_ and a save button that names the action. On success it stays on `/` with `noticeState()`.
- [x] 11.3 `details.server.ts` returns `canRecord` and the flat's standing. `FlatDetailsPage.tsx`:
  - shows `ReadOnlyBand` (_Valitse aktiiviseksi_ while the choice is open), or the archived band's read-only line for an archived read-only flat
  - hides _Merkitse maksetuksi_ and _Lisää dokumentti_ without `canRecord`
  - `flatActions()` takes `canRecord`, and the wide-screen panel follows
- [x] 11.4 Messages in fi, then sv and en with the `translate` skill.
- [x] 11.5 Component tests for the card, the dialog, the band and `flatActions()`.
- [x] 11.6 Playwright `e2e/plus.spec.ts`, with `setPlus` and the ownership helpers to reach each state, and an axe check of the dialog and the band:
  - `Flats covered by Plus` / `A co-owner's Plus covers the flat`
  - `Choosing the active flat`: all five scenarios
  - `Read-only and covered flats in the app`: `A read-only flat's card is marked`, `A covered flat's card shows Plus`, `The details page of a read-only flat` and `A co-owner who can record sees the actions`
- [x] 11.7 Run `pnpm lint`, `pnpm typecheck`, the component tests, `pnpm test:e2e e2e/plus.spec.ts e2e/wide-screen.spec.ts` and `pnpm check:traceability`.

## 12. Read-only flats on entries, documents and new entry

- [x] 12.1 The entries, entry details, documents and document details views return `canRecord`. The pages gate their add, edit and delete actions by it, and show the read-only line in place of the add button.
- [x] 12.2 `New entry from the bottom bar`: the flat choice uses `planStanding()` (only `active`, `covered` and `plus` flats the user owns), and shows the read-only explanation when every non-archived owned flat is read-only.
- [x] 12.3 Messages in fi, then sv and en.
- [x] 12.4 Playwright:
  - `Read-only and covered flats in the app` / `The entries page of a read-only flat`
  - `The documents page` / `An owner of a read-only flat can't add`
  - `New entry from the bottom bar` / `A read-only flat is not offered` and `Every owned flat is read-only`
  - the changed scenarios of `New entry from the bottom bar` and `Archiving a flat` that now need Plus
- [x] 12.5 Run `pnpm lint`, `pnpm typecheck`, the component tests and `pnpm test:e2e` on the entries, documents, new entry and plus specs.

## 13. Read-only flats on tenancy, rent, charges, usage charges and deposits pages

- [x] 13.1 The Tenancy page, the rent month and rent payments pages, the charge amounts and charges pages, the usage charges pages and the deposit return page all take `canRecord` from their views. Recording actions are gated by it, and each page shows the read-only line where its add button was.
- [x] 13.2 Component tests where a page has them, and one Playwright test per page that a read-only flat shows no recording action, under `Read-only and covered flats in the app` with a test name per page beyond the spec's scenarios.
- [x] 13.3 Run `pnpm lint`, `pnpm typecheck`, the component tests and `pnpm test:e2e` on the changed pages' specs.

## 14. The Kotivalo Plus card on the account page

- [x] 14.1 `features/plus/PlusCard.tsx`: the plum card after the canvas's `Tili` sketch, with:
  - _Kotivalo Plus_ or _Ilmaisversio_
  - what the plan includes
  - for the free tier, counted flats against the limit and what Plus would give
  - bytes used of the limit with `formatFileSize`
  It loads from `getPlanStatus` in the account route's loader.
- [x] 14.2 Messages in fi, then sv and en with the `translate` skill.
- [x] 14.3 Component test for the three states (free, Plus, over the limit).
- [x] 14.4 Playwright:
  - `The Kotivalo Plus card on the account page`: the free user's use, Plus, over the limit; storage set up through uploads where small, and the over-limit state through `setPlus`
  - `The account page` / `Opening the account page from the flats list` with the card
  - an axe check
- [x] 14.5 Run `pnpm lint`, `pnpm typecheck`, the component test and `pnpm test:e2e e2e/account.spec.ts e2e/plus.spec.ts`.

## 15. Terms, privacy notice and documentation

- [x] 15.1 `features/privacy/content/terms.{fi,sv,en}.ts`: the free tier and Plus, the limits and the read-only rule. `version.ts`: `TERMS_VERSION = 2` and `TERMS_DATE`.
- [x] 15.2 `privacy.{fi,sv,en}.ts`: the Plus status and the active flat among the collected data, and `PRIVACY_DATE`.
- [x] 15.3 `docs/privacy/record-of-processing.md`: both data items, with their purpose, legal basis and retention.
- [x] 15.4 The legal structure test still passes in three languages.
- [x] 15.5 Playwright `The privacy notice` / `The privacy notice names the Plus status`, and `The terms of use` / `The terms state the free tier's limits`. Fix the e2e tests that assume terms version 1.
- [x] 15.6 CONCEPT.md: the plans (a new §4.6), §5.2 rows for `plus_subscriptions` and `property_access.kept_active_at`, and §6's question on Plus closed with a pointer to #89. CLAUDE.md: the current state, `features/plus/`, `plan.ts`, the storage quota by plan. `openspec/config.yaml` if a rule changes.
- [x] 15.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/privacy` and `pnpm test:e2e e2e/privacy.spec.ts`.

## 16. The user guide

- [x] 16.1 With the `generate-user-guides` skill, write a new page on Kotivalo Plus and the free tier in fi, sv and en: the limit, coverage, read-only flats, choosing the active flat, storage, and the account card. Add its capture script. The script reaches a free account with several flats through the test hook, in a fresh account of its own so it doesn't change the shared demo data.
- [x] 16.2 Update the pages whose requirements changed:
  - archiving and restoring
  - the documents page (no storage line)
  - new entry
  - the account page
  - storage in the entries and documents pages
  - the privacy page
  A requirement left out goes in `docs/guide/not-in-guide.json` with a reason, such as `Holding Kotivalo Plus` (an operator action).
- [x] 16.3 Run `pnpm guide:check`, then `pnpm guide:capture` with a fresh `GUIDE_DEMO_TAG` (the terms version changed), then `GUIDE_STRICT=1 pnpm guide:build`.
- [x] 16.4 Run `pnpm screenshots:generate` if the flats list or the account page's look changed. Commit the PNGs. (Not needed: the install screenshots show the demo accounts, which have Plus, and not the account page.)

## 17. Full checks and review

- [ ] 17.1 Run `pnpm check:traceability`. Every scenario of the change has a test.
- [ ] 17.2 Run the full `pnpm test` and `pnpm test:e2e` once, and fix what fails.
- [ ] 17.3 Run the `pr-review` skill on the PR, and take its questions and spec decisions to the user.

## 18. Archive

- [ ] 18.1 `openspec archive add-plus-entitlements` as the PR's last commit (`docs(openspec): archive add-plus-entitlements`).
