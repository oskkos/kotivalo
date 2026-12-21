## Context

`TenancyPage.tsx` renders the cards of the current tenancy and, below them, a row for each other tenancy; its route (`tenancy/index.tsx`) supplies every link and dialog as props. `getTenancies()` already loads each tenancy with its periods, but the leases only for the current one. `getTenancy()` loads any one tenancy with its periods, its deposit return, the flat's others and the user's rights, for the sub-forms (`$tenancyId/edit`, `end`, `rent`, `one-off`, `deposit`, `fees/*`). All of them return to `/tenancy`.

The server already accepts a rent, occupants or fee change on an ended tenancy as long as the date is inside it (`validateTenancyPeriodDate`). Only the ending can't be changed: `endTenancy` refuses a tenancy with an ending, and `cancelTenancyEnding` one whose last rent day has passed. `tenancies` stores the ending in `valid_to`, `notice_given_by` and `notice_date`.

A month's status is computed from the expected rent and the payments (`rent-payments/status.ts`), so a fee added to past months changes their status at once.

## Goals / Non-Goals

**Goals:**
- One implementation of the cards and their actions, used by both pages.
- The dates an ended tenancy is shown on decided in one pure function.
- Correcting an ending with exactly the checks of ending a tenancy.

**Non-Goals:**
- Removing a started tenancy (#277), and cancelling an ending after the last rent day.
- Ending a fixed term early after it ran out: its end date is corrected in the correction form.
- The paid-months notice on the rent and occupants forms. The same function fits them later.
- Merging the two pages' routes or changing what the Tenancy page shows for the current tenancy.

## Decisions

### 1. A route of its own, and the current tenancy stays at `/tenancy`

The new route is `/properties/$propertyId/tenancy/$tenancyId/` (`$tenancyId/index.tsx`). Its loader redirects to `/tenancy` when the tenancy is the current one, so each tenancy has one page and links made without knowing which is current (the change history, the month's payments page) can always point to `$tenancyId`.

The sub-forms know both `tenancy` and `others`, so they return through a pure helper, `tenancyPageLink(propertyId, tenancy, others, today)` in `features/tenancies/`, to `/tenancy` or to the tenancy's own page, without a redirect's second load. A save that changes which tenancy is current (a corrected ending or term) is covered by the redirect in one direction; in the other the owner lands on the Tenancy page, where the tenancy is now in the list.

*Alternative:* `/tenancy?tenancyId=…`. The sub-routes already have the id in the path, and a page that changes by a search parameter gets one title and one scroll position.

### 2. The cards move to a shared component, with their actions

`TenancyCards.tsx` gets the details, occupants, rent, fees, deposit and lease cards from `TenancyPage.tsx`, with a slot for the rent invoice card that only the Tenancy page fills. It stays presentational, as its tests render it without a router. The links and the dialogs (occupants, the two undos) move from the route to `tenancy-actions.tsx` in the feature, which both routes use. This is a refactoring commit of its own: the Tenancy page looks and works as before.

What only the Tenancy page has stays there: the deposit return reminders, the vacancy card, the list of other tenancies, adding a tenant, ending and cancelling, the rent invoice card.

### 3. `shownDay(tenancy, today)` decides the date the cards show

A pure function in `status.ts`: today, but not before the start nor after the last day. `RentCard`, `OccupantsCard`, `FeesCard`, `TenancyRentForm` and `RentExceptionForm` each clamp today to the start by hand now; they use this instead. With it:
- the fees ended before the last rent day are listed as ended, and one that ends on the day after is not
- a period that starts after the last day (only a fee's 0 €) is not shown as an upcoming change
- the one-off form of an ended tenancy opens on its last month instead of this month, which it would refuse

The total is `tenancyMonth()` of the last month, so a full month's amount even when the last month is partial. The words are *Kuukaudessa yhteensä vuokrasuhteen päättyessä*, not "in the last month", because the last month's expected rent is in proportion to its days and would contradict them.

### 4. Reading the page

`getTenancyPage(propertyId, tenancyId)` is `getTenancy()` plus the tenancy's leases and whether it is the current one. The sub-forms keep `getTenancy()`, so they don't read the leases. The getter needs access, not recording rights; `canRecord` decides the buttons, and every write checks it again (`recordOnFlat`).

### 5. Correcting an ending is its own write

`correctTenancyEnding()` in `tenancies.server.ts` goes through `recordOnFlat` and checks, in this order: the tenancy is the flat's (`tenancy_not_found`), it has an ending (`tenancy_not_ending`), `validateEnding()`, the overlap with the flat's other tenancies (`tenancy_overlaps`, the check `validateTenancyDates` uses), a deposit return dated before the new last day (`tenancy_has_deposit_return`), and `stayInside()`. The checks shared with `endTenancy` are extracted, not copied.

The write is one guarded `UPDATE`, `correctEnding()` in the repository: the actor may record, `notice_given_by` is set, `valid_to` is still the one read, `noOverlap`, `paymentsInside` and `rentExceptionsInside`. It returns whether it applied; when it didn't, the server reads again to give the reason, as `updateTenancy` does. Being one statement, it needs no `atomicBatch()`. A rent, occupants or fee change or a deposit return saved by a co-owner between the check and the write is not guarded in SQL, as in the existing ending and correction writes.

It is allowed before the last rent day too, not only after it as #276 asks. A corrected ending can move the last day to the future, and the owner must then be able to correct it again; a rule by date would also make an owner cancel and end again to fix a typo. Nothing in the checks depends on today but the notice date.

Cancelling stays refused after the last rent day. An ending recorded by mistake and noticed late is fixed in two steps: correct the last day to a coming one, then cancel. The reason text of `tenancy_already_ended` tells the owner to add the tenant again; it changes to point to correcting the ending.

*Alternative:* the ending's fields in the correction form. That form changes a tenancy's details against its recorded ending (`tenancy_correction_conflicts_ending`); changing both in one save would need every combination checked, and the form is already long.

### 6. The end form gets a second mode

`EndTenancyForm` takes `editing`: the title *Muokkaa päättymistä*, the save button *Tallenna päättyminen*, the recorded values as defaults, and the last day counted as edited, so changing the notice date or the way doesn't move it. The route is `$tenancyId/ending.tsx`; `$tenancyId/end.tsx` stays for ending. A refused overlap is shown under the last rent day. *Muokkaa päättymistä* follows the wording rule that *Muokkaa* corrects a stored record.

### 7. Paid months a fee reopens

A pure function in `features/rent-payments/`, `paidMonthsReopened({ tenancy, before, after, paid })`, counts the months that have a payment, are paid in full with the periods `before` and not with `after`, using `expectedRent()` for both, so proration, one-off rents and occupants count as they do elsewhere. `withFeeAmount(fees, change)` in `fees.ts` builds the fees `after`: a new fee, a new period, or a corrected latest one.

The fee routes load the months' paid sums (a rent payments server function, the repository adds the read by tenancy) beside `getTenancy()` and give the form a callback that counts. `features/tenancies/` then needs nothing from `features/rent-payments/`, which already imports tenancies; a direct import would make a cycle.

The notice is information, not an error: it says the number and that a missing part the tenant has already paid is added on the month's payments page. It is hidden when the number is 0 and recounted as the amount, the basis or the date changes.

*Alternative:* leaving paid months paid. The status is computed, never stored, and a frozen status would hide a month that is really short.

### 8. Links elsewhere

- The vacancy note on the flat details page shows *Aiemmat vuokrasuhteet* when the flat has had a tenancy that ended; the view already has its date.
- The change history's `tenancy` page links to `$tenancyId` with the change's subject. The new kind `tenancy.ending_corrected` goes in `kinds.ts` and `texts.ts`; `recorded.test.ts` fails without it.
- The add document form, opened from a lease card, returns to the tenancy's page through `$tenancyId`.

## Risks / Trade-offs

- **A fee added afterwards can raise rent late reminders and the warning about unpaid months.** The months become partly paid, so the details page counts them, and a month due in the last 30 days can be mailed or pushed. This is right when the money is missing; the form's notice tells the owner beforehand.
- **Months from older years become partly paid without a warning on the details page**, which covers this and the previous year. The rent payments page shows them.
- **Correcting an ending moves the rent expected of its last month** when the last day is mid-month, so a paid last month can become partly paid or overpaid. Ending a tenancy does the same today; the form doesn't count it.
- **Two taps instead of one to the correction form** from the list. The page between is what owners asked for, and the form stays one tap from it.
- **The refactoring touches the most used tenancy page.** It is a commit of its own with the existing component and browser tests unchanged.

## Migration Plan

No migration. The previous version reads everything the new one writes, so a rollback is safe. The change history may then have rows of the kind `tenancy.ending_corrected`, which the previous version doesn't know; `isChangeKind()` already handles an unknown kind.

## Open Questions

None.
