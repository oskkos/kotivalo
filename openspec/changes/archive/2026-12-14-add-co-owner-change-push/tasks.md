## 1. The setting's column and sending after the response

- [x] 1.1 Add `changeNotifications: integer('change_notifications', { mode: 'boolean' }).notNull().default(true)` to `user` in `src/server/db/schema.ts`, with a comment (openspec: change-notifications; on until the user turns it off), then run `pnpm db:generate`, commit the migration and run `pnpm db:migrate:local`
- [x] 1.2 Add `changeNotifications` as a Better Auth additional field beside `reminderEmails` in `platform/auth.server.ts` (`input: false`, default `true`)
- [x] 1.3 Add `afterResponse(promise)` to `RequestContext` in `platform/context.server.ts`, over `waitUntil` from `cloudflare:workers` (design, decision 2), with its doc comment and a mention under "Cloudflare stays inside `src/server/platform/`" in CLAUDE.md
- [x] 1.4 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/server` (the auth and context tests the column touches)

## 2. Shared push delivery, `renotify` and the locale of change texts

- [x] 2.1 Add `deliverToDevices(sendPush, devices, message)` in `src/server/push/deliver.ts`, returning delivered count, gone ids and the failures (design, decision 4), with unit tests per failure kind (gone, rate limited, unavailable, rejected, unauthorized, a thrown non-`PushError`)
- [x] 2.2 Refactor the push reminder run (`runPushReminders`) onto it, with the same events and levels; the existing `push-run.server.test.ts` and `reminders.server.test.ts` pass unchanged
- [x] 2.3 `public/sw.js`: `renotify: payload.renotify !== false`, and the header comment names change notifications
- [x] 2.4 `change-history/texts.ts`: the six entries that ignore `options` pass them (design, decision 9), with a unit test in `texts.test.ts` that renders every kind with `{ locale: 'sv' }` while the request's locale is `fi` and finds no Finnish text
- [x] 2.5 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/server/push src/features/reminders src/features/change-history`

## 3. The change notification on the server

- [x] 3.1 `features/change-notifications/limits.ts`: `CHANGE_GROUP_GAP_MS` (10 min), `CHANGE_GROUP_READ` (100), `CHANGE_PUSH_MAX_DEVICES` (10), `CHANGE_PUSH_TTL_SECONDS` (24 h)
- [x] 3.2 Pure `group.ts` (`changeGroup`), with unit tests for the scenarios of "Grouping a person's changes into one notification": three in a row, a pause of 10:01, a long session of 7, exactly 10 minutes, and the cap of 100
- [x] 3.3 Pure `notification.ts` (`changePayload`, the tag, the path, the topic from SHA-256 in `topic.ts` or the sender), plus the message `change_push_count` (plural) in fi, sv and en through the `translate` skill, with unit tests for "An entry added by a co-owner", "A new tenant without the tenant's name", "The notification follows the recipient's language" and the grouped title
- [x] 3.4 `recipient.repository.server.ts`: `recipients(propertyId, actorId)` and `context(propertyId, actorId, since)` as one query each (design, decision 3), with Workers tests over local D1 for each condition of "Who gets a change notification": the actor, a 0 % member, the switch off, no device, archived, a deleted account, a former owner, the order by access time
- [x] 3.5 `send.server.ts`: `sendChangeNotification(deps, change)` (two reads, the cap with all of a user's devices or none, one payload per locale, `deliverToDevices`, the deletion of gone devices, and the events `change_notifications.sent`, `.capped`, `.push_failed`, `.send_failed` and `reminders.push_subscription_gone`), plus `changeNotifier({ db, push, log, afterResponse })`
- [x] 3.6 Workers tests in `send.server.test.ts` with the capture sender and `capturedPushes`: the scenarios of "Who gets a change notification", "The change notification" ("A reminder stays beside a change notification" as distinct tags, and the log line without personal data), "Grouping a person's changes into one notification" (with times through `property_changes` rows) and "Limits of sending a change notification" (a 503 sender, the cap of 10 with 4 × 3 devices, a 410 device, and the save answered before the promise settles, through a collecting `afterResponse`)
- [x] 3.7 Extend `server/push/cost.server.test.ts` with a case of 10 messages and one token, the change's cap, and write the figure down
- [x] 3.8 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/change-notifications src/server/push` and `pnpm check:traceability`

## 4. Every recorded change notifies; the setting's server functions

- [x] 4.1 `record.server.ts`: the `ChangeNotifier` type and the required `notify` dep. `recordChange` calls it after `record()` returns `true`, outside the record's `try`, and never when it returns `false` or throws. Tests in `record.server.test.ts` for "A failed record sends no notification" and "A flat Plus doesn't cover sends none"
- [x] 4.2 Each of the 13 `functions.ts` that builds `changes: changeRepository(context.db)` for a recording feature also builds `notify: changeNotifier(context)`. `SharingDeps` adapts as it does for `changes`
- [x] 4.3 `src/test/change-notifications.ts`: `ignoreChangeNotifications` and `collectChangeNotifications()`. The 29 Workers test files that build deps pass one of them
- [x] 4.4 Add `change_notifications` to `NOT_FLAT_CAPABILITIES` in `change-history/kinds.ts` with the reason, so `recorded.test.ts` passes
- [x] 4.5 Server functions in `features/change-notifications/` (`settings.server.ts`, `functions.ts`, `schemas.ts`): the setting read folded into the account page's `getReminderSettings` result, and `setChangeNotifications({ on })`, which logs `change_notifications.setting_changed`. Workers tests for "Turning change notifications off" and "An account made before the switch has it on" (a row inserted without the column), with the `vi.mock` in `src/router.test.ts` if a route reaches the new `functions.ts`
- [x] 4.6 One end-to-end Workers test through a real feature: Jussi adds an entry through `transactions.server.ts` with the real `changeNotifier`, and Annika's device gets the payload
- [x] 4.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm knip`, `pnpm test` on the touched features and `pnpm check:traceability`

## 5. The switches on the account page and the Plus card

- [x] 5.1 `ReminderSection.tsx`: the switch _Ilmoita, kun joku muu muuttaa asunnon tietoja_ between the email and device switches (`SwitchRow`, busy state, alert on failure). The device switch is renamed _Ilmoitukset tähän laitteeseen_ with its new help, and the Plus note covers change notifications. The messages go in fi, sv and en through the `translate` skill, ending with the `term-critic` review of any term bank change, and the account route passes the setting
- [x] 5.2 The Plus card (`PlusCard`) lists change notifications among what Plus includes, with and without Plus, in fi, sv and en
- [x] 5.3 Component tests in `ReminderSection.test.tsx` (the order of the switches, the stored state, the Plus note) and in the Plus card's test
- [x] 5.4 Playwright `e2e/change-notifications.spec.ts`:
  - `test.describe('Turning change notifications on and off')`, with its three scenarios
  - `test.describe('Who gets a change notification')`, "A co-owner gets a notification of an entry": two accounts, Annika's device through `stubPush`, Jussi adds an entry, and `pushNotifications(request, annika)` has it while Jussi's has none
  - `test.describe('The change notification')`, "An entry added by a co-owner" and "A new tenant without the tenant's name", with the payload's title, body and path, then opening the path shows the change history page
  - `test.describe('Grouping a person's changes into one notification')`, two entries in a row giving `renotify: false` and `Jussi teki 2 muutosta`

  Add any new helper to `e2e/support/` and its README.
- [x] 5.5 Update the e2e specs and capture scripts that name the device switch or the Plus card's includes (`push-reminders.spec.ts`, `reminders.spec.ts`, the Plus spec, `docs/guide/capture/muistutukset.capture.ts`) by message key
- [x] 5.6 Run `pnpm test:e2e e2e/change-notifications.spec.ts e2e/push-reminders.spec.ts e2e/reminders.spec.ts` and the Plus spec, then `pnpm check:traceability`, `pnpm lint` and `pnpm typecheck`

## 6. Privacy notice, record of processing and the docs

- [x] 6.1 `features/privacy/content/privacy.{fi,sv,en}.ts`: the change notifications setting in the collected data, and the push service entry with the change notification and the actor's display name on the others' lock screens. Raise `PRIVACY_DATE`. The structure test still passes
- [x] 6.2 `docs/privacy/record-of-processing.md`: the setting and the display name in change notifications
- [x] 6.3 Playwright "The privacy notice names the change notifications" in the privacy spec
- [x] 6.4 `docs/agents/current-state.md`: the change notifications (the switch, `recordChange`'s `notify`, the recipients, the grouping, the cap, `afterResponse`, `deliverToDevices`, `renotify` in `sw.js`)
- [x] 6.5 Measure the CPU time of the heaviest saves (a new tenant with fees, a deposit return with rent kept) with two recipients of 5 devices each in `pnpm preview`, and write the figures in the PR description. If any is near 10 ms, lower `CHANGE_PUSH_MAX_DEVICES`. Not measurable locally (workerd reports no CPU time); moved to production after the deploy, as the PR description says (decided in the review)
- [x] 6.6 Run `pnpm test:e2e e2e/privacy.spec.ts`, `pnpm lint` and `pnpm check:traceability`

## 7. The user guide

- [x] 7.1 Update the reminders page (`muistutukset.mdx`, `sv/` and `en/`) with the `generate-user-guides` skill: the change notifications switch, what a change notification shows, the grouping, that it opens the change history, and the renamed device switch. It cites the new requirements with `pnpm guide:hash change-notifications`, or lists one that isn't a user's concern (the limits) in `docs/guide/not-in-guide.json` with a reason. Plus mark and badge as on the page today
- [x] 7.2 Update the capture script for the new switch, then run `pnpm guide:check` and `pnpm guide:capture docs/guide/capture/muistutukset.capture.ts` to look at the shots

## 8. Review and archive

- [x] 8.1 Run the full `pnpm test` and `pnpm check:traceability` locally, push, and confirm CI is green
- [x] 8.2 Run the `pr-review` skill (reviewer, fixer and one re-review), with questions and spec decisions going to the user
- [x] 8.3 `openspec archive add-co-owner-change-push` as the last commit (`docs(openspec): archive add-co-owner-change-push`)
