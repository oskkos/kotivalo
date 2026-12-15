## 1. One switch for push notifications

- [ ] 1.1 `recipient.repository.server.ts`: drop the `user.changeNotifications` condition and its mention in the comment. Delete "leaves out a user with the switch off" and "A user with the switch off gets none" from `recipient.repository.server.test.ts` and `send.server.test.ts`, and the `changeNotifications` option of `person()` in `src/test/change-notifications.server.ts`
- [ ] 1.2 Delete `features/change-notifications/functions.ts`, `schemas.ts`, `settings.server.ts`, `setting.repository.server.ts` and `settings.server.test.ts`. Take `changeNotifications` out of `getReminderSettings` and its deps and test, `features/reminders/functions.ts`, the account route, `AccountPage.tsx` and the mocks in `AccountPage.test.tsx` and `router.test.ts`. Keep `change_notifications` in `NOT_FLAT_CAPABILITIES` (`kinds.ts`) for the send's events and correct its comment
- [ ] 1.3 `ReminderSection.tsx`: remove `ChangeNotificationsSwitch` and the prop, and update the file comment. Remove `change_notifications_switch_label` and `_help` from `messages/fi.json`, `sv.json` and `en.json`
- [ ] 1.4 Take the field out of `schema.ts` and out of the additional fields in `auth.server.ts`. Run `pnpm db:generate`, replace the generated `DROP COLUMN` with `SELECT 1;` and a comment naming the follow-up (design.md, decision 2), run `pnpm db:generate` again and check that it finds nothing to migrate, then `pnpm db:migrate:local`
- [ ] 1.5 `ReminderSection.test.tsx`: delete the describe "Turning change notifications on and off" and add "The section has an email switch and a device switch" under "Turning email reminders on and off" (both switches, in order, and no third one)
- [ ] 1.6 Playwright: delete the describe "Turning change notifications on and off" from `e2e/change-notifications.spec.ts`, with `changeSwitch` and `openAccount` if unused, and its file comment. Add "The section has an email switch and a device switch" to `e2e/reminders.spec.ts`, with the axe scan of the notifications section that ran in the deleted test
- [ ] 1.7 `docs/agents/current-state.md`: the recipients' rule, the section's two switches, and the column left in the database until the follow-up
- [ ] 1.8 Lint, typecheck, `pnpm knip`, `pnpm test src/features/change-notifications src/features/reminders src/features/account src/features/authentication src/features/change-history src/router.test.ts src/messages.test.ts`, `pnpm test:e2e e2e/reminders.spec.ts e2e/change-notifications.spec.ts e2e/push-reminders.spec.ts`, `pnpm check:traceability`; commit `feat(change-notifications): one notification switch per device`

## 2. The privacy notice

- [ ] 2.1 `privacy.fi.ts` first, then `sv` and `en` with the `translate` skill. The paragraph on change notifications says that they go to the devices with notifications on and that the ones sent are not recorded, without the setting. The paragraph and the retention line on a device's subscription say "notifications" where they now say "reminders" for what is turned on and off on the device; the record of the ones sent stays about reminders. Update `PRIVACY_DATE`; leave `TERMS_VERSION` unchanged
- [ ] 2.2 `docs/privacy/record-of-processing.md`: 1.1 (the account's data), 1.8 (the subscription carries both kinds) and 1.10 (legal basis: turned on per device and can be turned off at any time; data subjects; data; retention). Say that the old setting's values stay in the database, unused, until the follow-up drops the column
- [ ] 2.3 `e2e/privacy.spec.ts`: "The privacy notice names the change notifications" asserts the new text. Lint, typecheck, `pnpm test src/features/privacy`, `pnpm test:e2e e2e/privacy.spec.ts`; commit `docs(privacy): change notifications follow the device switch`

## 3. The user guide

- [ ] 3.1 With the `generate-user-guides` skill, `muistutukset.mdx` in fi, sv and en: _Ilmoitukset muutoksista_ says that the device switch turns them on and off and no longer describes a switch of their own, _Kuka saa ilmoituksen_ loses the switch, the device switch is under the email switch, and "all three switches" becomes both. Say that a device can't take one kind without the other, and that reminders can still come by email. Remove the citation of the removed requirement and update the hashes of the changed ones (`pnpm guide:hash reminders`, `change-notifications`)
- [ ] 3.2 `tietosuoja.mdx` in fi, sv and en: take out the setting if the page lists it, and update the hash of "The privacy notice" (`pnpm guide:hash privacy`)
- [ ] 3.3 `docs/guide/capture/muistutukset.capture.ts`: the comments on the removed switch, and find the device switch without the workaround for its help text if it is no longer needed. `pnpm guide:check`, then `pnpm guide:capture docs/guide/capture/muistutukset.capture.ts` and look at the shots in all three languages; commit `docs(guide): one notification switch per device`

## 4. Review and archive

- [ ] 4.1 Full `pnpm test`, `pnpm check:traceability` and `pnpm guide:check` locally, and CI green on the last push
- [ ] 4.2 The `pr-review` skill; fixes as `fix(...)` commits
- [ ] 4.3 Open the follow-up issue: drop `user.change_notifications` with a custom migration once this change is deployed, and remove it from the record of processing (design.md, decision 2)
- [ ] 4.4 `openspec archive remove-change-notifications-switch` as the last commit: `docs(openspec): archive remove-change-notifications-switch`
