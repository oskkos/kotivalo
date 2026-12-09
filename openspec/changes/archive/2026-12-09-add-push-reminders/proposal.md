## Why

Email reminders (#84) reach a landlord only when they read their email. A phone's own notification is seen at once, and is what a landlord who has installed Kotivalo expects. #193 splits push from #84 so email could ship first; this change adds it as a second channel after the same decision, and builds the push infrastructure that the co-owner change notifications (#198) reuse.

## What Changes

- **A device switch:** _Muistutukset tähän laitteeseen_ in the account page's _Ilmoitukset_ section, under the email switch. Turning it on asks the browser for permission (never on page load) and stores a push subscription for this browser; turning it off removes it. The switch shows when the browser can't receive notifications (an iPhone needs Kotivalo added to the home screen, iOS 16.4+) and when permission was denied (undone only in the browser's or phone's settings). A user keeps at most 5 devices; a sixth replaces the oldest.
- **Channels are separate:** email stays the account's switch, push is per device. A user may have push without email. Each channel has its own record of what it sent, so each reminder is sent once and repeated once on each channel the user has.
- **A run of its own at 12:00 Finnish time** (`0 10 * * *` UTC, 13:00 in summer), so a notification doesn't wake anyone, and push gets its own 50 outgoing requests and 10 ms of CPU. The same pure decision (`remindersDue`) as the email run, for the users with a push subscription. At most 20 pushes (devices) a run, because encrypting 40 took about 7 of the 10 ms in workerd; the rest go the next day.
- **The notification:** one a user a day, in the account's language, showing the reminder kind and the flat's address (e.g. _Vuokra myöhässä_ · _Koivupolku 7 A 4_), or the number of reminders with a line each when there are several. No tenant names, no amounts. A click opens the first reminder's page in the app.
- **A shared device:** signing out removes this browser's subscription, and signing in as another account on a browser removes the previous account's subscription, so no one sees another person's notifications.
- **Push services:** a subscription is accepted only to a known push service (Google, Mozilla, Apple, Microsoft), so the Worker never sends requests to an address a user chose. A subscription the push service reports gone (404/410) is deleted.
- **Encryption** of the payload (RFC 8291) and the VAPID signature (RFC 8292) with Web Crypto: the `web-push` npm package needs Node.
- **The Plus card** lists reminders by email and as notifications.
- **Privacy:** the notice and the record of processing name the push subscriptions (kept until turned off, signed out, gone or the account is deleted), the push services as recipients of an encrypted notification they can't read, and the record of sent notifications (60 days, as for email). The data export lists the user's devices with reminders on; account deletion removes them. `PRIVACY_DATE` changes; `TERMS_VERSION` doesn't (decided in #193: the push services are recipients, not processors).
- **The Design canvas** (_Tili_) sketches the _Ilmoitukset_ section with three switches by kind (not built, #84 decided one) and no device switch; this change adds the device switch under the email one in the same style.

## Capabilities

### New Capabilities

None: push reminders extend `reminders`.

### Modified Capabilities

- `reminders`:
  - _Turning email reminders on and off_: the section also holds the device switch.
  - _Who gets a flat's reminders_ and _The tax season email reminder_: the switch that applies is the channel's own.
  - _Each reminder is sent once and repeated once_ and _The record of sent reminders_: per channel.
  - New: turning push reminders on for a device, the browser's support and denied permission, a shared device, known push services only, the reminder notification, and the limits of the push run.
- `plus`: _The Kotivalo Plus card on the account page_ lists reminders by email and as notifications.
- `privacy`: _The privacy notice_ names the push subscriptions, the push services and the record of sent notifications.
- `account-deletion`: _The deleted account is anonymised_ also removes the user's push subscriptions.
- `data-export`: _What the data export contains_ lists the user's devices with reminders on.

## Impact

- **Tables:** a new table `push_subscriptions` (user, endpoint unique, the browser's public key and auth secret, created), cascading from `user`; a new column `sent_reminders.channel` (`email` | `push`, default `email`) with the unique index widened to the channel. One migration; the previous deploy keeps working (it writes `email` by default).
- **Code:**
  - `server/push/`: the encryption, the VAPID token and the push message types, pure over Web Crypto.
  - `platform/push.server.ts`: the sender with `PUSH_TRANSPORT` `capture` | `webpush`, like the mailer.
  - `features/reminders/`: the push run, the notification payload, the subscriptions in the repository, server functions and the device switch.
  - `platform/scheduled.server.ts`: picks the job by the cron.
  - `public/sw.js`: `push` and `notificationclick` handlers. It still caches no data.
  - The account page's sign-out, and sign-in.
  - `features/data-export/`, `features/account/` (deletion), `features/plus/PlusCard.tsx`, `features/privacy/content/`.
- **Config:** a second cron (`0 10 * * *`) in both environments of `wrangler.jsonc` (the account's Free plan allows 5; this makes 4 with the backup Worker's 2); vars `PUSH_TRANSPORT` and `VAPID_PUBLIC_KEY`; the secret `VAPID_PRIVATE_KEY` (a public development value at the top level, as `BETTER_AUTH_SECRET` has); a script to generate the key pair.
- **Test hooks:** `POST /api/test/reminders` gets `channel=push`; a new `GET /api/test/push?to=<email>` returns the captured notifications, open only while capturing.
- **UI:** the account page (Design canvas _Tili_, the _Ilmoitukset_ section) and the Plus card. The notification itself is drawn by the phone.
- **Docs:** CLAUDE.md, README (the production secret and key generation), `docs/privacy/record-of-processing.md`, the user guide's reminders section.
