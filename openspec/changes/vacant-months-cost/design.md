## Context

`collect()` in `src/features/year-summary/summary.ts` already goes through the year's months once. For each month it adds the charge and usage charge items at the holder's share, and it adds the month to `vacant` when no tenancy ran in it (`tenancyMonths()`), the month's charges and usage charges are above 0 and the holder had a share on its first day. The check `{ kind: 'vacant'; months }` reaches the year summary card (a chip), the form 7H page and the PDF, whose words come from `checkText()` in `check-text.ts`.

The charges page (`ChargesPage.tsx`) is loaded with `getRecurringAmounts`, which has no tenancies. Seven routes use that read (the charge amounts pages too). The usage charges by month page (`UsageChargesByMonthPage.tsx`) is loaded with `getUsageCharges`, which already returns the tenancies' dates with their occupants (`OccupiedTenancy`).

## Goals / Non-Goals

**Goals:**

- The vacant months check names their costs per form 7H row and in total, from the same items the rows are counted from, so the two always agree.
- One rule for a vacant month, used by the year summary and both month pages.
- The charges page gets the tenancy dates without adding a query to the other six pages that read the charge amounts.

**Non-Goals:**

- No change to which costs are in the rows. Whether the vacant months' costs are deductible is the owner's call; the summary still counts them.
- No vacant months' total on the month pages. They mark the months, and the year summary has the amounts at the owner's share.
- Tenant fees and rent are not part of it (a vacant month has none).
- The ledger page of #292.

## Decisions

### The costs come from `collect()`'s items

The vacant months' costs are the items whose `source.kind` is `month`, whose month is in `vacant` and whose `row` is not null. They are grouped by row, weighed by part with the existing `weigh()`, and each part rounded once as the rows are. A row's amount is the sum of its parts, and the total is the sum of the rows. The check becomes `{ kind: 'vacant'; months: Month[]; rows: { row: RowNumber; cents: number }[] }`, with rows of 0 left out, in row order.

The capitalised financing charge goes to `outside` with `row: null`, and an untreated one is not added at all, so neither can be in the amounts. That needs no special case.

*Alternative:* computing the amounts again from the charges and usage charge periods. Rejected: that would copy the rules for treatments, one-off months and per-occupant charges that `collect()` already applies.

*Rounding:* a row's vacant amount is rounded per part from the vacant items only, so the row minus the vacant amount can be one cent off from rounding the remaining months on their own. The owner types a figure to the cent either way, and the difference is at most one cent per part.

### A vacant month needs costs in the rows

Today a month counts as vacant when its charges or usage charges are above 0, which includes a capitalised or untreated financing charge. With the amounts shown, such a month would be named with no amount. The rule becomes: the month has items in rows 2.2–2.5 above 0. In practice a vacant month always has a maintenance charge, so the months named don't change for real flats.

### One rule for a vacant month

`vacantMonth(tenancies, month)` in `src/features/tenancies/vacancy.ts`: true when no tenancy's dates touch the month (`monthOf(validFrom) <= month` and `validTo` null or `monthOf(validTo) >= month`). It takes `{ validFrom, validTo }` only, so `SummaryTenancy`, `OccupiedTenancy` and the charges page's tenancy dates all fit. `collect()` uses it in place of `tenancyMonths(tenancy, month, month).length > 0`. It is in `tenancies/` because it is a fact about the flat's tenancies, not about rent; `tenancies/` imports nothing from the features that use it.

### A read of its own for the charges page

A new server function, `getChargesByMonth`, returns what `getRecurringAmounts` returns and the flat's tenancy dates (`{ validFrom, validTo }[]`, no names), read with the tenancy repository after the same access check. Only `charges.tsx` uses it.

*Alternative:* adding the tenancies to `getRecurringAmounts`. Rejected: six pages that don't need them would make one more D1 query on every load.

### The mark on the month pages

Each month row of both pages gets a small *Tyhjillään* label beside the month's name (`vacant_month_mark`), and a sentence under the footnote says what it means: *Tyhjillään: vuokrasuhde ei ollut voimassa kuukauden yhtenäkään päivänä.* The word is the one the year summary's vacant months check and chip use, so one rule has one name in Finnish (the flat's own status, `tenancy_card_vacant`, says *Vapaa*; Swedish and English use one word for both). The mark is the whole flat's, as the pages' amounts are, so it doesn't depend on the reader's share or role.

### The words of the check

The check's explanation (`flat_tax_check_vacant_text`) gets the amounts: *Näiden kuukausien vastikkeet ja käyttömaksut ovat mukana kuluissa: 399,87 € rivillä 2.2, 90,75 € rivillä 2.3 ja 22,50 € rivillä 2.5, yhteensä 513,12 €. Ne ovat vähennyskelpoisia vain, jos asuntoa yritettiin vuokrata.* A row's piece is a message of its own with the amount before the row number, so the two numbers don't run together, (`formatMoney`), joined with `formatList`. The total is left out when there is one row. The chip on the card stays *N kk tyhjillään*. The PDF gets the same words through `checkText()`.

## Risks / Trade-offs

- [The amounts read as advice to take them off] → The explanation keeps saying the costs are deductible when the flat was offered for rent. Kotivalo still counts them in the rows; it doesn't decide for the owner.
- [A partly vacant month is not counted] → A month with a tenancy on any day isn't vacant, so the days without a tenant in a month where a tenancy ends or starts are not in the amount. This is the rule the check already has; dividing by days would be a new tax interpretation, and the rest of the summary doesn't divide charges by days either.
- [The new message's Swedish and English wording] → Reviewed by the `term-critic` agent; a native speaker still has to check them; the term bank has no "vacant" term, and the word follows the vacant months check in each language.

## Migration Plan

No tables or migrations. The new read only adds a query on the charges page. Rolling back means deploying the previous version.

## Open Questions

None.
