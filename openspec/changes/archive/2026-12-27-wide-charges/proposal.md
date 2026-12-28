## Why

A flat's charges are on two pages: the amounts in effect, and the year's months. So are its usage charges. On a computer each is a 720 px column in a window that has room for both, and checking a month against the amounts means going back and forth (issue #323, its seventh step). The board was agreed on 2026-12-26, one page instead of two on a wide screen included.

## What Changes

- From 1200 px, the charge amounts page and the charges page show the same content: the charge amounts on the left, and the months of the chosen year on the right as a table with a column for each charge and the sums.
- The usage charges page and the usage charges by month page do the same, with the occupants as a column. *Lisää käyttömaksu* is at the top of the page there.
- Both addresses of each pair stay, and below 1200 px they are the two pages they are now.
- The usage charges page's list has each monthly amount under the charge's texts instead of beside them, on phones too: in the 340–440 px column the per-occupant text ran over the amount.
- Different from the boards: the year's total card stays above the table, because it has the treatment of the financing charges and the estimate for the whole year.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `recurring-amounts`: a new requirement for the charges and their months on one page.
- `usage-charges`: the same for the usage charges.
- `layout`: the four pages use the 1600 px column from 1200 px.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** none new. The charge amounts page reads what the charges page reads (the tenancies' dates too).
- **Shared components:** `components/AmountsAndMonths.tsx` (new: the two columns), `components/FlatPageHeader.tsx` (a title of its own for wide windows).
- **Features:** `recurring-amounts/` (`RecurringAmountsPage`, `ChargesPage`, `MonthSumsTable.tsx`), `usage-charges/` (`UsageChargesPage`, `UsageChargesByMonthPage`) and their four routes.
- **Messages:** the heading of the occupants' column, in Finnish, Swedish and English.
- **Personal data:** none new.
- **UI screens and the Design canvas:** *1920 · Vastikkeet* and *1920 · Käyttömaksut*.
- **User guide:** `vastikkeet.mdx` and `kayttomaksut.mdx` in three languages.
