## Context

`tenancies` holds one tenant in `tenant_name` (not null), `tenant_phone` and `tenant_email` (`src/server/db/schema.ts`). Nearly everything reads them through `tenancyRepository`, where `forProperties` (also behind `forProperty`), `currentFor` and `get` select the same `columns` object. Only two queries outside it read the name, each with a join of its own:
- `change.repository.server.ts`: the change history, a paged query with `limit`
- `document.repository.server.ts` `findDetails`: one document

The flats list makes 33 of the 50 D1 queries an invocation may make on the Free plan, and `src/routes/index.server.test.ts` fails above 40. The names appear in emails and PDFs whose language is not the request's: a reminder is sent by a cron run in the recipient's language, and a rent invoice is made in the language the user picks.

Migrations run before the new code is live, and the smoke test may roll the code back, so the previous version has to work with the new schema (CLAUDE.md, "Git and CI").

## Goals / Non-Goals

**Goals:**
- Every tenant is a row of their own, in a shape that dates per tenant can later be added to.
- No more queries on the flats list.
- One place that decides how tenants are named, in the right language.
- A rollback that loses no tenancy and shows a name for every tenancy.

**Non-Goals:**
- Dropping the old columns. It needs a later deploy.
- Stable ids for tenants. Nothing refers to a tenant's row yet (decision 3).
- Finding out whether an existing name holds two people.

## Decisions

### 1. A child table `tenancy_tenants` for every tenant

| Column | Helper | |
|---|---|---|
| `id` | `id()` | |
| `tenancy_id` | text, `ON DELETE CASCADE` | |
| `position` | integer | 0 for the first; unique with `tenancy_id` |
| `first_name` | text, not null | |
| `last_name` | text | null when none |
| `phone`, `email` | text | null when none |

The name follows `tenancy_rents` and `tenancy_occupants`, and is not mixed up with `tenant_fees`. "At least one" and "at most six" (`MAX_TENANTS`) are checked in the schema shared by the form and the server.

- **Alternative: only the second and later tenants in the table,** the first staying on `tenancies`. It needs no backfill and no later drop, and the database guarantees one tenant. But the first tenant stays a special case for good, and dates per tenant would need columns in two places. Decided against with the user.
- **Alternative: a JSON column on `tenancies`.** It departs from the table agreed in #365 and makes later per-tenant data harder to query.
- **Alternative: the table and a copy of the joined names on `tenancies`.** With only two joins outside the repository it saves nothing, and the copy could be in only one language.

### 2. Reads: a left join, grouped in one helper

A new file `features/tenancies/tenant.repository.server.ts` holds the tenant columns, the pure grouping of joined rows by tenancy, and `tenantsFor(tenancyIds)` in chunks as the other reads have. The three reads of `tenancyRepository` left join `tenancy_tenants`, order by `position` last and group the rows, so they make no more queries. `get` reads all rows in place of `.get()`. `findDetails` of the documents does the same.

The change history can't join: two tenants would double a row and break `limit`. It reads the page first, then `tenantsFor` the tenancies on it: one query more, only on pages that show the history.

`Tenancy` and `TenancyFields` get `tenants: Tenant[]` in place of `tenantName`, `tenantPhone` and `tenantEmail`, so TypeScript lists every reader. The repository doesn't return a composed name, although #365 suggested it: it doesn't know the reader's language.

- **Alternative: a separate query beside `periodsFor`.** Simpler to write, but about three more queries on the flats list, a third of what is left under the test's limit.

### 3. Writes: in the same batch, under the same guards

- **Adding:** after the tenancy's insert, an insert-select per tenant from `tenancies` where the id is the new one, as the fees do. A refused tenancy has no row, so its tenants aren't stored either.
- **Correcting:** the tenants are deleted and inserted again **before** the tenancy's update, each statement under the update's own conditions (`setRentException` works the same way). The conditions read the state the update will see, so all apply or none. Checking after the update instead (`hasNewStart`) isn't enough: when the start is unchanged, it is true also for a refused update. The conditions are built once and shared by the three.
- `tenancies.tenant_name`, `tenant_phone` and `tenant_email` are written with the first tenant's full name, phone and email. Joined names would be in one language only and could exceed the 100 characters the previous version accepts.

Deleting and inserting gives the tenants new ids on every correction. When something refers to a tenant, the write has to keep the ids; until then it would be unused code.

A correction replaces the whole list, so a form opened before a co-owner added a tenant would delete that tenant with their contact details. The form therefore sends the tenancy's version as it read it, its `updated_at`, and the write applies only at that version; otherwise the reason is `tenancy_changed`. Every write to the tenancy's row moves the version, also an ending, a contract marked made and the invoice's account. The rent, the occupants and the fees have rows of their own and don't. The version is read before the tenancy, so a change between the two reads refuses a correction instead of letting it through.

Both writes stay logged and recorded as `tenancy.created` and `tenancy.updated`, with ids only.

### 4. Names: one pure module, composed where shown

`src/lib/tenant-names.ts`, on top of `formatList(items, locale)`:
- `fullName(tenant)`
- `tenantNames(tenants, locale)`: the full names as a list
- `tenantFirstNames(tenants, locale)`: the first names, or the full names when two first names are the same (compared without case)
- `tenantLabels(tenancies, locale)`: names by tenancy id for a view of one flat's tenancies: first names, or full names for the tenancies whose first names read the same
- `splitName(name)`: a stored name divided at its first space, for decision 5

Emails and PDFs pass their own locale. The rent payments page, the confirmation of marking a year as paid and the income and costs page use `tenantLabels` with the tenancies they show, and the rent payments page passes its label to the open month and its payment dialog. The other views of first names use `tenantFirstNames`: the flats list has the address beside the name, and a change in the history opens its tenancy.

- **Alternative: one name field, with its first word as the first name.** "Koski Aino" would read "Koski", with no way to correct it. Two fields cost one more field to fill in and are always right.

### 5. Existing names and a tenancy without rows

The migration creates the table and inserts one row per tenancy, dividing the trimmed name at its first space (`instr`, `substr`). SQLite functions are fine in a migration, as in the earlier backfills.

The previous version can store a tenancy after the migration: in the moment before the new code is live, or after a rollback. It has no tenant rows. Reading then falls back to the old columns through `splitName`, which divides as the migration does; a test runs both on the same names. Correcting such a tenancy stores its rows.

### 6. The forms

`TenancyForm.tsx` binds the tenants as an array field of TanStack Form. The section of the tenants moves to a component of its own, `TenantFields.tsx`, since the form is already long.
- Each tenant is a group whose accessible name is *Vuokralainen* or, with several, *Vuokralainen 1*, *Vuokralainen 2*, so that equal labels can be told apart.
- The note on contact details is shown once, below the last tenant's fields.
- A reason from the server names the tenant by its index: the Zod issue's path is `['tenants', 1, 'firstName']`. The too long full name is shown under the last name when there is one.
- `occupantsEditedRef` works as `madeEditedRef` does: until the owner edits the number, adding or removing a tenant sets it. The correction form has no occupants field.

A chosen lease is named with all the full names, joined in the user's language and cut to 100 characters as now.

### 7. The rent invoice's payer

The document model gives the credit transfer part both forms, all the names and the first with *ja muut*. The renderer picks by measuring: all the names when they take one line of the payer's box at its font, about 50 characters. The choice is a pure function that takes the measuring as a parameter, so Vitest can test it, and one test renders with jsPDF's own measuring. One tenant's long name wraps as today.

- **Alternative: a limit in characters.** Widths of letters differ, so it would shorten names that fit or let some run over.

### 8. Form 7H

`tenant` is `{ kind: 'several' }` also when the only tenancy has several tenants. The tenancy period stays that tenancy's own: the instructions give the whole year only when the flat was let in several periods. `CONCEPT.md` already says that the name is "several" with several tenants.

## Risks / Trade-offs

- **[An edit made by the previous version after a rollback isn't seen]** It changes only the old columns, while the tenant's row keeps the old name once the new version is back. → Accepted: the window is short and the owner can correct it again. A tenancy added in the window is read (decision 5).
- **[A name stored last name first gets a wrong first name]** "Koski Aino" shows as "Koski" in lists. → The full name reads as before, and the owner corrects it on the form. The guide says so.
- **[Two people in one stored name show only one first name]** "Aino ja Mikko Koski" shows as "Aino" in lists until corrected. → The Tenancy page still shows the whole name; the guide tells how to divide it.
- **[Removing a tenant who moved out drops them from the past]** → The correction form says when to remove one. Dates per tenant are a later change.
- **[Many tests name the tenant]** About 60 test and capture files use the fields or expect the full name. → `addTenant` keeps its `name` and divides it, so only expectations on the first-name pages change.
- **[Long names on a phone]** Six first names take two lines on a card. → Names wrap and are not cut.

## Migration Plan

1. **This change:** one migration that adds `tenancy_tenants` and fills it. Rolling back the code needs no change to the database.
2. **A later change, once this version has been live without a rollback:** a migration that fills in the tenancies without rows and drops the three old columns, with the code that no longer writes or reads them. It is a breaking migration, and safe only after the first version that doesn't need the columns is live, so the code goes first and the drop in the next deploy.

## Open Questions

None.
