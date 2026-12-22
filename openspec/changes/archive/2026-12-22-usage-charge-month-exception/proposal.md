## Why

A usage charge can also differ for one month: a water bill corrected after a meter reading, a free sauna month, a parking space charged twice for one month. Charges and rent got one-off months in `add-month-exceptions`, but usage charges were left out ("later, with the same model"). Today such a month needs two period changes and can't be recorded in the past at all, so form 7H row 2.2 or 2.5 is wrong. The income and costs page (#292) now shows every computed row month by month, so it is where an owner notices a wrong month. Today a row there only opens the charges page or the usage charges by month page, and the owner has to look for the right form from there.

## What Changes

- **A one-off month for a usage charge** (*poikkeava kuukausi*), with the same rules as a one-off charge:
  - the one-off amount replaces the usage charge's amount for that month and leaves its periods as they are;
  - it has an optional note;
  - setting the same month again replaces the earlier one-off amount, and it can be removed after a confirmation;
  - owners only.
  - **The amount is always the month's total**, also for a per-occupant usage charge: it is not multiplied by the occupants. The amount it replaces is the month's computed amount (per occupant × the occupants).
  - It counts wherever the month's usage charges count: the usage charges by month page, the flat details page's year so far, the income and costs page, form 7H rows 2.2 and 2.5 and the row breakdown, the statistics and the data export.
  - The changed and ended marks keep following the periods and the occupants, as for charges.
  - The usage charges page gets a *Poikkeavat kuukaudet* card and *Lisää poikkeava kuukausi* for owners, like the charge amounts page.
  - Removing a usage charge by undoing its only amount removes its one-off months too, and the confirmation says so.
- **One-off months from the income and costs page:**
  - For an owner, selecting a charge or usage charge row opens the one-off month form for that charge and month directly. It is filled in when the month already has a one-off amount, so the owner can change or remove it.
  - The form opened from there has a link to the charge's page: *Vastikkeet* for a charge, *Käyttömaksut* for a usage charge.
  - Saving, removing or closing returns to the income and costs page of the same year.
  - For a member a row opens as today.
  - The page itself still changes nothing.
- **Change history:** setting and removing a usage charge's one-off month are recorded.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-charges`:
  - new: a one-off usage charge for a month; removing it
  - changed: a month's usage charge comes from the one-off amount when set
  - changed: the usage charges page lists the one-off months; the usage charges by month page marks them
  - changed: undoing the only amount removes the one-off months too
- `ledger`: changed: an owner's charge and usage charge rows open the one-off month form, which returns to the page; one-off usage charges are marked
- `recurring-amounts`: changed: the one-off charge form opened from the income and costs page links to the charge amounts page and returns to the income and costs page
- `properties`: changed: the flat details page's usage charge marks a one-off month this month instead of the per-occupant details
- `year-summary`: changed: the row breakdown marks a usage charge's one-off month as its own run
- `data-export`: changed: the one-off months sheet includes the usage charges'
- `change-history`: changed: a usage charge's one-off month set or removed is recorded

## Impact

- **Tables:** one new table, `usage_charge_exceptions` (usage charge, month, amount, note), unique per usage charge and month, `ON DELETE CASCADE` from `usage_charges`. It goes into the flat deletion cascade test. No existing table changes.
- **Code:**
  - `features/usage-charges/months.ts`: the month's amount takes the one-off amount
  - `usage-charge.repository.server.ts`: reads and writes the one-off months
  - the usage charges page, the usage charges by month page and a new one-off form
  - `features/year-summary/summary.ts` and the breakdown, `features/ledger/` (row links and the owner flag), the charges' one-off route and form (a return to the ledger, the link), `features/data-export/`, `features/change-history/`
  - the loaders that read the usage charges (flat details, usage charges, year summary, ledger, statistics, export) get the one-off months through the one repository read
- **UI screens:**
  - the usage charges page (*Käyttömaksut*)
  - the usage charges by month page
  - the flat details page's *Käyttömaksut* card
  - the income and costs page
  - the charges' one-off month form
  - a new one-off usage charge form
  - The Design canvas has no screen for these. The new form follows the charges' `ChargeExceptionForm`.
- **Term bank and messages:** the term `monthException` exists; new messages in fi/sv/en with the `translate` skill and a `term-critic` review.
- **Personal data:** the note is free text like the charges' one-off note. `docs/privacy/record-of-processing.md` lists the usage charges' one-off notes beside the charges'. The privacy notice already covers the charges the user records, so its text and `PRIVACY_DATE` stay. `TERMS_VERSION` doesn't change.
- **User guide:** the usage charges page and the income and costs page get a section on one-off months.
