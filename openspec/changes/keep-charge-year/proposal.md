## Why
On a wide screen the charge amounts page and the usage charges page show a year's months beside the amounts (#323). Two things break there: choosing a year opens another page, so a keyboard user loses their place, and changing an amount while an earlier year is shown returns to the current year.

## What Changes
- Choosing a year stays on the same page, with the year in its address and the focus on the chosen year.
- The forms opened from these pages return to the year that was shown, whether saved or closed.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `recurring-amounts`: the year of "The charges and their months on one page on wide screens".
- `usage-charges`: the year of "The usage charges and their months on one page on wide screens".

## Impact
The routes under `amounts/` and `usage-charges/`, `useAmountActions` and `usageChargeLinks`. No data, server function or phone layout changes.
