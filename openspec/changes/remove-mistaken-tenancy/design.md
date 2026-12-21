## Context

`removeTenancy()` (`features/tenancies/tenancies.server.ts`) removes a tenancy only before its start day. The repository write `removeNotStarted()` is one guarded `DELETE`:
- the actor may record on the flat (`ownTenancy`, which includes the plan rule)
- `valid_from > today`
- no `rent_payments` row

Everything else hangs on `ON DELETE CASCADE`: rent periods, one-off rents, occupants, tenant fees and their amounts, the deposit return and its rent payments. A lease's `tenancy_id` is set to null. The correction form offers *Poista vuokrasuhde* only when `validFrom > today` (`$tenancyId/edit.tsx`), and `RemoveTenancyDialog` names the tenant and the start date.

Since #276 every tenancy has its own page with *Muokkaa*, so the correction form, and with it the removal, is within reach for any tenancy.

## Goals / Non-Goals

**Goals:**
- Remove a tenancy of any dates when no money is recorded on it.
- Never let the cascade delete a rent payment or a deposit return. The guard is in the statement, not only in the check before it.
- A confirmation that says what goes, what stays, and when ending is the right action instead.

**Non-Goals:**
- Erasing a former tenant's personal data at their request (a separate need, to be decided).
- Undoing a removal, or keeping a removed tenancy anywhere: the change history keeps only the kind and the subject id, as today.
- Removing a tenancy together with its payments in one step.

## Decisions

### 1. One guarded `DELETE`, the date guard replaced by a deposit return guard

`removeNotStarted()` becomes `removeMistaken(actorId, propertyId, tenancyId)`. The statement keeps `ownTenancy` and `NOT EXISTS (rent_payments …)`, drops `valid_from > today`, and adds `NOT EXISTS (deposit_returns …)`. A return's kept rent is stored as rent payments, so the payment guard alone would already refuse a return that kept rent. A return that kept only damage, or nothing, has no payments, though, and the cascade would delete it. Hence its own guard.

The `today` parameter goes; nothing in the write depends on the date any more.

*Alternative:* turn the foreign keys of `rent_payments` and `deposit_returns` to `RESTRICT`. Rejected for this change:
- it needs a table rebuild in SQLite (a breaking migration)
- deleting a flat relies on the cascade from `properties` down through `tenancies`
- D1 would report a failed statement, not a guarded write that applied nothing

The statement guard is the pattern every other write here uses.

### 2. Reasons and their order

The server function reads the tenancy, its deposit return (`depositReturns.forTenancy`) and its payment months (`tenancies.paymentMonths`) in parallel, then:
- not the flat's → `tenancy_not_found`
- a return → `tenancy_remove_has_deposit_return` (new; its text says to delete the return first, which also removes the rent it kept)
- payments → `tenancy_has_payments` (as today)
- else write. A write that applied nothing reads the same three again and gives the first that holds, through `missed()`. If none holds, the actor's right changed meanwhile and `recordOnFlat` gives its reason.

The return goes first because deleting it takes its payments with it. When both are recorded, pointing to the payments first would send the owner to delete payments the app refuses to delete on their own ("Correcting and deleting a deposit return").

`tenancy_already_started` is no longer returned. The reason, its two messages in three languages and its `reasonText` entry are removed. A page loaded before the deploy that still sends a removal of a started tenancy gets it done if no money blocks it, which is the new rule anyway.

### 3. The form offers removal for every tenancy

The edit route passes `onRemove` whatever the dates. The dialog gets the tenancy's dates (`datesLabel()` in `labels.ts`: `1.6.2023–28.2.2025`, or `1.1.2027 alkaen`) and whether its start day has come (`validFrom <= today`, today from the loader). Its text is built from:
- `tenancy_remove_text` (`{name}`, `{dates}`): the tenancy is removed for good with its rent, occupants and fees, and its leases stay on the flat without a tenancy
- `tenancy_remove_started`, only when started: if the tenancy really ended, end it instead; removing is for a tenancy added by mistake

The variables of `tenancy_remove_text` change (`date` → `dates`), in all three languages at once, which `messages.test.ts` checks.

The removal stays in the correction form rather than becoming a button on the tenancy's page. Removing is rare and destructive, and the form is where the other "this was entered wrong" actions are. The page's buttons are for the tenancy's life: rent, occupants, fees, ending.

### 4. What else a removal touches

These rows reference a tenancy without a foreign key; a removal leaves them, as it does today before the start day:
- **The change history:** rows keep the subject id. A change whose tenancy is gone opens nothing, as "How a change reads" already says ("while that still exists").
- **The reminder log:** the `<tenancyId>:<month>` rows of the sent reminders are cleared by the daily cleanup after 60 days. No reminder is sent for a tenancy that no longer exists.

The year summary and the statistics lose nothing taxable, because a tenancy with payments can't be removed. The occupancy rate and the expected rent change, which is the point.

## Risks / Trade-offs

- [An owner removes a real tenancy instead of ending it.] → The confirmation for a started tenancy says to end a tenancy that really ended. A removal is recorded in the change history for co-owners on Plus, and logged. Without payments nothing taxable is lost, and the details can be entered again.
- [A tenancy whose only recorded money is its deposit amount (no return) is removed.] → The deposit amount is part of the tenancy, not money received as income. It goes with the tenancy, as everything entered on the tenancy does.
- [A concurrent payment between the read and the write.] → The statement refuses it; scenario "A payment recorded meanwhile blocks the removal" has a Workers test that records the payment through a repository wrapper between the read and the write.

## Migration Plan

No schema change. The deploy changes the server rule and the form together. Rollback is safe: the previous version refuses started tenancies again, and nothing stored depends on the new rule.

## Open Questions

None.
