## Why

Most of the leases in use have a rent increase term, usually tied to the cost-of-living index, sometimes a fixed percentage a year (#261). Today the owner reads the lease, looks up the index in Statistics Finland's tables and computes the new rent by hand. That is easy to get wrong: a lease's reference figure can be mistyped, the same rise can be counted twice after an earlier increase, and after years without an increase the lease may allow a large one in one go. Kotivalo has the rent periods already; with the lease's terms stored on the tenancy it can suggest the new rent and show how it was computed. The reminder and the notice to the tenant come later in their own change (#370), and use these terms.

## What Changes

- **Increase terms on a tenancy**, optional, set and edited by those who record on the flat (owners and members with recording rights), seen by everyone with access:
  - the review month (the increase takes effect on its first day) and the first year it applies
  - the method: **index** (the cost-of-living index 1951:10=100, with the lease's reference month, its point figure and the reference rent), **percentage** a year, or **other** (stored, no calculation)
  - the reference figure is prefilled from Statistics Finland and can be changed; when the typed figure differs from the statistics, the form shows both
- **A card *Vuokrankorotus* on the Tenancy page and the page of another tenancy**, below the rent card: the terms, the next review date while the tenancy runs, and *Lisää korotusehto* or *Muokkaa*. Removing the terms is in the form.
- **A suggestion in *Muuta vuokraa***, when the terms have the index or a percentage:
  - Index: by default **the latest year's change** (the current rent × the latest figure / the figure a year earlier, or the figure the previous increase used when that is newer), and beside it **the whole change since the lease's reference point** as the lease's upper limit. The default never exceeds the upper limit, and only options that raise the rent are offered.
  - Percentage: the current rent raised by the percentage.
  - The formula and the figures are shown with "Lähde: Tilastokeskus". Choosing an option fills in the amount and the next review date; the owner can enter another amount.
  - Saving a new rent with the index suggestion shown stores the figure used with the new rent period, so the next suggestion doesn't count the same rise again.
- **Index figures from Statistics Finland** (the PxWeb API, table `11xl`), fetched when a form needs them and kept in D1. When the figures can't be read, the forms work without the suggestion and the reference figure is typed.
- **Change history:** setting, editing and removing the terms are changes of the flat.
- **Data export:** the tenancies file has the terms, and the rents file the index figure an increase used.

## Capabilities

### New Capabilities

- `rent-increases`: a tenancy's rent increase terms, the card on the tenancy pages, the index figures and their source, and the suggested rent in *Muuta vuokraa*.

### Modified Capabilities

- `tenancies`: "A tenancy's cards in two columns on wide screens" places the new card in the right column, below the rent card.
- `change-history`: "Recording a flat's changes" lists the terms set, edited and removed.
- `data-export`: a new requirement "Rent increase terms in the data export".

## Impact

- **Tables:**
  - new `rent_increase_terms`, one row per tenancy (`ON DELETE CASCADE`; into the flat deletion cascade test)
  - new `index_figures`, the cached monthly figures per series (not a flat's data, no cascade)
  - `tenancy_rents` gets two nullable columns, `index_month` and `index_figure`
  - The migration only adds, so the previous version keeps working after a rollback.
- **Platform:** a new portable interface for index figures (`src/server/index-figures/`) with its source in `platform/`, chosen by a new var `INDEX_SOURCE`: `statfin` (production, staging) or `fixed` (local, tests, CI, the demo: a committed table of real figures, no outside call). The new var goes in all four places of `wrangler.jsonc`. No secret.
- **Code:** a new feature folder `features/rent-increases/` (schemas, pure calculation, repository, server functions, the card, the terms form); `features/tenancies/` (`TenancyRentForm.tsx` gets the suggestion, `setTenancyRent` takes the figure used, the repository writes and reads it, the cards place the new card); `features/change-history/` (three kinds); `features/data-export/` (columns); `features/properties/flat-pages.ts` (the terms form as a `form` page).
- **Server functions:** a GET that reads the terms and figures for the forms, and POSTs to set and remove the terms, behind `recordOnFlat`. In the open demo the POSTs are refused like every POST.
- **Messages:** new keys in fi, sv and en, and new terms in the term bank (the rent increase, the cost-of-living index, the review month, the reference month, the point figure), with the `translate` skill.
- **Screens:** the Tenancy page and the page of another tenancy (the new card), a new form *Korotusehto*, and *Muuta vuokraa*. The Design canvas has no screen for them: the card follows the rent invoice card and the form the rent account form; the suggestion follows the form's difference box.
- **Privacy and terms:** the terms are a tenancy's details, under the tenancy data the privacy notice already names; the record of processing's tenancy data line names them. Statistics Finland receives no personal data, only a request for public figures, so it is not a processor. `TERMS_VERSION` doesn't change.
- **Guide:** a new page `vuokrankorotus.mdx` with its `sv/` and `en/` pages, linked from `vuokralainen.mdx`; the guide's demo data gets terms on one tenancy.
- **Out:** the reminder and the notice to the tenant (#370), other indices, a minimum increase, copying the terms to the next tenancy, and showing the terms in the lease PDF (#341).
