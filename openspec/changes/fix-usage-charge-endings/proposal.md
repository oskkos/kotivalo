## Why

Issue #177, found in real use: a flat has three usage charges named _Telia netti_, two of them ended. The usage charges by month page lists the ended ones as `0,00 €` every month, so they can't be told apart from the one in effect. Ending a usage charge asks for a date labelled _Voimassa alkaen_, which doesn't say whether it is the first month without the charge or the last with it. And nothing in the forms says that a price change is a new amount on the same charge, so the owner ended the charge and added a new one, splitting its history and year sum.

## What Changes

- **The usage charges by month page:**
  - A month's row lists only usage charges above 0 €, as the charges by month page already does for financing charges. The spec already says "each usage charge above 0"; the page doesn't do it.
  - The month a usage charge ends (its amount drops to 0 after a month above 0) carries the mark _X päättyi_, like the charges' _Hissiremontti päättyi_.
  - A month whose usage charges are all 0 € is left out of the year's months. The month a charge ends is kept when it carries the end mark, so the end is visible.
  - The year's sums keep leaving out charges whose sum in the year is 0 (unchanged).
- **Ending a usage charge:** with _Päättyminen_ chosen, the date field is labelled _Ensimmäinen kuukausi, jolta ei peritä_, as the financing charge's ending already is. What is stored doesn't change: 0 € from that date.
- **Hints by the choice** in the usage charge change form:
  - _Uusi summa_: a price change continues the charge with the new amount, and the earlier amounts stay in its history.
  - _Päättyminen_: the usage charge isn't charged from this month on.
- **A note when adding a usage charge like an ended one:** when the kind (and, for *other*, the description, case-insensitively) matches an ended usage charge of the flat, the add form says when it ended and that a price change is made on that charge, with a link to its form. Adding is not blocked.
- **Not in this change:** merging charges already stored separately. The owner deletes and re-records them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-charges`:
  - "Usage charges of a month": the ended mark, and months whose charges are all 0 left out
  - "The usage charges by month page": only charges above 0, the ended mark
  - "Changing a usage charge": the ending's date label and the hints by the choice
  - "Adding a usage charge": the note about an ended charge like the new one

## Impact

- **Tables:** none added or altered. No migration.
- **Code:**
  - `features/usage-charges/months.ts` (`usageChargesOfMonth`, `usageChargesOfYear`: the `ended` mark and the months left out), its tests
  - `UsageChargesByMonthPage.tsx`, `UsageChargeForm.tsx` (the label, the hints, the note)
  - a pure helper for the ended charge a new one matches, with Vitest tests
  - messages in fi, sv and en with the `translate` skill
- **Other users of `usageChargesOfMonth`:** the flat details page's _Käyttömaksut_ card already shows only charges above 0; the year summary skips 0-cent items. Both are checked by their tests.
- **UI screens:** the usage charges by month page (Design canvas: _VastikeKuukaudetKaytto_), the usage charge add and change forms (_KayttomaksuUusi_). No new canvas screen.
- **User guide:** `kayttomaksut.mdx`.
- **Personal data:** none new.
