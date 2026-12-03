## Why

A tenant may get a discount for a single month, and a housing company may charge a different charge for one month (a charge-free month, a one-off adjustment). Today such a month needs two period changes: the new amount, then the old one back. Undoing it takes two undos too. A past month can't be recorded at all, because a new period can only start after the latest one (`periodWrite` in `src/server/db/periods.ts`). For charges this matters for taxes: form 7H rows 2.2 and 2.3 and the capitalised financing charges are computed from the periods, so a charge-free month that can't be recorded leaves the tax figures wrong.

## What Changes

- **A one-off amount for a month** (Finnish UI _poikkeava kuukausi_): a stored amount that replaces the periods' amount for one month of one sequence, with an optional note. The periods stay untouched.
  - It can be set for any month that has an amount from the periods, past or future.
  - Setting it again for the same month replaces its amount and note. Removing it is one action.
  - It is the month's final amount. A partial month's rent is not prorated by days.
  - It is refused when it equals the periods' amount for that month.
  - Owners only. Everyone with access sees it.
- **Rent:** a tenancy's rent can have one-off months. A one-off rent replaces the rent in the month's expected rent. The tenant fees stay as they are and are still prorated. So a one-off rent changes the month's status, the months not fully paid, the payment form's default amount, the rent summary and chip on the flats list, and how rent kept from a deposit is allocated. It does **not** change form 7H row 2.1, which comes from payments.
  - It is set from the rent card on the Tenancy page and from the month's payments page.
  - The rent card lists the tenancy's one-off months.
  - The month's payments page shows the one-off rent with its note in the breakdown.
  - Ending, correcting or removing a tenancy can't leave a one-off rent outside it (`stayInside()`).
- **Charges:** the maintenance charge and each financing charge can have one-off months.
  - It is set on the charge amounts page (_Vastikkeet_), which lists them in a new card.
  - The charges page by year marks a one-off month with the usual amount and the note. The changed, started and ended marks keep following the periods, so a one-off month doesn't make the next month look like a change.
  - A one-off charge counts in the year sums and the estimate, in form 7H rows 2.2 and 2.3, in the capitalised financing charges (the charge amounts page and the Not on form 7H card) and in the PDF.
  - The form 7H row breakdown shows a one-off month as its own run of months, marked as one-off with its note.
  - Undoing the maintenance charge's only period removes its one-off months with it, and the confirmation says so. Removing a financing charge by undoing its only amount removes its one-off months too.
- **Data export:** a new spreadsheet of the one-off months (flat, rent of which tenancy or which charge, month, amount, note).
- **Not in this change:** usage charges and tenant fees. They can get one-off months later with the same model.

## Capabilities

### New Capabilities

None. Each one-off month belongs to the sequence it changes, so the requirements go in the existing specs.

### Modified Capabilities

- `tenancies`:
  - new: a one-off rent for a month; correcting and removing it
  - changed: the month's rent comes from the one-off rent when set; the Tenancy page's rent card lists the one-off months and offers them to owners; one-off rents stay inside their tenancy
- `recurring-amounts`:
  - new: a one-off charge for a month; correcting and removing it
  - changed: a month's amount comes from the one-off charge when set
  - changed: the charges of a month and the charges page mark one-off months
  - changed: the charge amounts page gets a card of one-off months
  - changed: the accumulated capitalised sum counts one-off months
  - changed: undoing the only maintenance charge period removes its one-off months
- `rent-payments`:
  - changed: the expected rent of a month uses a one-off rent without prorating it
  - changed: the month's payments page shows the one-off rent and offers to set it
- `year-summary`: changed: the form 7H row breakdown marks one-off months
- `data-export`: changed: the export contains the one-off months

## Impact

- **Tables (new, one migration):**
  - `tenancy_rent_exceptions` (tenancy, month, amount, note): `ON DELETE CASCADE` from `tenancies`
  - `recurring_amount_exceptions` (flat, kind, financing charge, month, amount, note): `ON DELETE CASCADE` from `properties` and `financing_charges`
  - Both go into the flat deletion cascade test. No existing table changes.
- **Code:**
  - pure calculations: `features/tenancies/month.ts`, `inside.ts`, `features/rent-payments/status.ts`, `features/recurring-amounts/periods.ts`, `charges.ts`, `features/year-summary/summary.ts` and the breakdown
  - the loaders that feed them: flat details, the Tenancy page, rent payments, charges, the year summary and its PDF, deposits, the data export
  - new repository methods, server functions, forms and routes in `features/tenancies/` and `features/recurring-amounts/`
- **UI screens:**
  - the Tenancy page's rent card
  - the month's payments page
  - the charge amounts page _Vastikkeet_
  - the charges page _Vastikkeet kuukausittain_
  - the form 7H page's row breakdown
  - two new forms: the one-off rent and the one-off charge
  - The Design canvas has no screen for one-off months. The forms follow the existing amount forms (`TenancyRentForm`, `AmountForm`), and an artboard for the one-off charge form is added to the canvas.
- **Term bank and messages:** a new term for the one-off month (code `monthException`) in fi / sv / en, with the `translate` skill and a `term-critic` review.
- **Personal data:** the optional note is new free text about a tenancy's rent or a flat's charge, and it can name the tenant or the reason for a discount.
  - `docs/privacy/record-of-processing.md` (Part 2, tenant data) adds it.
  - The forms say what not to write in the note (no health or other sensitive details), as the tenancy and document forms do.
  - The privacy notice already covers "rents" and "charges" that the user records, so its text and `PRIVACY_DATE` stay. Review this decision.
  - `TERMS_VERSION` doesn't change: there is no new subprocessor and no change to what users agree to.
- **User guide:** the pages on the rent, the month's payments and the charges get a section on one-off months, with screenshots.
