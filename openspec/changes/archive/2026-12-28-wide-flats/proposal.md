## Why

On a computer the flats list is a 1040 px column whose first thing is a wide bar for the month's rent, and a flat's details are one long 720 px column in a window that has room for two (issue #323, its sixth step). The latest entries and the documents of a flat are far down the page. The boards were agreed on 2026-12-26.

## What Changes

- From 1200 px, the flats list fills the window: the cards on the left and this month's rent in a column on the right. *Lisää asunto* is a button beside the title, and the header with the logo, which the side navigation already has, is left out.
- From 1200 px, a flat's details page has the flat's card across the page and two columns under it: what is in force (rent, tenancy, charges, usage charges) on the left, and what was added last (entries, documents, the building's info, changes) on the right.
- *Toiminnot* moves from the right of the page to under the menu of the flat's pages.
- Different from the boards: the card *Vaatii huomiota* is not here; it is an issue of its own (#338).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `properties`: a new requirement for the details page's columns; the actions are under the menu from 1200 px, and the flats list has the month's rent beside the cards.
- `layout`: a new requirement for the flats list; both pages use the 1600 px column; the grid beside the month's rent.
- `rent-payments`: the rent summary is beside the flat cards from 1200 px.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** none.
- **Features:** `properties/` (`PropertyList`, `FlatDetailsPage`, `FlatActionsPanel`, `FlatFrame`, `use-flat-actions.tsx`), `rent-payments/RentSummary.tsx`, and the layout route of a flat's pages.
- **Messages:** none new.
- **Personal data:** none new.
- **UI screens and the Design canvas:** *1920 · Asunnot* and *1920 · Asunto*.
- **User guide:** `asunnot.mdx` and `index.mdx` in three languages.
