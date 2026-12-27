## Why

The Tenancy page is seven cards under each other in a 720 px column, so on a computer the rent, the fees and the deposit are out of sight below the tenant's details, and *Muokkaa* and *Päätä vuokrasuhde* are inside the first card. #323's board *Vuokrasuhde* puts the cards in two columns and the actions at the top. This is the fifth wide view of #323.

## What Changes

- From 1200 px the cards of a tenancy are in two columns: the tenant's details, the occupants and the lease on the left, and the rent, the fees, the rent invoice and the deposit on the right. The same on the page of another tenancy.
- From 1200 px the tenancy's actions (*Muokkaa*, *Päätä vuokrasuhde* and those of an ending) are at the top right of the page, not in the details card.
- Narrower windows and the phone stay as they are, and so does the page of a vacant flat.

The rent invoice stays above the deposit, as on a phone; the board has it below.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: a new requirement for the two columns.
- `layout`: the tenancy pages are wide pages.

## Impact

- `TenancyCards.tsx`, `TenancyPage.tsx`, `OtherTenancyPage.tsx`, `TenancyHeader.tsx` in `src/features/tenancies/` and the two routes. The user guide's page on tenancies. No new messages, no database change, no new dependency.
