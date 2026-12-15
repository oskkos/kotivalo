## Context

Change notifications (#198) went live on 2026-12-14 with a switch per account, stored in `user.change_notifications` and on by default. It sits between the email switch and the device switch in `ReminderSection.tsx`. The recipients query (`recipientRepository.recipients`) requires both the column to be on and a device in `push_subscriptions`, so the device is already what decides for almost everyone.

The setting has its own path through the code: `functions.ts`, `schemas.ts`, `settings.server.ts` and `setting.repository.server.ts` in `features/change-notifications/`, read together with the email setting by `getReminderSettings`, and a Better Auth additional field. Nothing else uses any of it.

## Goals / Non-Goals

**Goals:**
- One choice for push notifications, made per device.
- The setting's code path gone, with nothing left that reads or writes the column.
- A deploy, a rollback and a later drop of the column that never leave a live version naming a missing column.

**Non-Goals:**
- Choosing between reminders and change notifications on a device. If someone asks for it, the way back is a content choice under the device switch for both kinds, disabled while the device is off.
- Changing the device switch's label or help text, the email switch, or what a notification shows.
- Renaming the requirements or the `reminders.push_*` events that say "push reminders": the subscription has carried both kinds since #198.
- Dropping the column from the database (decision 2).

## Decisions

### 1. People who had turned the switch off get change notifications

Whoever turned the switch off and has push on on a device starts getting change notifications after the deploy. Nothing is done for them separately.

- The switch had been live for a day when this was proposed, and it matters only to someone who turned it off, has push on, and shares a flat that Plus covers.
- The device switch they turned on themselves says that a notification can show who changed a flat's data, so its consent covers the notification.
- They can stop the notifications with one tap, on the same section of the same page, and keep their reminders by email. What they lose is push reminders without change notifications.

*Alternatives:*
- *Keep honouring the stored "off".* It would be a setting nobody can see or change: the person would get no change notifications and have no way to turn them on.
- *Delete their push subscriptions.* It would also take away the push reminders they chose to keep, without telling them.
- *A one-off note in the app or by email.* It means new messages in three languages and a place to show them, for a handful of people at most.

### 2. The field leaves the code now, the column later

CI runs the migrations before the new Worker is live, so dropping a column breaks whichever version is live at that moment if it still names the column. And a version names every column in `schema.ts`, used or not: Better Auth reads whole `user` rows at sign-in, and a Drizzle insert lists every column. So there are two steps:

1. **This change** takes `changeNotifications` out of `schema.ts` and out of Better Auth's additional fields, and leaves the column in D1. The version being replaced still finds it, and so does a rollback. `pnpm db:generate` writes `ALTER TABLE user DROP COLUMN change_notifications` for this. The statement is replaced by `SELECT 1;` with a comment that says why, before the migration is committed. The snapshot in `migrations/meta/` then matches `schema.ts`, so the next `db:generate` doesn't write the drop into an unrelated migration. The column is `NOT NULL DEFAULT true`, so new accounts are inserted without naming it.
2. **A follow-up issue**, once this is deployed, drops the column with a hand-written migration (`drizzle-kit generate --custom`). No live version names it by then.

Both steps were tried on a scratch database with Wrangler when this was proposed: the no-op migration applies, an insert without the column works, `db:generate` finds nothing to migrate, and the later drop applies.

The stored values are a leftover of a setting that no longer exists, so they shouldn't stay indefinitely. The record of processing says they are unused until the follow-up removes them.

*Alternative:* keep the field in `schema.ts` with a comment, as the issue suggests. It postpones the problem: the follow-up's migration would break sign-in from the moment it runs until its own deploy is live.

### 3. Remove the switch and the condition in one commit

The switch, its server function and the query's condition go together. Splitting them would leave a commit where the page shows a switch that does nothing, or one where a stored "off" can't be changed. The commit is mostly deletions.

### 4. Tests

The removed requirement's tests go with it. The component test that asserts the order of the three switches becomes the new scenario "The section has an email switch and a device switch", in Vitest and in Playwright, and the axe scan that ran in the removed Playwright test moves there. The other recipients' scenarios keep their tests; only "A user with the switch off gets none" and its repository test are deleted.

### 5. The privacy notice

The paragraph on change notifications stays, because the processing stays: it says that they go to the devices with notifications on and that the ones sent are not recorded. The paragraph and the retention line on a device's subscription say _muistutukset_ where the switch says _ilmoitukset_; they now use the switch's word, since turning that one switch off is what ends the storage.

## Risks / Trade-offs

- **[Someone finds change notifications noisy and turns the whole device off]** They lose push reminders too. → Email reminders stay, changes in a row are grouped into one notification, and the way back is in Non-Goals.
- **[The page says less clearly that others' changes are notified]** The removed label was the one place that named them outright. → The device switch's help mentions the name of the person who changed the flat's details, the Plus note and the Plus card name change notifications, and the guide has a section on them. The help text can be made more direct later if people miss it.
- **[The column is forgotten]** → Opening the follow-up issue is a task of this change, and the no-op migration's comment and the record of processing name it.

## Migration Plan

1. The ordinary deploy: the no-op migration runs, then the new version goes live. The version being replaced keeps working in between.
2. A rollback finds the column and its stored values as they were. Accounts made in between have the default, on.
3. The follow-up issue drops the column. After that, a rollback to a version before this change is no longer possible.
