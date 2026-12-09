## Why

Reminders are part of Kotivalo Plus at go-live (#89), and nothing tells a landlord today that rent is late, that a tenancy is about to end or that a deposit return is due unless they open the app. This change adds them as one email a day at most (#84). The phone's own notifications come later, in #193, as a second channel after the same decision.

## What Changes

- **Four reminders**, each computed from data Kotivalo already has, with the pure functions that the pages use:
  - **Rent late:** a month's rent is not fully paid the day after its due date (`monthStatus`: late or partly paid).
  - **Tenancy ending:** a tenancy's last rent day is 14 days away or nearer.
  - **Deposit return due:** a tenancy with a deposit has ended and no return is recorded (`pendingReturns`), within the 14-day deadline.
  - **Tax season:** on 1 April, the previous year's form 7H figures are ready in the year summary, for an owner who had a share above 0 % in that year.
- **Who gets them:** every owner with a share above 0 % of a flat that Plus covers, who has reminders on and hasn't archived the flat. Members with a 0 % share don't. A flat Plus doesn't cover gets none.
- **When:** a reminder is sent once, on the first daily run after its situation arises, and repeated once a week later while it is still open (rent still unpaid, deposit return still not recorded). A situation that arose more than its window ago is never sent: turning reminders on or getting Plus does not mail old unpaid months.
- **One email a day at most:** a digest of the user's new reminders across their flats, grouped by flat, with the details the user sees in the app (flat, tenant, month, amount, dates) and a link to the page where each is handled. No email on a day with nothing new. In the recipient's language.
- **The setting:** a toggle _Muistutukset sähköpostiin_ in a new _Ilmoitukset_ section on the account page, on by default. The email links to it. Without a covered flat the section says that reminders come with Kotivalo Plus.
- **The daily run** is part of the existing Cron Trigger (`0 3 * * *`), after the cleanup, with no new trigger. It sends at most 40 emails a run: the Free plan allows 50 outgoing requests a run, and Resend's 100 emails a day are shared with sign-in codes. What is left over goes the next day. A quota failure stops the run.
- **A record of sent reminders** (`sent_reminders`), so a rerun or the next day doesn't send the same reminder again; kept 60 days.
- **The Plus card** on the account page lists email reminders among what Plus includes.
- **Privacy:** the privacy notice and the record of processing name the reminder setting, the record of sent reminders and its 60 days, and that reminder emails carry flat and tenancy details through Resend. `PRIVACY_DATE` changes. `TERMS_VERSION` does not: nothing users agree to changes, and #185 raises it with the terms of sale.
- **The Design canvas** (_Tili_) sketches three separate toggles under _Ilmoitukset_ (_Vuokra myöhässä_, _Eräpäivä lähestyy_, _Kuukausikooste_). This change has one toggle for all, as decided in #84; the canvas's _Eräpäivä lähestyy_ (charges and bills before their due date) and _Kuukausikooste_ are not built.

## Capabilities

### New Capabilities

- `reminders`: email reminders for Kotivalo Plus.
  - turning them on and off on the account page
  - who gets a flat's reminders
  - the four reminders and when each arises
  - sending once, the one repeat, and the windows
  - the daily email and its content
  - the daily run's limits and failures
  - how long the record of sent reminders is kept

### Modified Capabilities

- `account`: _The account page_ shows the _Ilmoitukset_ section.
- `plus`: _The Kotivalo Plus card on the account page_ lists email reminders among what Plus includes.
- `privacy`: _The privacy notice_ names the reminder setting, the record of sent reminders, how long it is kept, and the reminder emails among Resend's.
- `account-deletion`: _The deleted account is anonymised_ also removes the user's record of sent reminders.

## Impact

- **Tables:** `user.reminder_emails` (a new boolean column, default on) and a new table `sent_reminders` (user, flat, kind, subject, first sent, repeated), cascading from both `user` and `properties`. One migration; it adds only, so the previous deploy keeps working.
- **Code:** a new feature folder `features/reminders/` (the pure decision and the digest, the repository, the run, the toggle's server function and the account section); `platform/scheduled.server.ts` runs the reminders after the cleanup; `server/email/layout.ts` gets sections of items with links; `features/account/` (the section, deletion); `features/plus/PlusCard.tsx`; `features/privacy/content/`.
- **Config:** a new var `APP_URL` in both environments of `wrangler.jsonc`, because the scheduled run has no request to take the app's address from (`pnpm cf-typegen`).
- **Test hook:** `POST /api/test/reminders?today=<date>`, open only while capturing like the test inbox, runs the reminders for a given day so Playwright can read the email.
- **UI:** the account page (Design canvas _Tili_, the _Ilmoitukset_ section) and the Plus card. No other screen changes.
- **Docs:** CLAUDE.md (current state, the test hook and e2e helper), CONCEPT.md (reminders decided), `docs/privacy/record-of-processing.md`, the user guide's account page and a section on reminders.
- **Quotas:** up to 40 reminder emails a day out of Resend's 100; see design.md for why that leaves enough for sign-in codes.
