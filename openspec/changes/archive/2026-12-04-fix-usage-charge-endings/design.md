## Context

A flat's usage charges are sequences of monthly periods (`features/usage-charges/`). Ending one stores a period of 0 € from the chosen month, as ending a financing charge does. `usageChargesOfMonth()` (`months.ts`) returns every charge with an amount in the month, 0 included, and three places read it:
- the usage charges by month page (`UsageChargesByMonthPage.tsx`), which lists them all, so an ended charge shows `0,00 €` every month
- the flat details page's _Käyttömaksut_ card, which already filters to charges above 0
- the year summary (`summary.ts`), whose `add()` skips 0-cent items

`usageChargesOfYear()` keeps every month that has a charge, so a flat whose charges have all ended still lists a 0 € month for the rest of time. The charges by month page (`charges.ts`) already does what the usage charges page should: financing charges above 0, an `ended` mark in the first month at 0.

The usage charge change form (`UsageChargeForm.tsx`) uses the charges' messages for the choice (`amounts_charge_change_amount`, `amounts_charge_end`), labels the date `amounts_form_from` (_Voimassa alkaen_) for both choices, and shows one hint about starting (`usage_charge_form_hint`). The financing charge's form (`AmountForm.tsx`) already has its own label for the ending (`amounts_charge_end_from`, _Ensimmäinen kuukausi, jolta ei peritä_).

## Goals / Non-Goals

**Goals:**
- An ended usage charge stops showing on the months after it ended, and its end is visible in the month it ended.
- The ending's date asks the same in the usage charge form as in the financing charge's, and says what is asked.
- An owner about to add a charge that looks like an ended one learns that a price change is made on that charge.

**Non-Goals:**
- Merging usage charges already stored separately.
- Changing what is stored when a charge ends (still 0 € from the chosen month).
- The flat details card and the year summary, which already leave out 0 € charges.

## Decisions

### The `ended` mark is computed in `usageChargesOfMonth()`

`MonthUsageCharge` gets `ended?: true` when its monthly amount is 0 and the month before's is above 0, the same rule as `chargeMonth()` for financing charges. The function keeps returning 0 € charges, so its other readers and their tests don't change; the page filters to `cents > 0` and shows the marks.

Alternative considered: drop 0 € charges in `usageChargesOfMonth()`. Rejected, because the end mark needs the 0 € month, and the "changed" mark already compares with the month before.

### Months that are all 0 are left out in `usageChargesOfYear()`

A month is kept when its total is above 0 or one of its charges is marked `ended`. So the month a charge ends stays even when nothing else is charged, with the mark; the months after it go. `usageChargeYears()` stays as it is: a year still exists from the first period's year, and a year with no months shows the page's empty year text the page already has for a year without months. (Check while implementing whether that text exists; if not, the year shows its total 0 € and no months.)

This follows the user's decision on issue #177 ("left out"), with one interpretation: the first month at 0 is kept when it carries the end mark, so the end isn't lost. The year's sums already leave out charges whose sum is 0.

### The ending's label is the financing charge's

`UsageChargeForm.tsx` labels the date with `amounts_charge_end_from` (_Ensimmäinen kuukausi, jolta ei peritä_) when _Päättyminen_ is chosen, the label the financing charge's ending already has, so both forms ask the same. The financing charge's form doesn't change.

### Hints by the choice

`UsageChargeForm.tsx` shows one hint under the date by the chosen option:
- _Uusi summa_: a new message, e.g. _Hinnanmuutos: maksu jatkuu uudella summalla, ja aiemmat summat säilyvät historiassa._, followed by the date rule of `usage_charge_form_hint`
- _Päättyminen_: a new message, _Käyttömaksua ei peritä tästä kuusta alkaen._

The add form keeps `usage_charge_form_hint`.

### The note about an ended charge like the new one

A pure `endedLike(charges, today, { kind, description })` in `features/usage-charges/` returns the newest ended charge (`isEnded`) of the same kind and, for *other*, the same trimmed description compared with `toLocaleLowerCase('fi')`, or undefined. The add form reads the flat's charges from the view its route already loads (`getUsageCharges`), so no new server call or query. The note gives the charge's name, the day before its 0 € period starts (as the usage charges page's ended list does) and a link to `/properties/$propertyId/usage-charges/$usageChargeId`. Saving is not blocked, and the server doesn't check it.

### Messages and terms

New messages in fi, sv and en with the `translate` skill: the two hints, the note, and the month page's ended mark (_{charge} päättyi_; the charges page's `charges_ended` may be reused if its wording fits). The term bank's `usage_charge` term covers _käyttömaksu_.

## Risks / Trade-offs

- [A month left out hides that nothing was charged] → The month a charge ends stays with its mark, and the usage charges page lists the ended charges with their end dates.
- [The note matches a different service with the same kind, e.g. a second parking space] → It only informs and links; adding goes on.
