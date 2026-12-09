## 1. The column, the table and the repository

- [x] 1.1 `src/server/db/schema.ts`:
  - `user.reminderEmails` (`reminder_emails`, boolean, not null, default `true`)
  - `REMINDER_KINDS = ['rent_late', 'tenancy_ending', 'deposit_return', 'tax_season']`
  - the table `sentReminders` (`sent_reminders`) as in design.md, decision 5, with its unique index
- [x] 1.2 Run `pnpm db:generate` and check that the migration only adds the column, the table and the index. Declare `reminderEmails` in Better Auth's `additionalFields` with `input: false` (`platform/auth.server.ts`), as `colorScheme` is.
- [x] 1.3 `features/reminders/reminder.repository.server.ts`:
  - `recipients()`: one query of the access rows of covered flats (`covered()` from `server/db/plan.ts`) for live accounts with the switch on, with the locale, role and `archived_at`
  - `sentFor(userIds)`
  - `recordStatements(userId, firsts, repeats)` for `atomically()`
  - `deleteOlderThan(date)`
  - `setReminderEmails(userId, on)`
  - `reminderEmailsOf(userId)`
- [x] 1.4 Add `sent_reminders` to the flat deletion cascade test (`CHILD_TABLES` and `fill` in `property.repository.server.test.ts`), and delete the user's rows in `anonymiseStatements`, with a Workers test for the scenario "The record of sent reminders goes with the account".
- [x] 1.5 Workers tests for the repository:
  - `recipients()` leaves out a flat that no one's Plus covers, a deleted account and the switch off
  - it gives a covered flat's owner without Plus of their own
  - the unique index refuses a second record of the same reminder
  - `deleteOlderThan` keeps the record of day 59 and deletes the one of day 60
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/reminders src/features/properties/property.repository.server.test.ts src/features/account`.

## 2. The decision

- [x] 2.1 `features/reminders/limits.ts`: `REMINDER_EMAILS_PER_RUN` (40), `REMINDER_SEND_INTERVAL_MS` (600), `SENT_REMINDER_DAYS` (60), the windows, `REPEAT_AFTER_DAYS` (7) and `TAX_SEASON` (1 to 30 April). A test that the record outlives every window plus the repeat, and that 40 stays below the Free plan's 50 outgoing requests and Resend's 100 a day.
- [x] 2.2 `features/reminders/due.ts`: the kinds' functions `rentLate`, `tenancyEnding`, `depositReturn` and `taxSeason` over a flat's data, reusing `rentMonths`, `monthStatus`, `pendingReturns` and `returnDeadline`. Then `remindersDue(input)`, which applies the recipients' rule, the windows and the sent records as in design.md, decisions 1 and 2, and returns each user's reminders with the day each arose.
- [x] 2.3 Vitest in `due.test.ts`: a `describe` for each requirement whose decision this is, with a `test` per scenario:
  - "Who gets a flat's reminders"
  - "The rent late email reminder"
  - "The tenancy ending email reminder"
  - "The deposit return email reminder"
  - "The tax season email reminder"
  - "Each reminder is sent once and repeated once"
- [x] 2.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/reminders` and `pnpm check:traceability`.

## 3. The email

- [x] 3.1 `server/email/layout.ts`: optional `sections` in `EmailContent` (design.md, decision 7), in HTML and plain text, escaped. Vitest in the layout's tests: escaping, a link only over `http(s)`, a section without links.
- [x] 3.2 Finnish messages for the digest:
  - the subject (`plural`)
  - the intro
  - each kind's line and link label
  - the repeat mark
  - the closing line with the account page link

  Then the Swedish and English ones with the `translate` skill, using the term bank's words (vuokra, vuokrasuhde, vakuus, lomake 7H).
- [x] 3.3 `features/reminders/digest.ts`: a pure `reminderEmail(user, reminders, appUrl)` that builds the `EmailContent` in the user's locale, grouped by flat with the address as the section heading, with the links of design.md, decision 7.
- [x] 3.4 Vitest in `digest.test.ts` for the requirement "The daily reminder email": the scenarios "Two flats in one email" and "The email follows the user's language", the repeat mark, and that the text has no other user's data.
- [x] 3.5 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/server/email src/features/reminders src/messages.test.ts scripts/terms`.

## 4. The daily run

- [x] 4.1 `features/reminders/reminders.server.ts`: `runReminders(deps, today, options)`, as in design.md, decisions 3 and 4:
  - delete the old records
  - load with the fixed queries
  - `remindersDue`
  - sort and cap
  - send sequentially with the pacing
  - record the accepted emails in one batch after every 10 (`RECORD_EVERY_EMAILS`) and at the end, within D1's 50 queries per invocation
  - handle each failure
  - log `reminders.sent`, `reminders.send_failed`, `reminders.build_failed`, `reminders.quota_reached`, `reminders.record_failed`, `reminders.run_completed` and `reminders.run_failed`

  The `options` are `appUrl`, an optional single user for the test hook, and an injectable `sleep` for tests.
- [x] 4.2 `platform/scheduled.server.ts`:
  - `runScheduled(scheduledTime)` runs the cleanup and then the reminders, each catching its own failure
  - the date comes from `isoDateInFinland`
  - `APP_URL` comes from `env`

  `src/server.ts` calls it from `scheduled`. Add `APP_URL` to both environments in `wrangler.jsonc`, run `pnpm cf-typegen`, and check production's value in `src/wrangler-config.test.ts`.
- [x] 4.3 Workers tests in `reminders.server.test.ts`, with `capturedEmails` and `createCaptureLogger()`:
  - the scenarios of "Limits of the daily reminder run" and "The record of sent reminders"
  - "A second run on the same day sends nothing new" and "No email without reminders"
  - the query count stays fixed with 1 and 20 flats
  - a CPU fixture of 100 covered flats that reports `remindersDue`'s time
  - `scheduled.server.test.ts`: a reminders failure doesn't stop the cleanup, and the other way round
- [x] 4.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/reminders src/server/platform src/wrangler-config.test.ts` and `pnpm check:traceability`.

## 5. The setting and the account page

- [x] 5.1 `features/reminders/functions.ts`: `setReminderEmails` (session checked, schema in `schemas.ts`, `reminders.setting_changed` logged), and the account view's `reminderEmails` and `hasCoveredFlat`. Workers tests.
- [x] 5.2 `features/reminders/ReminderSection.tsx`:
  - the _Ilmoitukset_ heading and the switch row _Muistutukset sähköpostiin_ with its secondary line
  - the Plus note when no flat is covered
  - rendered by `AccountPage` after the Plus card

  Messages in fi, then sv and en with the `translate` skill.
- [x] 5.3 `features/plus/PlusCard.tsx`: email reminders in what Plus includes, on both cards. Update `PlusCard.test.tsx`.
- [x] 5.4 Component tests in `ReminderSection.test.tsx` and `AccountPage.test.tsx` for the scenarios of "Turning email reminders on and off" and the changed "The account page".
- [x] 5.5 Playwright in `e2e/account.spec.ts` (or the spec that holds "The account page"):
  - "Reminders are on for a new account"
  - "Turning reminders off"
  - "Without a covered flat the section says reminders come with Plus"
  - the changed "Opening the account page from the flats list"
  - "A Plus user sees Plus" with email reminders

  Run `checkAccessibility` on the page with the section.
- [x] 5.6 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/reminders src/features/account src/features/plus src/messages.test.ts`, `pnpm test:e2e e2e/account.spec.ts e2e/plus.spec.ts` and `pnpm check:traceability`.

## 6. The test hook and the email end to end

- [x] 6.1 `platform/test-inbox.server.ts`: `POST /api/test/reminders?today=…&email=…` (design.md, decision 10), 404 unless capturing, with Workers tests beside the others.
- [x] 6.2 `e2e/support/reminders.ts`: `runReminders(request, email, today)`.
- [x] 6.3 Playwright in `e2e/reminders.spec.ts` under "The daily reminder email":
  - "The email links to turning reminders off": Plus, a tenancy with an unpaid month, the hook for the day after the due date, the email read from the inbox, its rent month link and its account link opened
  - "No email without reminders"
- [x] 6.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/server/platform`, `pnpm test:e2e e2e/reminders.spec.ts` and `pnpm check:traceability`.

## 7. Privacy, docs and CONCEPT

- [x] 7.1 The privacy notice in fi, sv and en (`features/privacy/content/privacy.*.ts`):
  - the reminder setting and the record of sent reminders among the collected data
  - its 60 days among the retention times
  - reminders among Resend's emails, with what they carry

  Change `PRIVACY_DATE`, not `TERMS_VERSION`. Then the test for the scenario "The privacy notice names the reminders", where the notice's other scenarios are tested.
- [x] 7.2 `docs/privacy/record-of-processing.md`: the setting, the record and the reminder emails.
- [x] 7.3 CONCEPT.md: reminders decided (#84), the data model's new column and table. CLAUDE.md:
  - current state
  - the test hook beside the others
  - the e2e helper `reminders.ts`
  - the scheduled handler running two jobs
  - `APP_URL`
- [x] 7.4 Run `pnpm lint`, `pnpm test src/features/privacy` and `pnpm test:e2e e2e/privacy.spec.ts`.

## 8. The user guide

- [x] 8.1 With the `generate-user-guides` skill, add a section or page on email reminders (what is sent, when, to whom, turning them off) and update the account page's guide in fi, sv and en, citing the new and changed requirements with `pnpm guide:hash`, with a capture of the _Ilmoitukset_ section. Add requirements that no page should describe (the run's limits, the record) to `docs/guide/not-in-guide.json` with a reason.
- [x] 8.2 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 9. Checks, review and archive

- [x] 9.1 Run the whole `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability` once.
- [x] 9.2 Run the `pr-review` skill and handle its findings.
- [x] 9.3 `openspec archive add-email-reminders` as the PR's last commit.
