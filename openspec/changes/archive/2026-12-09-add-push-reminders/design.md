## Context

Email reminders (#84, `add-email-reminders`) run in the scheduled handler at 03:00 UTC after the cleanup: `runReminders()` loads with a fixed number of queries, the pure `remindersDue()` decides who gets what, `reminderEmail()` builds one digest per user, and `sent_reminders` records what was sent (one row per user, kind and subject; unique on those three). That design kept the decision channel-free so push could follow it (#84 design, Non-Goals).

What the channel brings that email didn't:

- **The Web Push protocol:** a browser gives a subscription (an endpoint URL at its vendor's push service, the browser's P-256 public key `p256dh` and a 16-byte `auth` secret). The server POSTs an encrypted payload (RFC 8291, `aes128gcm`) to the endpoint with a VAPID JWT (RFC 8292, ES256) naming the app. The `web-push` npm package uses Node's `crypto`, so it is out; workerd has Web Crypto with ECDH P-256, HKDF, AES-GCM and ECDSA P-256.
- **A per-device setting:** the subscription belongs to one browser, so the server can tell which device a page is on only from the endpoint the page reads from `pushManager.getSubscription()`.
- **The service worker** (`public/sw.js`, plain JavaScript, registered only in a build) must show the notification and open the app on a click. It caches no data, and that stays.
- **iOS** delivers Web Push only to a web app added to the home screen (16.4+); in Safari's tab `PushManager` is missing.

Free plan limits that shape the run, as in #84: 50 outgoing requests and 10 ms of CPU per invocation, a cron run included, and 50 D1 queries per invocation. The account has 5 Cron Triggers; the app uses 1 and the backup Worker 2.

Decisions already taken in #193 (2026-12-09): separate channels (email per account, push per device, push without email allowed); a run of its own at 12:00 Finnish time; the notification shows the kind and the flat's address, no names or amounts; push services are recipients, not processors, so `TERMS_VERSION` stays; signing out removes the device's subscription.

## Goals / Non-Goals

**Goals:**
- The four reminders as push notifications, with the same decision, windows, repeat and Plus rule as email.
- A device switch with honest states for unsupported browsers and denied permission.
- Push infrastructure (subscriptions, encryption, the sender, the service worker's handlers) that #198 can reuse for co-owner change notifications.
- No request from the Worker to an address a user chose.

**Non-Goals:**
- Co-owner change notifications (#198) and the flat's change history (#197).
- A channel choice per reminder kind, or per flat.
- `pushsubscriptionchange` handling: support is uneven, and a subscription that changes is caught by the 404/410 answer and turned on again by the user.
- Showing a notification while the app is open in the foreground differently; the browser shows it as usual.
- Native apps or a third-party push provider (OneSignal, FCM's own SDK).

## Decisions

### 1. Each channel has its own record: `sent_reminders.channel`

The issue proposed one record row per reminder for both channels, with the push run sending what the 03:00 email run recorded. It doesn't hold up:
- A user with email off has nothing recorded, so the push run needs the decision anyway.
- A user who turns a device on a day after the email went would never get the reminder by push.
- If the push run records for email-off users and its push then fails, the reminder is lost for email too.

So a new column `channel` (`email` | `push`, not null, default `email`), and the unique index becomes (user, channel, kind, subject). `remindersDue()` stays as it is: each run passes its own channel's recipients and its own channel's records. "Sent once, repeated once" then holds per channel, as the modified spec says.

*Alternative:* a second table `sent_push_reminders` of the same shape. Rejected: two repositories and two cleanups for one concept, and #198 doesn't need it.

*Migration:* add the column with its default, drop `sent_reminders_unique_idx`, create the new unique index. The previous deploy, live for the minutes between the migration and the deploy, inserts without a channel and gets `email`; its repeat update has no channel filter, but no `push` row exists yet. The cron doesn't run in that window anyway.

### 2. `push_subscriptions` table

| column | |
|---|---|
| `id` | `id()` |
| `user_id` | → `user.id`, `ON DELETE CASCADE` |
| `endpoint` | text, unique |
| `p256dh` | text, base64url |
| `auth` | text, base64url |
| `created_at` | `instant()` |

Index on `user_id`. The endpoint is unique: storing a subscription whose endpoint exists for another user moves it (an upsert on `endpoint` that sets `user_id`, the keys and `created_at`), but only when the request carries the stored `p256dh` and `auth`, which only the browser holding the subscription knows; otherwise it is refused and logged as `reminders.push_refused` (`endpoint_taken`); that's what "belongs to the account signed in when it was made" means in storage. At most 5 per user (`MAX_PUSH_DEVICES`): the save is one `atomically()` batch of the upsert and a delete of the user's rows beyond the newest 5, ordered by `created_at`.

The repository is `features/reminders/push-subscription.repository.server.ts`: `save`, `remove(userId, endpoint)`, `ownerOf(endpoint)`, `forUsers()` (read whole and filtered, as `sentFor` is, since the table is small and D1 caps bound values), `deleteGone(ids)` (one statement), `listForExport(userId)`, and the anonymise statement.

The endpoint and keys are capabilities to send to the device; they are never logged, never sent back to the browser in full, and the export lists only the host and the date.

### 3. Known push services only

`savePushSubscription` validates the endpoint with a pure `pushServiceOf(url)` in `server/push/services.ts`: `https:`, no port, no credentials, and a host that is or ends with one of:
- `fcm.googleapis.com` (Chrome, Edge on Android, Samsung Internet)
- `updates.push.services.mozilla.com` (Firefox)
- `web.push.apple.com` (Safari, iOS)
- `notify.windows.com` (Edge on Windows, `*.notify.windows.com`)

Anything else is refused with the field reason `push_service_unknown`. Without this, the scheduled run would POST to any URL a signed-in user stored, from Cloudflare's network: a small SSRF. The list is one constant; a new browser vendor is one line.

### 4. Encryption and the VAPID token in `server/push/`, pure over Web Crypto

`server/push/` is a new folder of the server core layer (the `LAYERS` model gets it, like `server/email/`): Web Crypto is a web standard, not a Cloudflare API, so it is portable and needs no platform code.

- `encrypt.ts`: `encryptPayload(plaintext, subscription, { salt?, serverKeys? })` per RFC 8291 §3–4: an ephemeral ECDH P-256 key pair per message, `ecdh_secret` with the browser's `p256dh`, `IKM = HKDF(auth, ecdh_secret, "WebPush: info\0" ‖ ua_public ‖ as_public, 32)`, `CEK = HKDF(salt, IKM, "Content-Encoding: aes128gcm\0", 16)`, `NONCE = HKDF(salt, IKM, "Content-Encoding: nonce\0", 12)`, one record with the `0x02` padding delimiter, and the header `salt ‖ rs(4096) ‖ idlen(65) ‖ as_public`. The optional salt and server keys exist so Vitest can check the result byte for byte against RFC 8291 §5's example; production generates both.
- `vapid.ts`: `vapidToken({ audience, subject, expiresAt }, keys)` signs `{"typ":"JWT","alg":"ES256"}` and `{aud, exp, sub}` with ECDSA P-256 / SHA-256. Web Crypto returns the raw `r ‖ s` signature that JWS wants, so no DER conversion. `exp` is 12 hours ahead (the limit is 24). The `sub` is `APP_URL`, so no email address is needed. A run signs one token per push service origin and reuses it.
- `message.ts`: the `PushMessage` type (`{ subscription, payload, ttlSeconds, topic, urgency }`) and the `SendPush` signature, as `server/email/email.ts` does for email, with `PushError` carrying `failure`: `gone` (404/410), `rate_limited` (429), `unavailable` (5xx, network), `rejected` (400, 413), `unauthorized` (401, 403).

Keys: `VAPID_PUBLIC_KEY` (the uncompressed point, base64url) is a var in both environments and is given to the browser with the reminder settings; `VAPID_PRIVATE_KEY` (the scalar `d`, base64url) is a Worker secret in production and a public development value in the top-level `vars`, as `BETTER_AUTH_SECRET` is. They are imported as a JWK (`x`, `y` from the public key). `scripts/vapid-keys.ts` (`pnpm push:keys`) generates a pair with Web Crypto and prints both; README says how to set the production secret. Rotating the key invalidates every subscription (the browser bound it to the old public key), so it is done only if the key leaks.

### 5. The sender in `platform/push.server.ts`, with a capture transport

Like the mailer: `createSendPush(env, log)` chosen by `PUSH_TRANSPORT`:
- `webpush`: encrypts, then `fetch(endpoint, { method: 'POST', headers: { TTL, Topic, Urgency: 'normal', 'Content-Encoding': 'aes128gcm', Authorization: 'vapid t=<jwt>, k=<public key>' }, body })`, and maps the status to `PushError`. Production uses it; `src/wrangler-config.test.ts` checks that.
- `capture` (default): keeps the plaintext payload in memory per subscription's user and logs it at `debug`, so local development, tests and CI never call a push service. `GET /api/test/push?to=<email>` (`platform/test-push.server.ts`, 404 unless capturing, like the test inbox) returns them; Workers tests read `capturedPushes`.

The capture transport doesn't encrypt, so the encryption is covered by Vitest (the RFC example, and a round trip that decrypts with the browser's private key) and by the CPU fixture, not by Playwright.

`TTL` is 20 hours (the notification is stale by the next run), `Topic` is `reminders`, so a push service holding an undelivered notification for an offline phone replaces it with the next one rather than delivering both.

### 6. The push run: its own cron, the same decision

`wrangler.jsonc` gets a second cron, `0 10 * * *`, in both environments. The `scheduled` handler passes `controller.cron` to `runScheduled()`, which runs the cleanup and the email reminders on `0 3 * * *` and the push reminders on `0 10 * * *`. 10:00 UTC is 12:00 in Finland in winter and 13:00 in summer; the date in Finland is the same as in UTC then, and `isoDateInFinland` is used anyway.

`runReminders()` is generalised by a `channel` option rather than copied:
- **Recipients:** `reminderRepository.recipients(channel)` selects the access rows as now, with `user.reminder_emails = true` for email or "has a row in `push_subscriptions`" (an `exists` subquery) for push.
- **Records:** `sentFor`, `recordStatements` and `deleteOlderThan` take the channel.
- **Load and decision:** unchanged.
- **Send:** a `Channel` object per run gives `send(user, reminders)` and the per-run cap. For email it is today's code. For push it reads the user's subscriptions (one query per run with `forUsers`), builds the payload once (decision 7), and sends it to each device in turn.

The cap: `PUSH_MESSAGES_PER_RUN` = 20 messages (decision 13) (devices), counted before a user is started; a user whose devices don't fit is left over with everyone after them, so a user never gets the notification on some devices only. No pacing between pushes (no provider limit like Resend's 2 a second).

A user's reminders count as sent by push when at least one device's push service accepted (201). `gone` collects the subscription id for one delete statement at the end of the run (`reminders.push_subscription_gone` per user), `rate_limited` and `unavailable` log `reminders.push_failed` at `warn`, `rejected` and `unauthorized` at `error` (a wrong key or a bug, which should raise an issue). An `unauthorized` from a push service means every message to it will fail; the run goes on regardless, since 20 failed requests cost nothing.

D1 per push run: delete old records 1, recipients 1, load ≤ 16, subscriptions 1, records ≤ 4, gone 1: about 24 of 50. The cleanup doesn't run in this invocation.

### 7. The notification payload

`pushPayload(reminders, locale, appUrl)` in `features/reminders/notification.ts`, pure and beside `digest.ts`:

```json
{ "title": "Vuokra myöhässä", "body": "Koivupolku 7 A 4", "path": "/properties/…/rent/…/2027-01", "tag": "kotivalo-reminders" }
```

- One reminder: the title is its kind (`reminder_push_<kind>`), the body the flat's address, with a repeat marked (`reminder_push_repeat`).
- Several: the title is `reminder_push_count` ("{count} muistutusta"), and the body a line per reminder, kind and address, at most 4 lines and `+N` after them.
- `path` is the first reminder's page, built by the same function the email's links use (moved out of `digest.ts` into `links.ts`), so the two can't drift.
- No tenant name or amount is ever passed to it: it takes only kind, address, repeat and path, so a later change can't leak one by accident.
- The encoded JSON stays under 3 000 bytes (a test with long addresses): RFC 8291 records allow 4 096 bytes minus the header and padding.

### 8. The service worker

`public/sw.js` gets:
- `push`: parses the JSON and `showNotification(title, { body, tag, data: { path } })` with the app icon and badge from `public/icons/`. The `tag` makes a new notification replace the previous one on the device. A payload that doesn't parse shows a generic "Kotivalo" notification, because a subscription made with `userVisibleOnly` must show one for every push.
- `notificationclick`: closes it, takes `data.path` only if it starts with `/` and not `//`, then focuses an open window of the app and navigates it there, or opens a new one.

It caches nothing new; the header comment gets the two handlers.

### 9. The device switch in the browser

`lib/push.ts` (browser only, no server code): `pushSupport()` (`serviceWorker`, `PushManager` and `Notification` exist), `currentSubscription()`, `subscribe(publicKey)` with `userVisibleOnly: true`, `unsubscribe()`. The account page renders the switch disabled on the server and resolves its state after hydration, since only the browser knows its subscription:
- **unsupported:** no `PushManager` (iOS Safari in a tab, or a development server without the service worker); the help text names adding to the home screen.
- **denied:** `Notification.permission === 'denied'`.
- **off / on:** from `getPushDevice({ endpoint })`, which answers whether the endpoint is stored for the signed-in user. A browser subscription that isn't the user's shows off.

Turning on: `Notification.requestPermission()` from the click, then `subscribe(publicKey)` and `savePushSubscription(subscription.toJSON())`; a refused save unsubscribes the browser again. Turning off: `removePushSubscription({ endpoint })`, then `unsubscribe()`.

### 10. A shared device: sign-out and sign-in carry the endpoint

- **Sign-out:** the account page reads the browser's endpoint and passes it to `signOut({ pushEndpoint })`, which deletes it for the signed-in user before ending the session, in the same request, and the page then unsubscribes the browser. One request means a lost connection can't leave the subscription behind after the session ended.
- **Sign-in:** `CodeStep` passes the browser's subscription, if any (endpoint and keys), with `verifySignInCode`. After signing in, the server deletes the subscription if it belongs to another account and the keys match, so a request can't remove someone else's by an endpoint alone and answers `pushKept: false`; the page unsubscribes the browser. The same account's subscription stays.

`authentication` calls the reminders' subscription repository for this; that's a feature-to-feature import of server code, which the layer model allows.

### 11. Logging

- `reminders.push_subscribed` and `reminders.push_unsubscribed` (`info`, user id), also from sign-out and sign-in removals (`reason: 'signed_out' | 'other_account'`).
- `reminders.push_sent` (`info`: user id, reminders, devices).
- `reminders.push_failed` (`warn` or `error`: user id, failure).
- `reminders.push_subscription_gone` (`info`: user id).
- `reminders.push_run_completed` (`info`: sent, devices, left over).
- `reminders.push_run_failed` (`error`).
- Never the endpoint, keys or payload.

### 12. Testing

- **Vitest unit:** the RFC 8291 example and a round trip, the VAPID token verified with the public key, `pushServiceOf`, `pushPayload` (one, several, the 4-line cap, the size bound, no names or amounts), the channel's cap and all-or-none devices.
- **Workers:** the CPU fixture (decision 13), the repository (upsert moving an endpoint, the 5-device cap, anonymise), the push run end to end with the capture transport and with a fake `SendPush` for each failure, the email run unchanged with the channel column, `runScheduled` choosing the job by the cron, the server functions with the allow-list, and sign-in and sign-out removals.
- **Playwright:** a helper `stubPush(page, { permission, supported })` in `e2e/support/push.ts` replaces `Notification.requestPermission`, `PushManager.prototype.subscribe` and `getSubscription` with an `addInitScript` that returns a subscription on `https://fcm.googleapis.com/fcm/send/<random>` with fixed keys, so no real push service is involved. `pushNotifications(request, email)` reads `GET /api/test/push`, and `runReminders` gets `channel`. Tests: the switch's states, turning on and off, sign-out removing it, another account signing in, and a run producing the notification with the right text and path.
- Real delivery (FCM on Android, APNs on an installed iPhone) is a manual check after the deploy.

### 13. CPU first

The first task of the push code group is a Workers test that encrypts and signs 40 messages in workerd and writes the time down, as `due.server.test.ts` does for the decision. Measured (2026-12-09): about 7 ms for 40 messages in the test runner (0.17 ms a message warm, mostly the per-message ECDH key pair and derivation), plus about 1 ms for the token, on a clock that moves in whole milliseconds. That leaves too little of the 10 ms for the D1 queries, the decision and 40 `fetch` calls, so:

- `PUSH_MESSAGES_PER_RUN` is **20**, about 3.5 ms of encryption. Leftovers wait a day, inside the 14–30-day windows.
- The test runner isn't a Worker isolate, so after the first production deploy the push run's CPU time is read in the Workers dashboard (README). If it is well under the limit the cap can rise; if it is near it, the run splits over a third cron.

*Rejected:* one server key pair for the whole run, which would halve the cost: RFC 8291 expects a fresh one per message. A second push cron now: it spends a Cron Trigger before the need is measured.

## Risks / Trade-offs

- **[10 ms CPU per invocation]** → Measured first (decision 13): about 7 ms for 40 messages, so the cap is 20 and the real CPU time is checked after the deploy. The push run has its own invocation, so the email run's CPU isn't shared.
- **[iOS only after adding to the home screen]** → The switch says so where `PushManager` is missing; the guide shows how to add to the home screen.
- **[The address on a lock screen]** → Decided in #193: the kind and address are useful enough to justify it; no names or amounts. The help text and the privacy notice say what shows.
- **[A subscription that changes silently]** → Browsers rarely rotate endpoints; the old one answers 410 and is deleted, the device shows off on the next visit, and the user turns it on again. `pushsubscriptionchange` can be added later.
- **[A session that expires without sign-out keeps the device's subscription]** → It's the same user's device until someone else signs in on it, and that sign-in removes it.
- **[The VAPID private key leaks]** → A leaked key lets someone send to the subscriptions only if they also have the endpoints and keys, which are only in D1. Rotation means every user turns push on again.
- **[Push services in the United States]** → They carry an encrypted payload they can't read; the endpoint itself identifies a browser to its vendor, who already knows it. Named in the notice as recipients.
- **[Up to 20 devices a day]** → Enough for many times today's users, and leftovers wait a day inside 14–30-day windows, as for email.

## Migration Plan

1. The migration adds `push_subscriptions` and `sent_reminders.channel` and swaps the unique index. It runs before the deploy, and the previous version keeps working (decision 1).
2. Before the first production deploy of the push run, `wrangler secret put VAPID_PRIVATE_KEY --env production` with a key from `pnpm push:keys`, and its public half in `env.production.vars.VAPID_PUBLIC_KEY`. A missing secret makes the push run log `reminders.push_run_failed` and the device switch refuse to turn on; email is unaffected.
3. After the first push run in production, read its CPU time in the Workers dashboard (decision 13) and raise or keep the cap.
4. The second cron goes live with the deploy. If the code is rolled back, the old `scheduled` handler runs on both crons, so the cleanup and the email run happen again at 10:00 UTC; that is harmless, because the second email run of a day sends nothing already recorded.

## Open Questions

- None blocking. The exact Swedish and English notification titles go through the translate skill.
