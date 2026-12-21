## Why

When a tenancy ends, most of it goes out of reach. Its row under *Muut vuokrasuhteet* opens only the correction form, so an owner can't add the water fee the tenant paid on top of the rent, look up the occupants or correct the last rent day. On a vacant flat even the list is hidden, because the details page has no link to the Tenancy page. The server already accepts most of these changes; only the way to them is missing (#276).

## What Changes

- **A page for each tenancy:** every row under *Muut vuokrasuhteet* opens the tenancy's own page, with the cards of the current one: the details, the occupants, the rent, *Maksut vuokran lisäksi*, the deposit and the lease. Owners change them there as on the Tenancy page; members see the page without the buttons. Until now a row opened the correction form, and only for owners; the form now opens from *Muokkaa* on the page.
- **An ended tenancy is shown as it was on its last rent day:** its rent, occupants and fees of that day, and the month's total with words that say so.
- **A way there from a vacant flat:** the vacancy note on the flat's details page gets the link *Aiemmat vuokrasuhteet*, for everyone with access.
- **Correcting a recorded ending:** *Muokkaa päättymistä* changes who gave notice, the notice date and the last rent day, with the checks of ending a tenancy, and refuses an overlap with another tenancy. It works before and after the last rent day. Cancelling an ending stays as it is, possible only until the last rent day.
- **Paid months that a fee reopens:** the tenant fee form says before saving how many months marked as paid become *partly paid*. It doesn't block saving.
- **Back to where you were:** a form opened for a tenancy returns to that tenancy's page, and the links of the month's payments page and the change history open the right tenancy.

**Not in this change:**
- removing a tenancy that has started (#277)
- a rent invoice for an ended tenancy
- the notice about paid months when the rent or the occupants change; only a fee change gets it
- recording that a fixed term that ran out had ended early by agreement; its end date is corrected in the correction form, as now

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: new requirements for another tenancy's page and for correcting an ending; _The tenancy page_ opens it from the list; _Correcting a tenancy_, _Adding a tenant fee_ and _Changing a tenant fee_ return to the tenancy's page, and the fee forms show the paid months that change.
- `properties`: _The flat details page_ links a vacant flat to its earlier tenancies.
- `deposits`: the deposit card, recording a return and correcting it also work from an ended tenancy's own page.
- `documents`: the lease card is on every tenancy's page, and adding a lease returns there.
- `rent-payments`: _The month's rent payments page_ links to the month's tenancy, not always the current one.
- `change-history`: an ending corrected is recorded, and a tenancy's change opens that tenancy.
- `accessibility`: the axe check covers an ended tenancy's page.

## Impact

- **Tables:** none added or altered, no migration. `tenancies` already stores the last day, who gave notice and when.
- **Code:** `features/tenancies/` (the cards shared by two pages, a new page, the end form's second mode, a server function and a repository write for correcting an ending), a new route `/properties/$propertyId/tenancy/$tenancyId`, the return links of the tenancy forms, `features/properties/FlatDetailsPage.tsx`, `features/rent-payments/` (which paid months a change reopens), `features/change-history/` (a new kind, the link).
- **UI:** the Tenancy page (Design canvas: _Vuokrasuhde_, _· irtisanottu_, _· vapaa_, _· vuokra ja muutokset_), the flat details page's vacancy note, the end form (_Päätä vuokrasuhde_) and the tenant fee form. The canvas has no screen for an ended tenancy; the new page follows _Vuokrasuhde_.
- **Personal data:** no new kind and no new reader. Members could already see the earlier tenancies' names, dates, rents and deposits on the Tenancy page. The own page also shows them an ended tenant's phone number and email address, which they saw while the tenancy was the current one. The server already sends them to everyone with access, so the privacy notice and the terms stay.
- **Tier:** free, as tenancies are.
- **Docs:** CONCEPT.md's Tenancy screen, `docs/agents/current-state.md`, the user guide pages _Vuokralainen_, _Vuokrasuhteen päättyminen_, _Asunnot_ and _Vakuus_ in three languages.
