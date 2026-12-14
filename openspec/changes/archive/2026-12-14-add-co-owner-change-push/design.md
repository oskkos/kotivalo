## Context

Two earlier changes built what this one needs:

- **Push reminders (#193).** `server/push/` encrypts payloads (RFC 8291) and signs VAPID tokens. `platform/push.server.ts` holds the `webpush` and `capture` senders, and `push_subscriptions` has up to 5 devices a user, written by the device switch in `ReminderSection.tsx`. `public/sw.js` shows a payload `{ title, body, path, tag }`, always with `renotify: true`. The reminder run's send loop (`runPushReminders` in `features/reminders/reminders.server.ts`) classifies failures, collects gone devices and deletes them at the end.
- **Change history (#197).** Every change to a flat's shared data goes through `recordChange(deps, kind, fields)` (`features/change-history/record.server.ts`), which logs the event and then writes a `property_changes` row with `changeRepository.record()`. That is one `INSERT … SELECT … WHERE covered(…)`, which returns whether a row was written: the row exists only on a flat Plus covers. `changeText` (`texts.ts`) gives each kind's text, and the change history page is `properties/$propertyId/changes`.

Every request runs on the Workers Free plan: 10 ms of CPU an invocation, 50 D1 queries an invocation, and no Queues, alarms or Durable Objects.

The user decided the following when the change was proposed (2026-12-14, on top of the issue's decisions of 2026-12-09):
- the per-user switch is **on** by default
- one device switch carries both kinds of notification, renamed _Ilmoitukset tähän laitteeseen_
- the notification reuses the change history's texts
- the 10-minute quiet window is measured from the person's previous change, not from the first change

## Goals / Non-Goals

**Goals:**
- A change notification within seconds of a recorded change, to everyone else with access to the flat who wants one, sent from the saving request without slowing it or risking it.
- A fixed number of D1 queries and a capped number of encryptions per change.
- Every feature that records a change also notifies, by construction, not by remembering to.

**Non-Goals:**
- Muting a single flat, or choosing kinds of change: only one switch per user (a later issue if asked for).
- Email for changes: Resend's 100 a day are shared with sign-in codes.
- Choosing per device which kinds a device gets: one device switch.
- Delaying or batching on the server: there are no timers between requests on the Free plan. Grouping happens on the device, by the tag.
- iOS-specific silent update behaviour. Safari may alert on a replacing notification despite `renotify: false`, which we accept.

## Decisions

### 1. Send only what was recorded, from `recordChange`

`recordChange` already knows whether the row was written: `record()` returns a boolean. Notifying when, and only when, it returns `true` gives the coverage rule ("on flats Plus covers") and the 90-day history's count for free, and a failed record sends nothing. The notification goes in a new required dep, `notify: ChangeNotifier`, on `ChangeRecorderDeps`:

```ts
export type ChangeNotifier = (change: {
  propertyId: string; actorId: string; kind: ChangeKind; at: Date
}) => void
```

It returns nothing and never throws, because it only schedules the work (decision 2). It is required, not optional, so a feature that records changes can't compile without it. The 13 `functions.ts` that build `changes: changeRepository(context.db)` also build `notify: changeNotifier(context)`. The workers tests that build deps (29 files) pass `notify: ignoreChangeNotifications` or a collecting notifier from `src/test/change-notifications.ts`.

`ChangeNotifier` is declared in `change-history/record.server.ts`, and the implementation is in the new `features/change-notifications/`, which imports `change-history` (kinds and texts) and not the other way round, so no import cycle.

*Alternative:* call the notifier from each feature after `recordChange`. That is 50-odd call sites, and the one that forgets fails silently.

### 2. After the response, through the request context

The platform adds `afterResponse(promise: Promise<unknown>): void` to `RequestContext`, implemented with `waitUntil` from `cloudflare:workers` (available at the current compatibility date). `changeNotifier(context)` returns a function that calls `context.afterResponse(sendChangeNotification(…))`. The send starts at once, so its first D1 read may run before the response goes out, and `waitUntil` lets it finish after; no server function awaits anything after `recordChange`, so the response isn't held up in practice. A true start after the response would need the platform to start the work from the response path, which isn't worth it (decided in the review of PR #240). The send catches everything itself and logs `change_notifications.send_failed` at `error` for an unexpected failure, so `afterResponse` never sees a rejection. The work after the response counts against the same invocation's CPU and D1 limits (decision 6).

In Workers tests, `getRequestContext()` is not used: the tests build `changeNotifier` with an `afterResponse` that collects the promises, and await them.

### 3. One module per step, pure where it can be

`features/change-notifications/`:
- `group.ts`, pure: `changeGroup(times: Date[], now: Date)` takes the person's change times on the flat, newest first (this change's own row included), and returns `{ alert: boolean, count: number }`. It walks back while the gap to the next older one is at most `CHANGE_GROUP_GAP_MS` (10 minutes). `count` is the length of that run and `alert` is `count === 1`. A gap of exactly 10 minutes groups, and 10:00:01 alerts, as in the spec.
- `notification.ts`, pure: `changePayload({ kind, actorName, address, group, propertyId, actorId }, locale)` → `{ title, body, path, tag, renotify }`. For a single change, the title is `changeText[kind]({ locale })` and the body is `${actorName} · ${address}`. For a group, the title is `change_push_count` (`{name} teki {count} muutosta`, plural) and the body is the address. The path is `/properties/<id>/changes`, the tag is `change:<propertyId>:<actorId>`, and `renotify` is `group.alert`. The display name passes through `personName()` and is never `null`, because a deleted account makes no changes.
- `recipient.repository.server.ts`: `recipients(propertyId, actorId)` is **one query**. It joins `property_access` (the flat, not the actor, `archived_at` null) to `user` (`change_notifications` on, `deleted_at` null) and to `push_subscriptions` (inner join, so users without a device drop out). It returns the devices with their user's id and locale, ordered by `property_access.created_at`, then user id, then the subscription's `created_at` descending. `context(propertyId, actorId, since)` is **one query** for the actor's display name, the flat's street address and the actor's change times on the flat since `at − 24 h`, newest first, at most `CHANGE_GROUP_READ` (100). If the run is longer than 100 changes, the count shows 100. This was accepted as an edge case: a session of 100 changes with no pause over 10 minutes.
- `send.server.ts`: `sendChangeNotification(deps, change)` reads the two queries, caps at `CHANGE_PUSH_MAX_DEVICES` (10) with all of a user's devices or none (decision 5), builds one payload per locale, sends each device's message, deletes the gone devices (one statement) and logs.

### 4. Share the device loop with the reminder run

The reminder run's inner loop goes to `src/server/push/deliver.ts` as `deliverToDevices(sendPush, devices, message)` → `{ delivered, gone: string[], failures: { failure }[] }`. It sends one message to each device and classifies each failure. It is portable server code that logs nothing, so each caller logs its own events (`reminders.push_failed` and `change_notifications.push_failed`, each at `warn` or `error` by failure). The reminder run is refactored onto it with no change of behaviour, guarded by its existing tests.

Gone devices are logged as `reminders.push_subscription_gone` by both, because the event names the subscription's lifecycle, which belongs to reminders. The device switch and its table stay in `features/reminders/`.

### 5. Limits: 10 messages, TTL a day, topic per group

- **Cap:** 10 push messages per change, all of a user's devices or none, in the order the recipients got access to the flat. Users left over get nothing for that change (no later run exists), logged as `change_notifications.capped` at `warn`. With at most 5 devices a user, the cap still serves two full recipients, and three typical ones.
- **TTL:** `CHANGE_PUSH_TTL_SECONDS` = 24 h. A change notification older than a day has no news value, and the change history has it anyway.
- **Topic:** the push `Topic` header lets a newer message replace an undelivered one. It is limited to 32 URL-safe base64 characters, so it is the first 32 characters of base64url(SHA-256(`<propertyId>:<actorId>`)), the group's identity. A phone offline through a session gets only the latest notification.
- **Urgency:** `normal`.

### 6. CPU and D1 budget in the saving request

Per change, after the record: 2 reads, the sends (up to 10 fetches, which count as subrequests, out of 50), and 1 delete when a device is gone. The encryption is about 0.2 ms a message by #193's local measurement (7 ms for 40), plus one VAPID signature per push service. The worst case adds about 3 ms of CPU to the save. A Workers test, `cost.server.test.ts`, extends the #193 measurement to 10 messages. A task records the CPU time of the heaviest saves (a new tenant with fees, a deposit return with the rent kept) from `wrangler dev` traces, and the first production week's Workers Logs are checked. If the budget is tight, the cap goes down. It is one constant.

### 7. The service worker honours `renotify`

`sw.js` passes `renotify: payload.renotify !== false`, so reminders, which don't send the field, behave as today. The tag comes from the payload as before, so change notifications don't replace the reminder notification (`kotivalo-reminders`) or each other across flats and people. The click handler is unchanged: it opens `path`.

### 8. The setting: a column on `user`, default on

`user.change_notifications` is `integer(…, { mode: 'boolean' }).notNull().default(true)`, a Better Auth additional field beside `reminder_emails` (`auth.server.ts`). The migration adds it with the default, so existing accounts are on, as the user decided. Server functions `getChangeNotificationSetting` (folded into the account page's existing `getReminderSettings` read, so no new round trip) and `setChangeNotifications({ on })` log `change_notifications.setting_changed`. The switch sits in `ReminderSection.tsx` between the email switch and the device switch and uses the same `SwitchRow`. `change_notifications` goes in `NOT_FLAT_CAPABILITIES` (`kinds.ts`), because its `info` events are not a flat's changes.

The data export: the setting is a user preference like `reminder_emails`. The export doesn't carry that one either, so this follows it. A notification sent is not stored, so there is nothing more to export.

### 9. Texts and the locale

Six entries of `changeText` ignore their `options` (`recurring_amount.exception_set`, `…exception_removed`, `tenancy.rent_exception_removed`, `tenancy.occupants_change_undone`, `usage_charge.amount_corrected`, `ownership.first_date_corrected`). They render in the request's language, not the given one. That is a latent bug in the data export already, and it would put the actor's language on the recipient's lock screen. They are fixed to pass `options`, with a unit test that renders every kind in `sv` and finds no Finnish twin.

New messages: the switch's label and help, `change_push_count`, and the renamed device switch's label and help, in fi, sv and en, through the `translate` skill, whose `term-critic` review covers any term bank change. _Kirjaus_, _jäsen_ and the like are already in the bank. "Joku muu" needs no term.

### 10. Privacy

No new subprocessor: the push services already carry reminders. What is new is that a person's display name reaches the others' lock screens, and the notice's recipient entry and collected data change (`privacy.*.ts`, `PRIVACY_DATE`, `docs/privacy/record-of-processing.md`). The display name is already shown to everyone with access to the flat, so no `TERMS_VERSION` bump.

## Risks / Trade-offs

- **[Default on reaches devices that opted in to reminders only]** After the deploy, everyone with a push device starts getting change notifications. → This is the user's decision. The renamed device switch and its help say what a device gets, and the new switch is one tap. The guide page is updated in the same change.
- **[The CPU limit on a heavy save]** Encryption in the saving request could push a heavy save over 10 ms and fail its invocation after the response. A failure there doesn't undo the save, but the notification is lost and an exceeded-CPU error is logged. → Cap of 10, a check of production logs, and the cap is one constant. workerd doesn't report a request's CPU time locally, so the measurement is made in production after the deploy (Workers Logs' CPU time for the heaviest saves); the cap is lowered if a save is near 10 ms.
- **[D1 queries per invocation]** 3 more queries per change. → The heaviest save's count is checked in the same task. A save of several recorded changes (none today: each server function records one) would multiply it.
- **[Lost notifications]** No retry: a push service's 503 loses that notification. → Accepted. The change history has it, and the reminder of the same flat is unaffected.
- **[iOS ignores `renotify: false`]** A session may alert on every change on an iPhone. → Accepted for now and noted in the guide only if it shows in testing.
- **[Concurrent saves]** Two of the same person's saves in parallel may both read each other's rows, so both alert or both count 2. → Harmless.
- **[A gone device mid-send]** It is deleted after the send, as in the reminder run, in the same invocation.
