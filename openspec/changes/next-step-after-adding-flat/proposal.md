## Why

A new flat today leaves its user on the flats list, and nothing there says that the tenant and the charges come next (#272). Two date fields also default to today, which is wrong for a landlord entering their history: "Owned since" on a new flat (a flat owned for years then gets too low form 7H figures for the time before) and the payment date of a rent payment (a past month gets today's date, and a month of last year lands in this year's form 7H). We also can't see how far new accounts get, so we can't tell whether any of this helps.

A guided start for new users was considered and left out: there is no evidence yet that new users get lost before their first flat, and a guided start would ask for everything up front. The purchase and post-purchase views of Plus moved to #185.

## What Changes

- **After adding a flat**, the user lands on the flat's details page instead of the flats list. Its vacant box already offers *Lisää vuokralainen*. The same for every flat, not only the first.
- **A prompt to add the charges** on the flat details page: while a flat has never had a maintenance or financing charge, its *Vastikkeet* section shows a short prompt with *Lisää vastikkeet*, in the way the vacant box prompts for the tenant, instead of rows that say "not set". Only for users who can record on the flat. The prompt goes away once a charge is set, and comes back only if the flat's only charge is undone; usage charges are never prompted for alone, because not every flat has them.
- **After adding a tenant** to a flat that has never had a charge, the Tenancy page, where saving lands, shows once a card pointing to the charges and the usage charges. No prompt after adding a charge: there can be several on two pages, so there is no clear moment when the user is done.
- **"Owned since" has no default** on the new flat form: the field starts empty and is required, so the date a flat was bought is never left at today by accident.
- **The payment date of a rent payment** defaults to the month's due date, or to today while the due date is still ahead (a payment can't be dated in the future). The user can still change it.
- **The funnel numbers**: a script run by hand, `pnpm funnel`, counts per month of account creation how many accounts gave a name, have a flat, added a tenancy, recorded a rent payment or an entry, and have Plus, with those who came by an invitation apart. It runs one aggregate read query against the production database: only counts leave it, no ids, names or addresses. No page, no scheduled job, no new data.
- The user guide's pages on starting, flats, tenants, rent payments and ownership follow the change.

## Capabilities

### New Capabilities
- `funnel`: counting how far new accounts get, from the data D1 already stores, as aggregate numbers read by hand from production.

### Modified Capabilities
- `properties`: "Adding a flat" lands on the flat's details page and asks for "Owned since" without a default; "The flat details page" shows the charges prompt instead of the charge rows when the flat has never had a charge; a new requirement "A prompt to add a flat's charges".
- `recurring-amounts`: "The charge amounts page": *Muuta* on the details page opens it for a flat that has had a charge; a flat that never had one has the prompt instead.
- `ownership`: "The first ownership period": "Owned since" is required and has no default.
- `tenancies`: a new requirement "Pointing to the charges after adding a tenant".
- `rent-payments`: "Recording a rent payment": the payment date defaults to the month's due date, or today before it.

## Impact

- **Tables:** none added or altered; no migration.
- **Personal data:** none new. The funnel reads existing columns and returns only counts per month, so the privacy notice, `docs/privacy/record-of-processing.md` and `TERMS_VERSION` stay as they are.
- **UI screens:** the new flat form (`PropertyForm.tsx`, `routes/_authed/properties/new.tsx`), the flat details page's *Vastikkeet* section (`FlatDetailsPage.tsx`), the Tenancy page (`routes/_authed/properties/$propertyId/tenancy/`), and the rent payment dialog (`RecordPaymentDialog.tsx`, opened from the details page's rent card and a month's payments page). The Design canvas has the flat details, Tenancy and Merkitse vuokra screens; it has no screen for the charges prompt, which follows the vacant box's pattern on the same page.
- **Server:** the Tenancy page's view gets whether the flat has ever had a charge; the flat details view already has the charge periods.
- **Scripts:** `scripts/funnel.ts` and `scripts/funnel/`, a `funnel` package script, a README section and a CLAUDE.md command line; the Vitest Workers project also picks up `scripts/**/*.server.test.ts` so the query runs against a migrated local D1 in its test.
- **Tests:** the e2e helper `addFlat` (33 files use it) fills in "Owned since" when the test gives none and still returns to the flats list, so its callers don't change. Tests that record a payment without changing the date and expect today's date change.
- **After merging:** read the funnel numbers once from production (#272, "Done when").
