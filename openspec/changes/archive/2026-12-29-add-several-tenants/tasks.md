## 1. The tenants in the data model

- [x] 1.1 `src/lib/tenant-names.ts` (decision 4): the `Tenant` type, `fullName`, `tenantNames`, `tenantFirstNames` and `splitName`, with unit tests: the three languages, equal first names in different case, no last name, and names with several spaces
- [x] 1.2 `src/server/db/schema.ts`: `tenancyTenants` (decision 1). `pnpm db:generate`, then add the backfill to the migration (decision 5) and commit it
- [x] 1.3 `features/tenancies/tenant.repository.server.ts` (decision 2): the columns, the grouping of joined rows with the fallback to the old columns, and `tenantsFor` in chunks
- [x] 1.4 `tenancy.repository.server.ts`:
  - `forProperties`, `currentFor` and `get` join and return `tenants`, beside `tenantName`, `tenantPhone` and `tenantEmail` until group 4
  - `createWithRent`, `create` and `update` write the tenants' rows (decision 3), from the one name for now
- [x] 1.5 Workers tests:
  - `tenancy-tenants-migration.server.test.ts`, under "Existing tenancies get their tenant": all four scenarios, and `splitName` dividing the same names as the migration
  - the repository: several tenants in order, two tenancies of one flat not mixed, a refused correction with an unchanged start changes no tenant
  - `tenancy_tenants` in `CHILD_TABLES` and `fill` of `property.repository.server.test.ts`, and in `RECORDED_TABLES` of `read-only.server.test.ts`
  - `src/routes/index.server.test.ts` still makes 33 queries
- [x] 1.6 Docs: `CONCEPT.md` (the data model's tables), `docs/agents/current-state.md`, and the table in the `codeNotes` of `tenant` in `i18n/terms.json` with a `term-critic` review
- [x] 1.7 `pnpm check:changed`, then commit `feat(tenancies): store a tenancy's tenants in a table of their own`

## 2. First names in the everyday views

- [x] 2.1 `tenantLabels` in `src/lib/tenant-names.ts` with unit tests
- [x] 2.2 `tenantFirstNames` on the flats list (`FlatStatusChip.tsx`), the flat details page (`TenancyCard.tsx`) and the attention items (`items.ts`, `labels.ts`)
- [x] 2.3 `tenantLabels` on the rent payments page (`RentPaymentsPage.tsx`, `RentTable.tsx`), in `MarkYearPaidDialog.tsx` and on the income and costs page (`LedgerPage.tsx`, `row-name.ts`); `RentMonthDetails.tsx` and its `RecordPaymentDialog.tsx` get the page's label, and the dialog on the flat details page uses `tenantFirstNames`
- [x] 2.4 The change history: `tenantsFor` after the paged query (decision 2), and `ChangeList.tsx` with first names
- [x] 2.5 The reminder emails: `digest.ts` with the recipient's language
- [x] 2.6 Tests:
  - component and unit, under "How a tenancy's tenants are named": "Two tenants with the same first name", "Consecutive tenants with the same first name" and "A tenant without a last name"
  - Workers, in the reminders' tests: "A reminder names the tenants in the recipient's language"
  - Workers, in the change history's tests: "A change of a tenancy with two tenants", with a page limit that two joined rows would break
  - the expectations of the existing tests that name a tenant in these views
- [x] 2.7 Playwright: change the expectations of the specs that look for a full name in these views, and run those specs locally
- [x] 2.8 Docs: `docs/agents/current-state.md` (where first and full names are used)
- [x] 2.9 `pnpm check:changed`, then commit `feat(tenancies): name tenants by first name in everyday views`

## 3. Full names in documents, tax figures and the export

- [x] 3.1 The rest of the readers take `tenants` and show `tenantNames`: the tenancy's cards, forms and dialogs, the deposit return, the documents (`findDetails` with the join), the lease's name (`lease.ts`, `store-lease.tsx`) and the year summary with its breakdown and PDF
- [x] 3.2 The Tenancy page and the page of another tenancy: every tenant with their own call and email links, each link's accessible name naming its tenant
- [x] 3.3 The rent invoice (decision 7): every name in the upper part, and the payer of the credit transfer part chosen by measuring
- [x] 3.4 Form 7H (decision 8): "Several" for a tenancy with several tenants
- [x] 3.5 The data export: `vuokralaiset.csv` with its name and description in the read-me, and the phone and email columns out of the tenancies' file
- [x] 3.6 Messages in `fi.json` (the shortened payer "{name} ja muut", the links' names, the export's file and columns), `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the diff
- [x] 3.7 Tests:
  - component, under "The tenancy page": "Each tenant has their own contact links"; under "How a tenancy's tenants are named": "Full names in the list of other tenancies"
  - unit, in the rent invoice's tests: "Two payers fit on the credit transfer part" and "Payers that don't fit are shortened", with jsPDF's own measuring
  - unit, in `summary.test.ts` and the PDF's tests: "Two tenants in the year's only tenancy"
  - Workers and unit, in the export's tests: "Every tenant is in the data export"
- [x] 3.8 Docs: `docs/privacy/record-of-processing.md` (each tenant's name and contact details; reminders usually with first names), `CONCEPT.md` §4 (form 7H) if its wording needs it, and `docs/agents/current-state.md`
- [x] 3.9 `pnpm check:changed`, then commit `feat(tenancies): show every tenant in documents, tax figures and the export`

## 4. Several tenants on the forms

- [x] 4.1 `schemas.ts`: `tenants` in `tenancyFields`, from one to `MAX_TENANTS`, in place of the three fields, with the full name at most 100 characters. `src/lib/reasons.ts`: `tenants_too_many`
- [x] 4.2 `createTenancy` and `updateTenancy` pass the list on. `tenantName`, `tenantPhone` and `tenantEmail` leave `Tenancy` and `TenancyFields`; only the repository still writes the old columns
- [x] 4.3 `TenantFields.tsx` and `TenancyForm.tsx` (decision 6): adding and removing tenants, the note on removing in the correction form, the reasons by tenant, and the occupants that follow the number of tenants
- [x] 4.4 Messages in `fi.json` (*Etunimi*, *Sukunimi*, *Lisää toinen vuokralainen*, *Lisää vielä yksi vuokralainen*, the group and remove button names, the note, the reason), `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the diff
- [x] 4.5 `e2e/support/tenancies.ts`: `addTenant` divides `name` at its first space and takes more tenants; update `e2e/support/README.md`
- [x] 4.6 Component tests in `TenancyForm.test.tsx`:
  - under "The tenants of a tenancy": "The only tenant can't be removed" and the form's half of "At most six tenants"
  - under "Occupants and fees of a new tenancy": "The occupants follow the number of tenants" and "The owner's number of occupants stays"
- [x] 4.7 Workers tests in `tenancies.server.test.ts`:
  - under "The tenants of a tenancy": "A tenancy without a tenant is refused", "A refused correction keeps the tenants" and the server's half of "At most six tenants"
  - under "Tenancy dates and details": "Invalid tenant details are refused" and "A second tenant's details are checked"
  - under "Occupants and fees of a new tenancy": "Correcting the tenants keeps the occupants"
- [x] 4.8 Playwright in `e2e/tenancies.spec.ts`:
  - under "The tenants of a tenancy": "Adding a couple as tenants", "Adding a second tenant to an existing tenancy" and "Removing a tenant added by mistake"
  - under "How a tenancy's tenants are named": "A couple on the flats list"
  - the axe scan of the form with two tenants
- [x] 4.9 Docs: `CONCEPT.md` §3 (the *New tenant* row) and `docs/agents/current-state.md`
- [x] 4.10 Run the Playwright specs this group edits locally, then `pnpm check:changed`, then commit `feat(tenancies): add several tenants to a tenancy`

## 5. The user guide and the screenshots

- [x] 5.1 With the `generate-user-guides` skill, in Finnish, Swedish and English:
  - `vuokralainen.mdx`: several tenants, first and last names, and where each is shown; a citation of "The tenants of a tenancy" and "How a tenancy's tenants are named"
  - `vuokrasuhteen-paattyminen.mdx`: correcting the tenants, dividing a name that holds two people, and when not to remove a tenant
  - `vuokralasku.mdx`: how several payers are shown
  - the form 7H page: "Useita" for a tenancy with several tenants
  - `aloitus.mdx`: the tenants' file in the data export
  - new hashes on the other pages that cite a changed requirement
- [x] 5.2 "Existing tenancies get their tenant" in `docs/guide/not-in-guide.json` with its reason, unless a page cites it
- [x] 5.3 `pnpm guide:check`. Capture a page only if its capture script changed, with a fresh `GUIDE_DEMO_TAG`
- [x] 5.4 `pnpm screenshots:generate` with the same tag, look at the PNGs and commit those that changed
- [x] 5.5 Commit `docs(guide): several tenants in a tenancy`

## 6. Review and archive

- [x] 6.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [x] 6.2 Read `pnpm check:traceability`'s report for this change: its missing scenario tests are reported only as pending
- [x] 6.3 Run the `pr-review` skill and handle its findings
- [x] 6.4 Name the later change that drops the old columns ("Migration Plan") in the PR's description
- [x] 6.5 `openspec archive add-several-tenants` as the PR's last commit, `docs(openspec): archive add-several-tenants`
