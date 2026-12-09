## 1. Schema: push subscriptions and the record's channel

- [x] 1.1 Add `push_subscriptions` (`id()`, `user_id` → `user` cascade, `endpoint` unique, `p256dh`, `auth`, `created_at` `instant()`, index on `user_id`) and `sent_reminders.channel` (`email` | `push`, not null, default `email`) with the unique index on (user, channel, kind, subject) to `src/server/db/schema.ts`; `pnpm db:generate`, check the generated SQL drops and recreates the index, and commit the migration
- [x] 1.2 `reminderRepository`: `recipients`, `sentFor`, `recordStatements` and `deleteOlderThan` take a `channel`; push recipients are those with a `push_subscriptions` row (an `exists` subquery), email ones keep `reminder_emails`; `runReminders` passes `email`, so the email run is unchanged
- [x] 1.3 `features/reminders/push-subscription.repository.server.ts`: `save` (upsert on the endpoint moving it to the user, and the delete beyond the newest `MAX_PUSH_DEVICES` = 5, as statements for one `atomically()` batch), `remove(userId, endpoint)`, `ownerOf(endpoint)`, `forUsers(userIds)`, `deleteGone(ids)`, `listForExport(userId)`
- [x] 1.4 Workers tests: a record per channel for the same reminder ("Each channel has its own record"), push recipients by subscription, the upsert moving an endpoint between users, the sixth device replacing the oldest, and the existing reminder repository and run tests passing with the channel

## 2. Push encryption and the VAPID token (server core)

- [x] 2.1 Add `server/push/` to the server core layer in `scripts/docs/layers.ts` (and its ESLint layer tests if they list folders)
- [x] 2.2 `server/push/encrypt.ts`: `encryptPayload` per RFC 8291 over Web Crypto, with an optional salt and server key pair for tests; Vitest: RFC 8291 §5's example byte for byte, and a round trip decrypted with the browser's private key
- [x] 2.3 `server/push/vapid.ts`: `vapidToken` (ES256 JWT, `aud`, `exp` 12 h, `sub` = the app URL) and key import from base64url; Vitest: the token verifies with the public key and carries the claims
- [x] 2.4 `server/push/services.ts`: `pushServiceOf(url)` with the known hosts (decision 3); Vitest: each vendor's endpoint, `http:`, a port, credentials, a look-alike host (`fcm.googleapis.com.attacker.example`) and `https://attacker.example/push` refused
- [x] 2.5 `server/push/message.ts`: `PushMessage`, `SendPush`, `PushError` with `failure` and the status mapping (`gone`, `rate_limited`, `unavailable`, `rejected`, `unauthorized`); Vitest for the mapping
- [x] 2.6 The CPU fixture: a Workers test that encrypts and signs 40 messages in workerd and writes the time down (decision 13); it took about 7 ms, so the cap is 20 (decision 13)
- [x] 2.7 `scripts/vapid-keys.ts` and `pnpm push:keys`; CLAUDE.md's command list

## 3. The push sender on the platform

- [x] 3.1 `platform/push.server.ts`: `createSendPush(env, log)` with `PUSH_TRANSPORT` `webpush` (encrypt, VAPID header with one token per push service origin, `TTL` 20 h, `Topic: reminders`, `Urgency: normal`, status to `PushError`) and `capture` (plaintext kept per user, `capturedPushes` for Workers tests)
- [x] 3.2 `wrangler.jsonc`: `PUSH_TRANSPORT` (`capture` at the top level, `webpush` in production), `VAPID_PUBLIC_KEY` in both, a public development `VAPID_PRIVATE_KEY` at the top level; `pnpm cf-typegen`; `src/wrangler-config.test.ts` checks production uses `webpush` and has no private key in its vars
- [x] 3.3 The test hook `GET /api/test/push?to=<email>` (`platform/test-push.server.ts` and its route), 404 unless capturing; Workers tests for both
- [x] 3.4 Workers tests of the `webpush` transport against a stubbed `fetch`: the headers, the encrypted body's header, and each status's `PushError`
- [x] 3.5 README: generating the key pair and `wrangler secret put VAPID_PRIVATE_KEY --env production`, and the check after the first deploy: the push run's CPU time in the Workers dashboard (decision 13); CLAUDE.md: the push sender and the test hook

## 4. The push reminder run

- [x] 4.1 Move the email's per-reminder page paths from `digest.ts` into `features/reminders/links.ts`, used by both; the digest tests stay green
- [x] 4.2 `features/reminders/notification.ts`: `pushPayload(reminders, locale)` taking only kind, address, repeat and path (decision 7); messages `reminder_push_<kind>`, `reminder_push_count`, `reminder_push_repeat`, `reminder_push_more` in fi, then sv and en with the translate skill; Vitest: "One reminder", "Two flats in one notification", "The notification follows the user's language", the 4-line cap and the size bound
- [x] 4.3 `runReminders` with a `channel`: the push channel reads the users' subscriptions once, caps at `PUSH_MESSAGES_PER_RUN` = 20 devices with all of a user's devices or none, counts a user as sent when one device accepted, deletes gone subscriptions in one statement at the end, and logs `reminders.push_sent`, `reminders.push_failed` (`warn` or `error` by failure), `reminders.push_subscription_gone`, `reminders.push_run_completed` and `reminders.push_run_failed`
- [x] 4.4 `runScheduled(scheduledTime, cron, jobs)`: `0 3 * * *` runs the cleanup and the email reminders, `0 10 * * *` the push reminders; `src/server.ts` passes `controller.cron`; the second cron in both environments of `wrangler.jsonc`
- [x] 4.5 `POST /api/test/reminders` takes `channel=push`
- [x] 4.6 Workers tests: "Push without email", "Both channels", "A device turned on later still gets the reminder by push", "Every device gets the notification", "No notification without reminders", "Twenty push messages a run", "A failed push doesn't stop the others", "A gone subscription is deleted", "The push run at noon", and the existing scenarios of "Who gets a flat's reminders" and "Each reminder is sent once and repeated once" on the push channel where they differ

## 5. Device subscriptions on the server

- [x] 5.1 Server functions in `features/reminders/functions.ts`: `getPushDevice({ endpoint })`, `savePushSubscription(subscription)` (schema in `schemas.ts`; the endpoint checked with `pushServiceOf`, refused with the new field reason `push_service_unknown` and its messages), `removePushSubscription({ endpoint })`; `getReminderSettings` also returns `VAPID_PUBLIC_KEY`; logs `reminders.push_subscribed` and `reminders.push_unsubscribed`
- [x] 5.2 `signOut({ pushEndpoint? })` removes the user's subscription before ending the session; `verifySignInCode` takes `push?` (the endpoint and keys), removes it when another account owns it and the keys match and answers `pushKept`; both log `reminders.push_unsubscribed` with the reason
- [x] 5.3 Account deletion: `anonymiseStatements` deletes the user's push subscriptions
- [x] 5.4 Workers tests: "A subscription to another address is refused", "A subscription to a known push service is stored", "A sixth device replaces the oldest", sign-out and sign-in removals ("The same account signs in again" keeps it), and "The push subscriptions go with the account"

## 6. The device switch, the service worker and the browser

- [x] 6.1 `public/sw.js`: `push` (show the payload's title, body, tag and path with the app icon; a generic notification when it doesn't parse) and `notificationclick` (a same-origin path only; focus and navigate an open window or open one); update its header comment
- [x] 6.2 `lib/push.ts`: support, the current subscription, subscribe with `userVisibleOnly`, unsubscribe
- [x] 6.3 The device switch in `ReminderSection.tsx` under the email switch: rendered disabled on the server, then unsupported / denied / off / on after hydration; permission asked only from the tap; a refused save unsubscribes again; messages for the label, the lock-screen help text, unsupported (with the home-screen note) and denied, in fi, sv and en with the translate skill
- [x] 6.4 The account page's sign-out passes the endpoint and unsubscribes after; `CodeStep` passes the subscription (endpoint and keys) with the code and unsubscribes when `pushKept` is false
- [x] 6.5 `e2e/support/push.ts`: `stubPush(page, { supported, permission })`, `pushNotifications(request, email)`; `runReminders` in `e2e/support/reminders.ts` takes the channel; CLAUDE.md lists the helpers
- [x] 6.6 Playwright: "Turning push reminders on", "Another device shows its own state", "Turning push reminders off", "Nothing is asked on page load", "A browser without push", "Notifications denied", "Denying the permission when asked", "Signing out turns the device's push reminders off", "Another account signs in on the device", "The same account signs in again", and the notification scenarios through the test hooks ("One reminder" checks the path), with an axe check of the section in each state

## 7. The Plus card, the data export and the privacy notice

- [x] 7.1 `PlusCard.tsx` and its messages: reminders by email and as notifications; update its component and Playwright tests ("A free user sees the free tier and their use", "A Plus user sees Plus")
- [x] 7.2 The data export: the sheet `ilmoituslaitteet.csv` (date turned on, push service host; its file name message in fi, sv and en) through `listForExport`, the header only when empty; Vitest for the builder and a Workers test for "Devices with push reminders are listed"
- [x] 7.3 The privacy notice in `features/privacy/content/privacy.{fi,sv,en}.ts`: the push subscriptions and how long they're kept, the push services as recipients with what shows on the lock screen; `PRIVACY_DATE`; the structure test across languages; Playwright "The privacy notice names the push notifications"
- [x] 7.4 `docs/privacy/record-of-processing.md`: the push subscriptions, the push record and the push services as recipients

## 8. The user guide

- [x] 8.1 With the `generate-user-guides` skill, update the reminders section of the account page in fi, sv and en: the device switch, what shows on the lock screen, adding to the home screen on an iPhone, signing out turning it off; cite the new and modified requirements with `pnpm guide:hash`; capture the section with `stubPush` in the capture script
- [x] 8.2 List in `docs/guide/not-in-guide.json` what the guide leaves out, with a reason ("Push subscriptions only to known push services"); "Limits of the push reminder run" is cited instead, for the noon run time the page states
- [x] 8.3 `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build` pass

## 9. Docs and the full run

- [x] 9.1 CLAUDE.md: the current state (push reminders, `server/push/`, the second cron, the device switch, sign-in and sign-out removals), and `openspec/config.yaml` if its summary of reminders changes
- [x] 9.2 `pnpm check:traceability`, the full `pnpm test` and `pnpm test:e2e` pass

## 10. Archive

- [x] 10.1 `openspec archive add-push-reminders` as the PR's last commit
