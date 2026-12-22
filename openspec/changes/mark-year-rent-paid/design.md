## Context

A month's status, expected rent and missing amount are computed by `rentMonth()` / `rentMonths()` (`rent-payments/status.ts`) from the tenancy's periods and the payments. `RentPaymentsPage` gets every tenancy and payment of the flat in one view and picks a year from them in the browser, so it already has everything the confirmation shows.

A payment is written by `rentPaymentRepository.record()`: one guarded `INSERT … SELECT` that checks the recording right and that the tenancy runs in the month. It doesn't look at the month's other payments, because a month may have several. Writing the same month twice therefore succeeds twice.

`monthsNotFullyPaid()` drives the warnings and covers only this and the previous year.

Constraints:
- D1 has no interactive transactions. A batch rolls back on an error, but a guarded statement that matches nothing is not an error.
- The Workers Free plan allows 50 D1 queries per invocation. Every statement of a batch counts (as in the test "the heaviest saves stay within D1's 50 queries an invocation with the record").
- A statement has at most 100 bound parameters.

## Goals / Non-Goals

**Goals:**
- What the user confirmed is exactly what is recorded, or nothing is.
- No month paid twice by a double tap or by two people at once.
- One change and one notification per action.

**Non-Goals:**
- All years or all flats at once, and undoing a whole year.
- Choosing another payment date in the confirmation. A month with another date is left out and recorded on its own.
- Changing the warnings or `monthsNotFullyPaid()`.

## Decisions

### The months to mark: one pure function for the page and the server

`monthsToMark({ tenancies, payments, today, year })` in `status.ts`:
- runs `rentMonths()` over the year;
- keeps the rows that are `late` or `partly_paid` with `dueDate < today`. The date matters for `partly_paid`, which a month can be before its due date;
- returns them oldest first, all of them.

The page counts them for the button (at least two) and passes the first `MAX_MONTHS_TO_MARK` (24) to the dialog. The server uses the same function, so both sides agree on what may be marked. As the due date is in the past, the payment date is always the due date and never in the future.

Two is the limit because a single month already has its own form, which asks for the date.

### The browser sends the amounts it showed, and the server compares

Input: `{ propertyId, year, months: { tenancyId, month, amount }[] }`, 1–24 months with no duplicates, `amount` in cents. The server:
1. reads the tenancies with their periods and the payments;
2. computes `monthsToMark()` for the year;
3. refuses with `rent_payments_changed` unless every sent month is among them with the same missing amount;
4. takes the payment date from its own row, never from the input.

This one comparison covers a changed rent, a changed fee, a month paid in between, a repeated save, a month outside the tenancy and another flat's tenancy. One reason is enough: the answer is always to look at the list again.

Alternative considered: send only the months and let the server compute the amounts. Rejected: a rent corrected in another tab would record amounts the user never saw.

### All or none: the first statement carries the guard, the rest depend on it

The comparison leaves a short gap between the read and the write. `rentPaymentRepository.recordMonths()` closes it in one `atomicBatch()`:
- **The first insert** is guarded by the recording right (`mayRecordOn`) and by the state read:
  - the number and the sum of the flat's payments for months in the year are still those that were read;
  - each tenancy concerned is still the flat's, with the same `valid_from` and `valid_to`. This is one count of the tenancies whose id and dates, joined into one text, are among those read: one bound parameter a tenancy, so that 24 months of 24 tenancies stay within the 100 a statement may have.
- **Every other insert** is guarded by `EXISTS` the first insert's payment id.

If the first applies, all do; if not, none does. `applied(first)` gives the outcome. The deposit return writes its payments the same way, guarded by the return's id.

A miss is explained by `recordOnFlat` as for the other writes: a lost right first, then `rent_payments_changed`.

A rent period corrected inside the same gap is not caught. The window is milliseconds and the result is a payment of the amount the user confirmed, so a guard on the periods isn't worth its queries.

Alternatives considered:
- *A guard per month* ("the month's sum is unchanged"), skipping the months that changed. Rejected: the user would confirm twelve months and get eleven, and would have to be told which.
- *One multi-row insert.* It saves queries, but twelve rows with their guards come near 100 parameters, and two tenancies in a year go over.

### At most 24 months a save

One statement a month plus the reads, the session, the change and the notification has to stay under 50 queries. A normal year has 12 months, 13 or 14 with a tenant change. More than 24 needs a tenant change in nearly every month, so the dialog lists the oldest 24 and the button stays for the rest. A Workers test counts the queries of a save of 24 months, with the same counting proxy as in `tenancies.server.test.ts`. If it is over 49, lower the limit, not the test.

### The dialog

`MarkYearPaidDialog.tsx`, opened by an outlined button on the rent payments page, between the unpaid warning (or the received card) and the months.
- **Rows:** a checkbox per month, 44 px high, with the month's name and the amount. The tenant's name is a heading of a group when there are two tenancies. A partly paid month says that the amount is the missing part.
- **A row per month**, not per run of months with the same rent ("5 × 700,00 €"): leaving out a single month has to be possible, and a rent change shows as well in twelve amounts under each other.
- **State:** the months left out, keyed by tenancy and month. The rows themselves come from the page's view. After `rent_payments_changed` the route is invalidated, the list and the total follow the new data, and what the user left out stays left out. The page keeps the dialog mounted while it is open, also when fewer than two months remain. If none is left, saving is disabled.
- **Buttons:** *Peru* and *Tallenna maksut*, disabled while submitting and with nothing ticked.
- A failure shows as `ReasonAlert` in the dialog, a connection failure through `failureReason()`.

### One change in the history

- **Kind:** `rent_payment.year_recorded`, logged and recorded once through `recordChange` with `payments: <count>`. The subject is the oldest marked month's payment.
- **Why a payment as the subject:** a change stores only its kind and its subject's id, so the year has to come from the subject. With a payment, it comes from its month with no schema change. If that payment is deleted, the row shows only its text, as every other change does.
- **Page:** a new `ChangePage` `payment_year`, linking to `/properties/$propertyId/rent` with `search: { year }`. `ChangeLink` gets that member.
- **Details:** `changeView()` turns the payment into `{ type: 'payment_year', year }` for this kind, so that the single payment's amount is not shown as the year's.
- **Notification:** the title is the change's text, *Vuokrat merkitty maksetuiksi*, with no change in the notifications.
- The previous version ignores a kind it doesn't know, so a rollback is safe.

## Risks / Trade-offs

- **Rent that was never paid is marked as paid** → the button never saves by itself, every month is listed, and a month can be left out. For the current year the warning about unpaid months stays above the button.
- **The due date gives the wrong tax year** (January's rent paid in December) → the confirmation says so. The app can't know it.
- **A year is marked before the old rents are entered** → each month's amount is shown, and the guide gives the order. The app doesn't detect it afterwards.
- **Undoing a wrong year takes twelve deletions** → accepted for the first version. Reopen if it happens in practice.
- **Fifteen years are fifteen confirmations a flat** → accepted: each year's total can be checked against the old spreadsheet or tax return.

## Migration Plan

No migration. Deploying adds the action; rolling back removes it, and the payments recorded stay as ordinary payments.

## Open Questions

None.
