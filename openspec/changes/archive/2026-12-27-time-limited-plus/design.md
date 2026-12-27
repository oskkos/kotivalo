## Context

A user has Plus when `plus_subscriptions` has a row for them, and ending Plus deletes the row (`server/db/schema.ts`). Many readers rely on that: `hasPlus()` and `covered()` in `server/db/plan.ts`, which are part of every write's guard, the plan repository, the reminders and the funnel. A grant by hand is an SQL command in the README, with no end. The daily cleanup (`server/db/cleanup.ts`, 03:00 UTC) already deletes what has expired and logs the counts.

## Goals / Non-Goals

**Goals:**
- One command per tester, and nothing to remember afterwards.
- No change to how the app decides who has Plus.

**Non-Goals:**
- A trial the user starts, the end shown in the app, a notice before the end, and buying during a trial (proposal, "Not included").

## Decisions

### 1. The cleanup deletes an ended grant; readers don't compare times

`plus_subscriptions` gets `expiresAt: instant('expires_at')`, null for a grant without an end and for a paid subscription. `cleanupStatements()` gets a sixth delete: `source = 'manual'` and `expires_at <= now` (null never matches), and `CleanupCounts` gets `plus`.

Alternative: every reader also checks `expires_at > now`, so Plus ends on the second. Rejected: it adds a time to the guard of every write (already near SQLite's nesting limit) and to every reader, and one forgotten place would disagree with the rest. Up to a day of extra Plus harms no one. If the cleanup fails, the next day's run ends the grant and the monitor alerts on `privacy.cleanup_failed`.

### 2. A paid subscription replaces a grant with an end

The Plus insert in `billingRepository.sync()` uses `onConflictDoNothing()`. It becomes `onConflictDoUpdate` that sets the source `stripe`, the new `granted_at` and a null `expires_at`, only where the stored `expires_at` is not null. A purchase is refused while a grant is on, so this happens only when the grant is made while a payment page is open; without it a paying user would lose Plus at the trial's end. A grant without an end still outlives the subscription.

### 3. The script writes one guarded statement through Wrangler

As the funnel does (`scripts/funnel/`), pure parts and a thin entry:
- `scripts/plus-grant/arguments.ts`: parses the address and the days. The address is lowercased, as Better Auth stores it, and only a conservative set of characters is allowed, without quotes, because `wrangler d1 execute --command` takes no parameters.
- `scripts/plus-grant/query.ts`: `grantSql(email, now, expiresAt)`, an `INSERT … SELECT id … FROM user WHERE email = … AND NOT EXISTS (a plus_billing row whose status gives Plus) ON CONFLICT (user_id) DO UPDATE … WHERE plus_subscriptions.source = 'manual' RETURNING expires_at`. No returned row means that nothing was granted; the message names both reasons, no account or a paid subscription. The billing row is checked too, because a paying user can have a grant without an end (decision 2), and an end on it would take their Plus away.
- `scripts/plus-grant/run.ts`: runs it with `--env production --remote --json` and prints the result. `Run`, `wranglerError()` and `parseWranglerOutput()` move from `scripts/funnel/` to `scripts/wrangler.ts` for both.

`execFileSync` runs Wrangler without a shell. `granted_at` is set on a new grant only, so it keeps saying when the user first got this Plus.

Alternative: only a longer SQL command in the README. Rejected: it is easy to get wrong on a phone or in a hurry, and it doesn't tell when nothing was granted.

### 4. The data export and the privacy documents

The plan repository also returns the end, and the export's account file gets a column for it, _Plus päättyy_, beside _Plus alkaen_: the subscription's own end keeps its column, because a user can have an ended subscription and a grant. The privacy notice's *Kotivalo Plus* item says also when a granted Plus ends, in the three languages, with a new `PRIVACY_DATE`; the record of processing (1.6) gets the column and the retention.

## Risks / Trade-offs

- [A tester with several flats loses recording on all but one when the trial ends] → The free tier's usual rule: nothing is deleted and they choose the active flat. The operator tells the end date when granting.
- [The operator gives the wrong address, or the tester has not signed up yet] → The command fails and says that nothing was granted.
- [Granting to an account whose Plus was meant to be permanent gives it an end] → It is what the command is for; the README says how to grant without an end again.
- [A purchase made while a grant is on, and then withdrawn or ended before the grant's end, leaves the user on the free tier] → Accepted: a purchase is refused while a grant is on, so it takes a payment page opened before the grant, and the operator can grant again.

## Migration Plan

The migration adds a nullable column and runs before the new code. The previous version ignores it, so a rollback is safe: grants with an end then stay until the new version is back. Grants made with the README's command before the deploy get their end by running `pnpm plus:grant` for each.

## Open Questions

None.
