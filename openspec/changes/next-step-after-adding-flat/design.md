## Context

A new flat is saved by `routes/_authed/properties/new.tsx`, which invalidates the router and navigates to `/`. The flat details page (`FlatDetailsPage.tsx`) already prompts for a tenant when the flat is vacant (`Vacant`, a dashed card with *Lisää vuokralainen* for those with `plan.canRecord`). Its *Vastikkeet* section (`Amounts`) always shows the rows from `amountRows()`, so a flat without charges reads "Ei asetettu" twice, with *Muuta* in the header. A new tenant is saved by `tenancy/new.tsx`, which lands on the Tenancy page. Notices after navigating go through history state (`noticeState()`, `NavigationNotice.tsx`), cleared once shown.

"Owned since" is optional in `newPropertyInput` (`features/properties/schemas.ts`): empty means today, and the form fills in today (`new.tsx`). The rent payment dialog (`RecordPaymentDialog.tsx`) defaults its date to `props.today`; the due date of a month is `rentDueDate(tenancy, month)` in `features/rent-payments/status.ts`.

The tables the funnel reads already exist: `user` (`created_at`, `name`, `deleted_at`), `property_access` (`created_at`), `tenancies`, `rent_payments` and `transactions` (`created_by`), `plus_subscriptions`. The README already runs `wrangler d1 execute kotivalo --env production --remote` by hand for granting Plus.

## Goals / Non-Goals

**Goals:**
- One obvious next step after each flat and each first tenant, from the data, with nothing stored.
- Date defaults that are right when history is entered later.
- Numbers on how far new accounts get, read by hand, with no new data and no new surface in the app.

**Non-Goals:**
- A guided start, a "what next" card, a checklist or any dismissal (#272, "Not included").
- A prompt to split the shares once an invited co-owner joins.
- Recording several months' rent at once.
- An admin page, a scheduled job or log lines for the funnel; drop-off inside a form.
- The Plus purchase and post-purchase views (#185).

## Decisions

### 1. Land on the flat's details page

`new.tsx`'s `onSaved` navigates to `/properties/$propertyId` with the id `createProperty` returns (it returns `{ ok: true, id }` or is changed to). The page then shows the vacant box and the charges prompt: the two next steps are on one screen, with no new component. Alternatives: a "what next" card on the list (rejected in exploration: needs a dismissal, and a vacant flat would keep it forever), or chaining the forms with `from=` return parameters (more routes changed, and the charges have no clear end).

### 2. The charges prompt replaces the rows, from the data

`Amounts` shows a prompt when `view.amounts.maintenance_charge.length === 0 && view.financingCharges.length === 0` and `view.plan.canRecord`. The test is a pure helper, `neverHadCharges(view)` beside `amountRows()`, so the Tenancy page uses the same rule (decision 3). "Never had" counts every period, also a future one, so setting a charge dated next month ends the prompt at once. The prompt replaces the rows card and *Vastikkeet kuukausittain* (zero so far) and hides the header's *Muuta*, so a flat without charges shows no more than it does today: one card, in the vacant box's dashed style, with one line and *Lisää vastikkeet* to `/properties/$propertyId/amounts`. A flat that truly has no charges (a detached house) keeps the prompt, which takes the place of the two "Ei asetettu" rows it would show anyway; nothing to dismiss. Usage charges stay out of the rule: the *Käyttömaksut* section right below already says there are none and opens its page.

Alternative: open the maintenance charge form directly (`amounts/maintenance_charge`). Rejected: the charge amounts page is where the financing charges and their treatment are, and its back link returns to the flat.

### 3. The pointer after a new tenant is history state

`tenancy/new.tsx` navigates with `state: { tenantAdded: true }`. The Tenancy page shows the card when the state is set and its view says the flat never had charges, then clears the state with `replace`, as `NavigationNotice` does, so a reload or a return doesn't show it again. The Tenancy page's loader (`getTenancyPage`) gets `neverHadCharges: boolean`, computed by the same helper from the charge periods it reads with one more query (`recurringAmountRepository` periods of the flat, existence only). A snackbar was rejected: the card has two links and must not vanish after six seconds. A search parameter was rejected: it would survive a reload and a shared link.

The card is a small component in `features/tenancies/` (`ChargesNextCard.tsx`) with *Lisää vastikkeet* and *Lisää käyttömaksut*, because the Tenancy page has no usage charges section of its own.

### 4. "Owned since" is required and starts empty

`newPropertyInput.ownedSince` becomes required: an empty string gives `date_invalid` (the reason empty and malformed dates share elsewhere), and `new.tsx` passes `ownedSince: ''`. The hint (`property_owned_since_hint`) stays. Alternative: keep today with a stronger hint. Rejected: a hint is easy to read past, and the cost of a wrong date is a wrong form 7H, found late. Typing today's date for a flat bought today is a small price.

The e2e helper `fillInFlat` fills in a fixed date (`1.1.2020`, typed in the test's locale format) when the test gives none, so the 33 files that use `addFlat` don't change. The guide's demo uses the same helpers.

### 5. The payment date defaults to the due date, capped at today

`RecordPaymentDialog` gets the month's due date as a prop (`dueDate`, from `rentDueDate()` where its callers already have the tenancy) and defaults to `min(dueDate, today)`, a pure helper `defaultPaidOn(dueDate, today)` in `features/rent-payments/`. The first month's due date is already no earlier than the tenancy's start. The server's rules don't change. Alternative: the first of the month. Rejected: the due date is the most likely day, and the year boundary case (January rent paid in December) is no worse than today's default.

### 6. The funnel is one aggregate SQL query run by a script

`scripts/funnel/query.ts` exports `FUNNEL_SQL`, one `SELECT` with CTEs: per live account its creation month (`strftime('%Y-%m', created_at / 1000, 'unixepoch')`, UTC), whether it came by an invitation (its earliest `property_access` row is on a flat where another account's row is older), and one `EXISTS` flag per step; then `GROUP BY` month and kind, with `SUM` of the flags, limited to the twelve latest months; deleted accounts counted per month. Only counts leave the database. The SQL is SQLite's, which is fine in a script that only runs against D1; the app's rule against database-specific SQL doesn't apply, and the file says so.

`scripts/funnel.ts` (`pnpm funnel`) runs `pnpm exec wrangler d1 execute kotivalo --env production --remote --json --command <FUNNEL_SQL>` with `execFileSync` (no shell), parses Wrangler's JSON and prints the table with `formatFunnel(rows)` from `scripts/funnel/table.ts`, a pure function. The command is built by `funnelCommand()`, so a test checks it without running it.

Tests: `scripts/funnel/table.test.ts` (unit) and `scripts/funnel/query.server.test.ts` (Workers), which fills a migrated local D1 with accounts and runs `FUNNEL_SQL` through `env.DB.prepare`. The Workers project's `include` in `vitest.config.ts` gains `scripts/**/*.server.test.ts`. A test also checks that the SQL is a single `SELECT` with none of the writing keywords.

Alternatives: a daily log line from the existing 03:00 job (no new cron, but logs last seven days and the numbers would have to be collected), or a page for the operator (needs an admin role, a new authorization surface). Rejected for now; the script is enough to read the numbers when they are needed.

### 7. Messages and terms

New Finnish messages: the charges prompt's line and *Lisää vastikkeet* (`amounts_prompt_text`, `amounts_prompt_add`), the tenancy card's title, line and two links (`tenancy_charges_next_*`). They use the term bank's *vastike* and *käyttömaksu*; the Swedish and English ones are written with the `translate` skill. The funnel's table is English text in a developer script, not a message.

## Risks / Trade-offs

- [The prompt stays on a flat that has no charges at all] → It takes the place of two "not set" rows, so the page isn't louder than today; an owner of a detached house can set the maintenance charge to 0 € to end it, which the guide mentions.
- [An e2e test or guide capture relies on landing on the list after `addFlat`] → The helper returns to `/` itself after saving, so callers keep their state; the details page is checked in its own tests.
- [Tests that record a payment without changing the date and expect today] → They are updated in the same commit; the spec's scenarios say the new dates.
- [The funnel's month is UTC] → An account created between 00:00 and 02:00 or 03:00 Finnish time on the first of a month counts in the previous month; negligible for counts.
- [The funnel reads production with the operator's full Cloudflare sign-in] → The query only reads, a test checks that, and the README says to run only `pnpm funnel`; an API token limited to D1 read is enough and the README suggests it.
- [Small numbers] → With a few dozen accounts the percentages are noise; the table shows the counts first and the README says so.
- [Invitation detection by access order] → An account that added its own flat before accepting an invitation counts as not invited, which is what the row means; an account whose inviter's flat was deleted no longer counts as invited.

## Migration Plan

No schema change. Deploys as usual; rolling back is safe, because nothing new is stored. After the merge the operator runs `pnpm funnel` once and records the numbers in #272.

## Open Questions

- None blocking. The Swedish and English wording of the new messages waits for a fluent speaker's review, as with earlier changes.
