## Why

A tenancy has one name field (#365), so a couple who sign the lease together goes in as one name ("Aino ja Mikko Koski") with one phone number and one email address. The second person has no contact details of their own, and the lease as a PDF (#341) needs each tenant as a party with a signature line.

## What Changes

- **Several tenants in one tenancy:** from one to six, each with a first name, an optional last name, phone number and email address. The tenants are the same for the whole tenancy.
- **The new tenant form and the correction form** ask for *Etunimi* and *Sukunimi* in place of *Nimi*, and *Lisää toinen vuokralainen* adds the fields of the next person. The correction form says that a tenant is removed only when added by mistake.
- **The number of occupants** on the new tenant form follows the number of tenants until the owner changes it. It stays a separate number.
- **The Tenancy page** shows every tenant with their own call and email links.
- **First names in everyday views:** the flats list, the flat details page, the attention items, the rent payments pages, the income and costs page, the change history and the reminder emails say "Aino ja Mikko". Full names are shown where they matter: the Tenancy page, forms, the deposit return, the rent invoice, documents, the year summary and the data export. Full names are also used where first names wouldn't tell the tenants apart.
- **The rent invoice** names every tenant. Its credit transfer part shortens to "Aino Koski ja muut" only when the names don't fit on one line.
- **Form 7H:** a tenancy with several tenants gives the tenant "Useita". The Tax Administration's [instructions](https://www.vero.fi/en/About-us/contact-us/forms/filling-instructions/7h-rental-income-rental-apartments--instructions/) ask for "several" in place of the name when the flat had more than one tenant during the year. The issue suggested the names here; the instructions win. The PDF's list of tenancies still names everyone.
- **Data export:** a new file `vuokralaiset.csv` with a row per tenant. The tenancies' file keeps the names together, and its phone and email columns move to the new file.
- **Existing tenancies** get one tenant from their stored details, the name divided at its first space. A name that holds two people stays one tenant until the owner corrects it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: new requirements "The tenants of a tenancy", "How a tenancy's tenants are named" and "Existing tenancies get their tenant"; "Adding a tenant", "Tenancy dates and details", "The tenancy page", "Correcting a tenancy" and "Occupants and fees of a new tenancy" change.
- `properties`: "Listing flats" shows first names.
- `attention`: the four items that name a tenant show first names.
- `change-history`: "How a change reads" shows first names.
- `rent-payments`: "Marking a year's rent as paid", "The month's rent payments page" and "The rent payments page" show first names.
- `ledger`: "The income and costs page" shows first names.
- `rent-invoices`: "The credit transfer part of a rent invoice" says how several payers are shown.
- `data-export`: "What the data export contains" gets the tenants' file.
- `year-summary`: "Flat details for form 7H" says "Several" for a tenancy with several tenants.

Other requirements that say "the tenant" keep their text: "How a tenancy's tenants are named" says what it means for them. Only requirements whose scenarios would become untrue are changed.

## Impact

- **Tables:** a new table `tenancy_tenants`, filled from the existing tenancies by the migration. `tenancies.tenant_name`, `tenant_phone` and `tenant_email` stay and are still written, so the previous version keeps working after a rollback. Dropping them is a later change with its own deploy (design.md, "Migration Plan").
- **Code:** `features/tenancies/` (repository, schemas, forms, cards), a pure helper for names in `src/lib/`, and every feature that shows a tenant: attention, change history, data export, deposits, documents, ledger, properties, reminders, rent invoices, rent payments and year summary.
- **Server functions:** no new ones. `createTenancy` and `updateTenancy` take a list of tenants.
- **Messages:** new keys in fi, sv and en, written with the `translate` skill, and a new reason `tenants_too_many`.
- **Screens:** the new tenant form (canvas: *Uusi vuokralainen*), the correction form, the Tenancy page (*Vuokrasuhde*), and the names on the pages listed above. The canvas shows one tenant with one name field; it has no screen for several tenants or for divided names.
- **Privacy and terms:** no new kind of personal data and no new recipient: names, phone numbers and email addresses of tenants are already stored and described, now for each tenant. Reminder emails carry less than before, usually first names only, and the notice's "the tenant's name" stays true. The privacy notice and `TERMS_VERSION` don't change; `docs/privacy/record-of-processing.md` is updated.
- **Guide:** `vuokralainen.mdx`, `vuokrasuhteen-paattyminen.mdx`, `asunnot.mdx`, `vuokranmaksut.mdx`, `vuokralasku.mdx`, `muutoshistoria.mdx`, `tulot-ja-kulut-kuukausittain.mdx`, the form 7H page and `aloitus.mdx`, with their `sv/` and `en/` pages. The install dialog's screenshots are redrawn, as they show a tenant's name.
- **Out:** one tenant moving out while the other stays (dates per tenant), a separate contact person, personal identity codes, and tenants who are companies as a field of their own (a company's name goes in the first name).
- **Order:** #341 builds on this.
