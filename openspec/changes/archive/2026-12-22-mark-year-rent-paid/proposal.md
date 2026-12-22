## Why

Someone moving to Kotivalo from a spreadsheet adds tenancies that have run for years, and every past month shows as late. Each month has to be opened and its payment saved one at a time: a rent history from 2012 is about 170 payments per flat. CONCEPT.md §4.2 left this out until needed ("No action marks several months as paid at once; a new issue if it is ever needed"). That issue is #298.

## What Changes

- **Marking a year's rent as paid.** The rent payments page, which shows one year at a time, gets the button *Merkitse vuoden 2014 vuokrat maksetuiksi* when two or more of the chosen year's months are past their due date and not fully paid. It works for any year the page offers, not only this and the previous one.
- **One confirmation before saving.** It lists the months oldest first, each with a checkbox and the amount that will be recorded, and the total. Every month is ticked at first, and a month can be left out. With two tenancies in the year, the months are listed under each tenant.
  - It shows each month's amount, not only the total, so that a missing rent change is noticed. If a year is marked with today's rent and the rent is corrected to a lower one later, the months stay *Paid* and the income stays too high, with no warning.
  - It says that the due date becomes the payment date, and that rent received in another year is left out here and recorded on its own, because the payment date decides the tax year.
- **What is recorded:** one ordinary rent payment per ticked month, for the amount still missing, paid on the month's due date. The payments are recorded all or none. If a payment or a rent has changed since the list was shown, nothing is recorded and the list is updated, so a double tap or a co-owner recording at the same time never pays a month twice.
- **One change per year marked** in the change history, *Vuokrat merkitty maksetuiksi* with the year, and so at most one notification to each of a co-owner's devices.

Left out on purpose:
- all years or all flats in one action
- undoing a whole year: the payments are deleted one by one, as any payment
- offering this when a tenancy is added: the past rents are usually not entered yet at that point
- importing real payment dates (#260 is the closest)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rent-payments`: new: marking a year's rent as paid
- `change-history`:
  - changed: a year's rent marked as paid is recorded as one change
  - changed: how that change reads, and that it opens the rent payments page of the year

## Impact

- **Tables:** none added or altered. The payments are ordinary `rent_payments` rows.
- **Code:**
  - `features/rent-payments/`: the selection of the months (pure), a repository write, a server function, the dialog and the page's button
  - `features/change-history/`: a new kind, its text, details and link
  - `lib/reasons.ts`: one new alert reason
- **UI screens:** the rent payments page (*Vuokranmaksut*) and a new dialog on it, and a row of the change history. The Design canvas has no screen for marking several months; the dialog follows *Merkitse vuokra maksetuksi*.
- **Messages:** new ones in fi, sv and en with the `translate` skill. No new domain term is expected.
- **Plan:** free. Anyone who may record on the flat may use it; a read-only flat doesn't offer it.
- **Personal data:** no new kind. The privacy notice, the record of processing and `TERMS_VERSION` stay.
- **Docs:** CONCEPT.md §4.2 (the line quoted above), `docs/agents/current-state.md`, and the guide pages *Vuokranmaksut* and *Muutoshistoria*. *Vuokranmaksut* also tells in which order to move a rent history in: ownership, tenancies, rents, then marking the years.
