## Why

The account page's switch _Ilmoita, kun joku muu muuttaa asunnon tietoja_ does nothing on its own: change notifications are push only, so without a device whose _Ilmoitukset tähän laitteeseen_ is on it has no effect, yet it is on for every account. It also depends on the switch below it, and the choice it gives is lopsided, because change notifications can be turned off and push reminders can't. One switch per device is enough for a landlord with 1–10 flats, who gets one grouped notification per person and none of their own changes (#246).

## What Changes

- The _Ilmoitukset_ section loses the switch _Ilmoita, kun joku muu muuttaa asunnon tietoja_. Two switches are left: _Muistutukset sähköpostiin_ for the account's email, and under it _Ilmoitukset tähän laitteeseen_ for this device.
- The device switch is the one choice for push: a device where it is on gets both push reminders and change notifications. Its label and help text stay as they are, because they already cover both.
- Change notifications go to everyone else with access to the flat who hasn't archived it and has a device with push on. The account's stored choice is no longer read or written.
- **People who had turned the switch off start getting change notifications on the devices where push is on.** This is accepted, with no note to them and with their devices' subscriptions left alone. The switch went live on 2026-12-14, so few people can have used it, and they turn the device switch off if they don't want the notifications; reminders still come by email. The reasons and the alternatives are in design.md, decision 1.
- The log event `change_notifications.setting_changed` and the browser's `change_notifications.setting_save_failed` go away.
- The privacy notice no longer lists the setting. It says what is left: change notifications go to the devices with notifications on, and the ones sent are not recorded.
- The user guide's _Muistutukset_ page describes the two switches, in fi, sv and en.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `change-notifications`: "Turning change notifications on and off" is removed, and "Who gets a change notification" has no account setting.
- `reminders`: "Turning email reminders on and off" describes a section with two switches, and "Turning push reminders on for a device" makes the device switch the one choice for both kinds of notification.
- `privacy`: "The privacy notice" no longer lists whether change notifications are on.

## Impact

- **Schema:** alters no table. The column `user.change_notifications` stays in the database, because migrations run before the new code is live and the version being replaced still reads it. The field leaves `schema.ts` now, with a migration that does nothing, so that this version never names the column and a follow-up issue can drop it safely once this one is deployed (design.md, decision 2).
- **UI:** the account page's _Ilmoitukset_ section only. The Design canvas has no screen for it.
- **Code:** in `features/change-notifications/`, the setting's server function, schema, repository and service go, and the recipients query loses a condition. `ReminderSection.tsx`, `AccountPage.tsx`, the account route and `getReminderSettings` lose the setting, and so do Better Auth's additional fields.
- **Messages:** `change_notifications_switch_label` and `change_notifications_switch_help` are removed in fi, sv and en. No new UI messages and no term bank change.
- **Privacy:** `privacy.*.ts`, `PRIVACY_DATE` and `docs/privacy/record-of-processing.md`. No `TERMS_VERSION` bump, because nothing new is processed and no subprocessor is added.
- **Docs:** the guide pages `muistutukset.mdx` and `tietosuoja.mdx` (citations) in three languages, the capture script, and `docs/agents/current-state.md`.
