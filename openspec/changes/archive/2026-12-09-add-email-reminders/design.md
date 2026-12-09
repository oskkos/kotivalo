## Context

- Reminders are Plus only and part of Plus at go-live (#89). #84 decided: one digest email a day at most, only when something is new, one repeat a week later while still open, on by default, one switch per user, every owner of a covered flat.
- Everything a reminder needs is already computed by pure functions for the pages:
  - `monthStatus`, `rentMonths` and `rentDueDate` in `features/rent-payments/status.ts`
  - `pendingReturns` and `returnDeadline` in `features/deposits/deposit.ts`
  - the tenancy's `validTo` (a fixed term's end or the recorded last rent day)
  - the ownership periods for the tax season
- `loadPropertyData` (`features/properties/property-data.server.ts`) reads a list of flats' tenancies with their periods, payments and charges with a fixed number of queries per 90 flats: each read by a list of ids runs in chunks of 90 (`MAX_IDS_PER_QUERY`), because D1 binds at most 100 parameters a statement.
- Plus coverage is SQL (`covered()` in `server/db/plan.ts`): a flat is covered when an owner of it has a row in `plus_subscriptions`.
- The app's Worker has one Cron Trigger, `0 3 * * *` (05:00 or 06:00 in Finland), whose `scheduled` handler runs the cleanup (`platform/scheduled.server.ts`). The account's Free plan allows 5 triggers, and the backup Worker uses 2.
- Email goes through `sendEmail()` and `renderEmail()`. `EmailError.failure` is `quota`, `rate_limited`, `rejected` or `unavailable`. `renderEmail` needs the app's origin (`appUrl`), which today always comes from a request.
- Limits that shape the run:
  - **Resend free plan:** 100 emails a day and 3,000 a month, shared with sign-in codes, deletion codes and invitations; 2 requests a second by default.
  - **Workers Free plan:** 50 outgoing requests (`fetch`) per invocation, and 10 ms of CPU per invocation, a cron run included. Waiting on D1 or Resend doesn't count as CPU.
  - **D1 on the Free plan:** 50 queries per Worker invocation, a cron run included; a batch counts as one query. More fail with `Too many API requests by single Worker invocation`. The run shares them with the cleanup's batch before it.

## Goals / Non-Goals

**Goals:**
- The four reminders of the spec, sent once with at most one repeat, as one email a day at most per user.
- The run decides with one pure function over loaded data, testable in Vitest with no database, as the year summary does.
- A fixed number of queries per run for each chunk of 90 flats, whatever the number of users.
- Sign-in codes keep working on a day with many reminders.

**Non-Goals:**
- Web Push (#193). The decision is built so a second channel can follow it, but nothing for push is built here.
- A switch per reminder kind, or reminders per flat. The canvas sketches three switches; #84 decided one.
- The canvas's _Eräpäivä lähestyy_ (charges and bills before their due date) and _Kuukausikooste_ (a monthly income and expense summary).
- Reminders to members with a 0 % share, or to former owners without access.
- A history of sent reminders in the app, and the record in the data export (see decision 6).
- One-click unsubscribe (`List-Unsubscribe` headers with a signed link). The email links to the account page instead. Gmail and Yahoo require one-click unsubscribe only from senders of over 5,000 emails a day.

## Decisions

### 1. One pure decision, `remindersDue()`

`features/reminders/due.ts` exports `remindersDue(input): UserReminders[]`. Its input holds:
- `today`
- the recipients: user, flat, role and whether the user has the flat archived, already filtered to covered flats, live accounts and the switch on
- each flat's `PropertyData`, deposit returns and address
- the ownership periods, needed only in April
- the sent records of those users

For each user it returns the reminders to send today, each with:
- `kind` and `subject`
- the flat
- the details the email shows (tenant, month, amounts, dates)
- whether it is a repeat
- the date it arose, used for ordering

Each kind has its own small function, `rentLate`, `tenancyEnding`, `depositReturn` and `taxSeason`, which returns a flat's situations on `today`. A situation has its subject, the day it arose, and whether it may repeat. One shared step then applies the windows and the sent records:

| Kind | Subject | Arises | First sent no later than | Repeat |
|---|---|---|---|---|
| `rent_late` | `<tenancyId>:<YYYY-MM>` | due date + 1 | due date + 30 | first sent + 7, if still open |
| `tenancy_ending` | `<tenancyId>:<lastRentDay>` | last rent day − 14 | last rent day | none |
| `deposit_return` | `<tenancyId>` | last rent day + 1 | last rent day + 14 | first sent + 7, if still open |
| `tax_season` | `<propertyId>:<year>` | 1 April | 30 April | none |

- **Rent late** reuses `rentMonths` and `monthStatus`. A month is open while its status is `late`, or `partly_paid` after the due date.
- **Deposit return** reuses `pendingReturns`. Its window ends on `returnDeadline`.
- **The ending's subject carries the last rent day**, so a corrected ending is a new situation. Its earlier record simply ages out.

Alternative: store each situation as a row when it arises and mark it done when it closes. That is a second copy of state the pages already compute, which goes stale when a payment is recorded or deleted. Computing from the data each day keeps one source.

### 2. Who gets them: one query, then the rule in TypeScript

`reminderRepository(db).recipients()` reads, in one query, the `property_access` rows of covered flats (`covered()` from `plan.ts`), joined to `user`, for live accounts (`deleted_at` null) with `reminder_emails` on. Each row carries the user's locale, the role and `archived_at`.

`remindersDue` then applies the rule:
- `rent_late`, `tenancy_ending` and `deposit_return` go to rows with the role `owner` and not archived. The role follows the share (`ownership`), so an owner is someone with a share above 0 % today.
- `tax_season` goes to any non-archived row whose user had a share above 0 % on some day of the previous year, read from the ownership periods.

The coverage condition stays the single SQL rule from `plan.ts`, not a copy.

### 3. Loading with a fixed number of queries per 90 flats

`runReminders(deps, today)` in `reminders.server.ts` reads:
1. the recipients
2. the distinct flats' addresses (`propertyRepository`)
3. `loadPropertyData` for those flats (its fixed queries)
4. `depositReturnRepository.forProperties`
5. the ownership periods of those flats, only from 1 to 30 April
6. the sent records of the recipients

Then it calls `remindersDue`. The year summary already uses this pattern (`year-summary.server.ts`).

Each read by a list of flats, tenancies or users runs in chunks of 90 ids (`inChunks`, `MAX_IDS_PER_QUERY`), because D1 binds at most 100 parameters a statement, so the load makes its fixed number of queries once per 90 flats. Up to 90 flats with a tenancy each, in April, it is 16 queries (`REMINDER_LOAD_QUERIES`); a Workers test counts them.

### 4. Sending: paced, capped, send then record

- **Order.** The users are sorted by the earliest day one of their reminders arose, then by user id, and the first 40 are sent (`REMINDER_EMAILS_PER_RUN`).
- **Why 40.** It leaves 10 of the Free plan's 50 outgoing requests for the rest of the invocation, and 60 of Resend's 100 a day for sign-in codes. It is a constant in `features/reminders/limits.ts` with a test that it stays below both.
- **Pacing.** Sends are sequential with `REMINDER_SEND_INTERVAL_MS` = 600 between them, under Resend's 2 a second. 40 emails take about 25 s of wall time, which doesn't count as CPU.
- **Failures:**
  - `rate_limited` waits 2 s and tries once more. If it fails again, it is treated as `send_failed`.
  - `quota` stops the run (`reminders.quota_reached`, `warn`).
  - `rejected` and `unavailable` log `reminders.send_failed` (`warn`, user id) and go on.
  - An email that can't be built is a bug, not the provider: it logs `reminders.build_failed` at `error` with the user id and the error, so it raises a Workers Issue, and goes on.
- **Send then record, ten at a time.** Once a user's email is accepted, `reminders.sent` is logged for them and they wait to be recorded. After every 10 accepted emails (`RECORD_EVERY_EMAILS`) and once at the end of the sends, the waiting users' records are written in one `atomically()` batch: an insert per first send, and an update of `repeated_on` per repeat. If a batch fails, it logs `reminders.record_failed` at `error` with each user's id, the run goes on, and the next run may send those users the same reminders again.

  Why not a batch per email: D1's Free plan allows 50 queries an invocation. The cleanup (1), the old records' delete (1) and the load (16 for up to 90 flats in April) leave 32, fewer than 40 record batches, so from about the 25th email the records would fail after the email was accepted and those users would get the same reminder every day. Ten at a time makes at most 4 record batches; `limits.test.ts` checks that the run's queries stay below 50, and a Workers test that the load makes `REMINDER_LOAD_QUERIES`.

  The trade-off: if the run dies between two batches (the Worker is stopped), up to 10 users whose emails were accepted have no record, and get the same reminders again the next day.

  Alternative: record first, then send. A failed send would then lose the reminders for good, which is worse than a rare duplicate.
- **Leftovers.** Users over the cap are logged as a count in `reminders.run_completed`. They go first in tomorrow's order because their reminders arose earlier.

### 5. Data: a column and a table

- **`user.reminder_emails`:** `integer` in boolean mode, not null, default `true`. It is declared in Better Auth's `additionalFields` with `input: false`, as `colorScheme` is, so a new account gets the default and the session's user carries it.
- **`sent_reminders`** columns:
  - `id()`
  - `user_id`, referencing `user` on delete cascade
  - `property_id`, referencing `properties` on delete cascade
  - `kind` (text: `rent_late`, `tenancy_ending`, `deposit_return`, `tax_season`)
  - `subject` (text)
  - `first_sent_on`, an `isoDate()`
  - `repeated_on`, a nullable `isoDate()`
  - unique (`user_id`, `kind`, `subject`)
- **Cascades.** The table goes into the flat deletion cascade test (`CHILD_TABLES`). The user row is never deleted, only anonymised, so `anonymiseStatements` deletes the user's rows explicitly.
- **Retention.** At the start of each run, one statement deletes the rows whose `first_sent_on` is 60 or more days before `today` (`SENT_REMINDER_DAYS`). A test checks that it exceeds every window plus the repeat (30 + 7). The privacy spec's cleanup requirement lists the sign-in data only, so this statement stays in the reminders run.

### 6. The record of sent reminders is not in the data export

The record holds ids, a kind and two dates, kept 60 days. The email itself is the user's copy of what was sent. The privacy notice names it and its retention, and a request for it goes to support like any other.

Alternative: a CSV sheet in the export. That is easy to add later if someone asks, and it would grow the export spec for a log that expires.

### 7. The email: `renderEmail` sections

- **Layout.** `EmailContent` gets optional `sections: { heading: string; items: { text: string; link?: { label: string; url: string } }[] }[]`, rendered as a heading and a list in HTML and as indented lines in the plain text, escaped like the rest. The digest is one section per flat, with the address as its heading.
- **Builder.** `features/reminders/digest.ts` builds it, pure, with the user's `locale`:
  - messages with `{ locale }`, amounts with `formatMoney(cents, locale)` and dates with `formatDate(iso, locale)`
  - the subject with the number of reminders (`plural`)
  - a closing paragraph that says why the email came, with a link to `/account`
- **Links:**

  | Reminder | Link |
  |---|---|
  | Rent late | the month's payments page |
  | Tenancy ending | the Tenancy page |
  | Deposit return | the deposit return page |
  | Tax season | `/year-summary/<propertyId>` for the year |

- **No personal data in logs.** `reminders.sent` logs the user id and the count.

### 8. The app's address in a scheduled run

`renderEmail` needs the origin, and a cron run has no request. A new var `APP_URL` goes in both environments of `wrangler.jsonc`:
- local: `http://localhost:3000`
- production: `https://kotivalo.app`

`platform/scheduled.server.ts` passes it in, and `wrangler-config.test.ts` checks that production's is the app's domain. The test hook uses the request's own origin instead.

### 9. The scheduled handler runs both, each on its own

`scheduled` in `src/server.ts` calls `runScheduled()`, which awaits `runCleanup` and then `runReminders` with `ctx.waitUntil`. Each catches and logs its own failure, so one can't stop the other. The date is `isoDateInFinland(new Date(controller.scheduledTime))`. At 03:00 UTC it is the same date in Finland all year.

### 10. The test hook

`POST /api/test/reminders?today=<YYYY-MM-DD>&email=<address>` sits beside the inbox in `platform/test-inbox.server.ts`. It answers 404 unless `EMAIL_TRANSPORT` is `capture`, like the others. It runs the reminders for that day, limited to that one account, so parallel e2e tests don't use up each other's 40, and returns the counts as JSON.

The e2e helper is `runReminders(request, email, today)` in `e2e/support/reminders.ts`. A Playwright test then:
1. sets Plus with `setPlus`
2. adds a tenancy with an unpaid month
3. runs the hook for the day after the due date
4. reads the email from the inbox and opens its links

### 11. The account section

`ReminderSection.tsx` sits in `features/reminders/` and is rendered by `AccountPage` after the Plus card, as on the canvas. It has the heading _Ilmoitukset_ and one MUI `Switch` row (_Muistutukset sähköpostiin_, with a secondary line) using the theme's existing `MuiSwitch` override and `line.switchTrack`.

The server function `setReminderEmails` writes at once and logs `reminders.setting_changed`. The account view gets `reminderEmails` and `hasCoveredFlat`, the latter read with `covered()`. When `hasCoveredFlat` is false, the secondary line says reminders come with Kotivalo Plus.

## Risks / Trade-offs

- **[Resend's 100 a day is shared with sign-in codes]** → At most 40 reminder emails a day leaves 60 for codes. Until there are paying users, this is far more than the actual sign-ins. The `reminders.run_completed` counts show when the cap is reached, and then Resend's paid plan or Cloudflare Email Service (Workers Paid) is the next step, as CONCEPT.md §5 notes.
- **[10 ms CPU per cron invocation on the Free plan]** → The decision is linear in flats × months in the windows (at most two months of rent per tenancy, since the window is 30 days). A Workers test runs `remindersDue` on a fixture of 100 covered flats and reports its time, as the year summary's CPU fixture does. If it runs close to the limit, the run is split by user id over the day with a second cron, which the Free plan's 5 triggers allow.
- **[A duplicate email when the record write fails after a send]** → It is logged at `error` and is rare. A duplicate reminder is harmless next to a lost one.
- **[Users over the cap wait a day]** → Their reminders' windows are 14 to 30 days, so a day's wait loses nothing. A tenancy ending reminder that arises on the last day of its window could be missed if a user waits two days running, which needs over 80 users with reminders on two days in a row.
- **[Reminder emails carry tenant names and amounts to Resend in the US]** → This was decided in #84, because it is the user's own address. The privacy notice says so, and Resend already carries invitations with names. `TERMS_VERSION` stays: no new processor, and nothing users agree to changes.
- **[The 1 April date is a choice]** → Pre-filled tax returns arrive in April and are due in May, so 1 April is early enough to check the figures and late enough that December's payments are recorded. It is one constant if it needs to move.

## Migration Plan

- **One migration:** add the column with its default, and create the table and its unique index. It only adds, so the previous deploy keeps working with it applied.
- **First run after deploy:** reminders start the next morning at 03:00 UTC for every covered flat, within the windows. Old unpaid months are not mailed (the 30-day window).
- **Rollback:** deploy the previous version. The column and table stay unused, and no data is lost.

## Open Questions

None. The decisions are in #84's comments of 2026-12-09.
