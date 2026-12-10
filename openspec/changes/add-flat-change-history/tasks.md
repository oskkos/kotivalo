## 1. Schema and the change repository

- [x] 1.1 Add `property_changes` (`id()`, `property_id` → `properties` cascade, `actor_id` → `user`, `kind`, `subject_id` nullable, `created_at` `instant()`, indexes on (`property_id`, `created_at`) and `created_at`) to `src/server/db/schema.ts`; `pnpm db:generate` and commit the migration
- [x] 1.2 Add `property_changes` to `CHILD_TABLES` and `fill` of the flat deletion cascade test (`property.repository.server.test.ts`)
- [x] 1.3 `features/change-history/change.repository.server.ts`: `record({ propertyId, actorId, kind, subjectId, at })` as one `INSERT … SELECT … WHERE covered()` (design 3), `covered(propertyId)`, `latest(propertyId, { limit, before? })` with the actor through `personName()` and the subjects left-joined by id (design 5), `forExport(userId)` with the flat's address, and `deleteOlderThan(cutoff)` as a statement for the cleanup (done in `cleanup.ts` like the other deletes, task 6.2, not as a repository method)
- [x] 1.4 Add `features/change-history/` to the layer model if a new kind of file needs it (`scripts/docs/layers.ts`) (no new kind of file; the model matches by glob)
- [x] 1.5 Workers tests: a row on a covered flat, none on an uncovered one ("A change on a covered flat is recorded" at the repository level, "A change on a flat Plus doesn't cover is not recorded"), `latest` newest first with keyset paging, a subject found and a deleted one not, a deleted actor's name null, `forExport` only the user's rows, "A deleted flat's changes go with it"

## 2. Kinds, the helper and the log event finder

- [x] 2.1 `features/change-history/kinds.ts`: `CHANGE_KINDS` with each kind's subject and page (design 4), `NOT_RECORDED` with reasons, `ChangeKind`; Vitest: every kind has a subject, no kind in both lists
- [x] 2.2 `features/change-history/record.server.ts`: `recordChange(deps, kind, fields)` logging `info` then recording, catching a failure as `change_history.record_failed` at `warn`; Workers tests for both paths, with "A failed record doesn't fail the save" at the helper level
- [x] 2.3 `features/change-history/view.ts`: the pure `changeView(row, viewerId)` (the person or *Sinä*, the details, the link target or none) and `changeLink(view, propertyId)`; Vitest per subject kind, a deleted subject, a deleted account
- [x] 2.4 `scripts/docs/logs.ts`: `recordChange(…)` calls as `info`, and both branches of a conditional event name; Vitest in `scripts/docs/logs.test.ts`
- [x] 2.5 `formatDayTime(instant)` in `src/lib/format.ts` with Vitest in all three languages

## 3. Recording: entries, rent payments, deposits, documents, the flat, ownership and sharing

- [x] 3.1 Add `changes: ChangeRepository` to the deps of `transactions`, `rent-payments`, `deposits`, `documents`, `properties`, `ownership` and `sharing`, and turn each flat change's `log.info` into `recordChange` with its `subjectId` (design 4); the archive, restore, delete and invitation events stay plain logs
- [x] 3.2 Workers tests: one per feature that a change records its row with the right kind and subject, "Archiving is not a change of the flat", and the features' existing log assertions still passing

## 4. Recording: charges and usage charges

- [x] 4.1 The same in `recurring-amounts` (amounts, one-off months, financing charges, the treatment) and `usage-charges`, including the conditional event names
- [x] 4.2 Workers tests: a row per feature, and a conditional event recording the branch taken

## 5. Recording: tenancies, and the test that nothing is left out

- [x] 5.1 The same in `tenancies` (tenants, corrections, endings, removal, rent, one-off rents, occupants, fees), each with the tenancy as the subject
- [x] 5.2 `src/features/change-history/recorded.test.ts` (design 7): "Every flat change is recorded", failing on an unlisted `info` event, a kind logged with plain `log.info`, or a stale `NOT_RECORDED` entry
- [x] 5.3 Workers tests: a tenancy change records a row; check the queries of the heaviest save (ending a tenancy) stay within D1's limit with the extra statement (design, risks)

## 6. Texts, the cleanup and the data export

- [x] 6.1 Messages `change_<kind>` for every kind, `changeText(kind)` as a `Record<ChangeKind, () => string>`, and the section, page, empty state, Plus card and export file name messages, in Finnish, then Swedish and English with the `translate` skill and the `term-critic` review
- [x] 6.2 `cleanupStatements` with the fifth delete at `CHANGE_HISTORY_DAYS` = 90 and `CleanupCounts.changes`; update `countsOf`, `platform/scheduled.server.ts` and their tests; Workers test "Changes older than 90 days are deleted"
- [x] 6.3 The data export: `muutokset.csv` from `forExport` (time in Finland as `YYYY-MM-DD HH:MM`, address, the kind's text in the user's locale), header only when empty; Vitest for the builder and a Workers test "The user's own changes are listed"
- [x] 6.4 Workers test "The deleted account's changes stay": anonymising keeps the rows and `latest` reads the actor's name as null

## 7. Server functions

- [x] 7.1 `getFlatDetails` reads `covered` and the five latest changes beside its other reads and returns `changes: { covered, latest }`; Workers tests for a covered and an uncovered flat, and for a member
- [x] 7.2 `features/change-history/functions.ts`: `getChangeHistory({ propertyId, before? })` checking access and coverage (not found otherwise), 50 rows and whether more exist; Workers tests "A user without access", an uncovered flat, and paging

## 8. The UI

- [x] 8.1 `ChangeList.tsx` (rows with the text and details, the person and `formatDayTime`, a link when there is a target), `LatestChanges.tsx` on the details page below *Dokumentit* with *Näytä kaikki* and the empty state, and `ChangeHistoryPlusCard.tsx` with `PlusLine` on an uncovered flat; component tests
- [x] 8.2 The route `properties/$propertyId/changes.tsx` and `ChangeHistoryPage.tsx` with the back link and *Näytä lisää*
- [x] 8.3 `e2e/support/changes.ts` if helpers are needed; Playwright for "The five latest changes", "A member sees the changes", "Own changes are shown as Sinä", "No changes yet", "An added entry reads with its current details", "A deleted entry shows only its kind", "A corrected entry shows its current amount", "A deleted account's change", "A rent payment opens its month", "The whole history", "A flat Plus doesn't cover", "Plus ends", "Changes before Plus are not shown later", "A change on a covered flat is recorded" and "The change history card is marked", with an axe check of the section and the page

## 9. The Plus card and privacy

- [x] 9.1 `PlusCard.tsx` and its messages list the change history; update its component and Playwright tests ("A free user sees the free tier and their use", "A Plus user sees Plus")
- [x] 9.2 The privacy notice in `features/privacy/content/privacy.{fi,sv,en}.ts` (the change history, who sees it, 90 days), `PRIVACY_DATE`, the structure test; Playwright "The privacy notice names the change history"
- [x] 9.3 `docs/privacy/record-of-processing.md`: the change history as a processing activity

## 10. The user guide

- [x] 10.1 With the `generate-user-guides` skill, add the change history to the flat details page's guide in fi, sv and en (what shows, *Sinä*, the 90 days, that it comes with Plus), cite the requirements with `pnpm guide:hash`, and capture the section and the page in the capture script
- [x] 10.2 List in `docs/guide/not-in-guide.json` what the guide leaves out, with a reason (e.g. "Recording a flat's changes" if the page doesn't describe it). Nothing is left out: the page cites all six requirements
- [x] 10.3 `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build` pass

## 11. Docs and the full run

- [x] 11.1 CLAUDE.md: the current state (the change history, `recordChange` as the way a flat change is logged, the table, the cleanup's fifth delete, the export sheet) and the rule that a new flat change goes through `recordChange`; `openspec/config.yaml` if its summary changes
- [ ] 11.2 `pnpm check:traceability`, the full `pnpm test` and `pnpm test:e2e` pass

## 12. Archive

- [ ] 12.1 `openspec archive add-flat-change-history` as the PR's last commit
