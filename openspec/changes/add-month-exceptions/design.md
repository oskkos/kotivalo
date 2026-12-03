## Context

A tenancy's rent (`tenancy_rents`) and a flat's charges (`recurring_amounts`: the maintenance charge and each financing charge) are sequences of validity periods. Every change goes through `periodWrite` and `periodUndo` in `src/server/db/periods.ts`, where a new period can only start after the latest one. A month's value is read in one place per sequence kind:
- **rent:** `tenancyMonth()` (`features/tenancies/month.ts`), then prorated by `expectedRent()` (`features/rent-payments/status.ts`)
- **charges:** `valueInMonth()` (`features/recurring-amounts/periods.ts`), used by `chargeMonth()` (`charges.ts`, which feeds the year summary's `summary.ts`) and `accumulatedCapitalised()`

The loaders that read the periods for these functions are:
- flat details (`details.server.ts`)
- the Tenancy page
- rent payments and the rent summary
- deposits (`allocateRentKept`)
- charges and the charge amounts page (`recurring-amounts.server.ts`)
- the year summary and its PDF (`year-summary.server.ts`)
- the data export (`export.server.ts`)

Each loader reads with a fixed number of queries, through repository reads by a list of flats.

The proposal adds a one-off amount per month on top of the periods (specs: tenancies "A one-off rent for a month", recurring-amounts "A one-off charge for a month").

## Goals / Non-Goals

**Goals:**
- One-off amounts change every figure computed from a month's rent or charge, with no new code path per consumer.
- No loader can silently forget to read them.
- The period module and its rules stay as they are.

**Non-Goals:**
- One-off months for usage charges and tenant fees. Later, with the same model.
- A one-off amount given as a discount (a difference) rather than the month's amount.
- Prorating a one-off rent by days.

## Decisions

### Two tables, not one, and not periods

- **`tenancy_rent_exceptions`:** `id()`, `tenancy_id` (FK `tenancies`, `ON DELETE CASCADE`), `month` (`isoDate()`, always the month's first day), `amount` (`cents()`), `note` (text, nullable). Unique index `(tenancy_id, month)`.
- **`recurring_amount_exceptions`:** `id()`, `property_id` (FK `properties`, cascade), `kind` (`RECURRING_AMOUNT_KINDS`), `financing_charge_id` (FK `financing_charges`, cascade, set exactly when the kind is `financing_charge`, as in `recurring_amounts`), `month`, `amount`, `note`. SQLite treats NULLs as distinct in a unique index, so there are two partial unique indexes:
  - `(property_id, month) WHERE kind = 'maintenance_charge'`
  - `(financing_charge_id, month) WHERE financing_charge_id IS NOT NULL`

  Both are standard SQL, so they work in SQLite and in PostgreSQL. Drizzle writes them with `uniqueIndex().on(…).where(…)`.

Why two tables rather than one: each table's foreign keys match its parent, and the cascades do the cleanup. Deleting a flat, removing a tenancy that hasn't started, and removing a financing charge by undoing its only amount all need no new code. Both tables go into `CHILD_TABLES` and `fill` in `property.repository.server.test.ts`.

Alternative considered: one-day or one-month periods inside the existing period tables. Rejected:
- They break the "no gaps, latest open" invariant that `periodWrite` relies on.
- A past month would still need an insert in the middle of the sequence.
- The periods list would fill with changes that aren't changes.

Alternative considered: a generic `month_exceptions(sequence_type, sequence_id, …)` table. Rejected, because it can't have real foreign keys or cascades.

The month is stored as the month's first day, so the column keeps the ISO date convention and works with the period helpers.

### The month's value is computed in one function per kind, and the exceptions are required inputs

- **Charges:** a new pure `amountInMonth(periods, exceptions, month)` in `recurring-amounts/periods.ts` returns `{ cents, oneOff?: { usual, note } }`. It returns undefined when the periods give no amount. An exception in a month the periods give no amount for is ignored: the writes prevent it, and ignoring it keeps the function total.
- **Rent:** `tenancyMonth()` does the same for the rent, and returns `rent` (the month's amount) plus `oneOff?: { usual, note }`. `expectedRent()` doesn't prorate the rent part when `oneOff` is set, and carries `oneOff` on the `rent` part of `parts`.
- **Charge marks:** `chargeMonth()` uses `amountInMonth()` for the cents and the total. For `previous`, `started` and `ended` it keeps using `valueInMonth()` on the periods alone, as the spec says. `MonthCharge` gets `oneOff?`.
- **Capitalised sum:** `accumulatedCapitalised()` sums `amountInMonth()`.

To make a forgotten read a type error, the exceptions are required fields:
- `TenancyPeriods` gets `rentExceptions: readonly MonthException[]`.
- `AmountsData` gets `rentExceptions: ExceptionsByTenancy`. It is required, unlike the optional `occupants` and `fees`.
- `ChargePeriods` gets `exceptions: Partial<Record<string, readonly MonthException[]>>`, keyed like `MonthCharge.key` (`maintenance` or the financing charge's id).
- `MonthException` is `{ id, month: Month, amount: number, note: string | null }`, in `recurring-amounts/periods.ts` next to `Period`.

`pnpm typecheck` then lists every loader and test fixture to update. Each loader adds one query, so the counts stay fixed:
- `tenancyRepository.rentExceptionsFor(tenancyIds)`
- `recurringAmountRepository.forProperties()` reads the charge exceptions in the same call

Alternative considered: apply the exceptions inside the repositories, returning "effective" periods. Rejected, because the UI needs the usual amount and the note, and the charge marks need the periods alone.

### Writes: delete-then-insert in one atomic batch

Setting a one-off amount is `atomically(db, [delete, insert])`:
- The delete removes the sequence's exception in that month, if any.
- The insert is `INSERT … SELECT` from the parent row (the tenancy or the financing charge, or the flat for the maintenance charge). It is guarded in SQL by the owner check (the same `owned` condition the period writes use) and by `EXISTS` a period covering the month's first day (for rent, the first day or the tenancy's start day in its first month).

The server function first reads and checks the rules, to give the reason codes:
- `month_exception_no_amount`
- `month_exception_same_amount`
- `amount_invalid`
- `month_exception_note_too_long`
- `tenancy_not_found`, `financing_charge_not_found`
- `sharing_owner_only`

The SQL guards make a race apply nothing instead of writing a wrong row. This is the same split as `periodWrite`: rules checked first, guards in every statement.

Removing is one guarded `DELETE` by id, scoped to the flat (through the tenancy for rent). A missed delete gives `month_exception_not_found`.

The pure rule checks go in `features/recurring-amounts/exceptions.ts` (`checkMonthException(periods, month, amount)`, shared by both kinds) and are unit-tested.

Alternative considered: `INSERT … ON CONFLICT DO UPDATE` on the unique index. It works in both databases, but with the partial indexes it needs a conflict target with a `WHERE` per kind. The two-statement batch is simpler and is already the pattern here.

### The rules for staying inside

- **Tenancy dates:** `stayInside()` (`tenancies/inside.ts`) gets the tenancy's one-off months in `TenancyContents` (through `TenancyPeriods.rentExceptions`). It refuses with the new `tenancy_rent_exception_outside` when the new dates leave a one-off month with no day of the tenancy. The check runs after the payments check and before the rent checks, so correcting and ending show the same reason.
- **Undoing the maintenance charge's only period:** this adds a delete of its exceptions to the undo's statements (`periodUndo` takes extra statements from the caller, as the financing charge removal already does). The confirmation counts them from the loaded data.
- **Removing a financing charge:** the cascade from `financing_charges` removes its exceptions.

### UI: one form per kind, addressed by month

- **Rent form:** `…/tenancy/$tenancyId/one-off?month=YYYY-MM&from=tenancy|payments`. The form (`RentExceptionForm.tsx`) has a month field, the amount, the note, the usual rent and the difference. When the chosen month already has a one-off rent, it is filled in and *Poista* is offered. After saving or removing it returns to the Tenancy page or to the month's payments page, from `from`.
- **Charge form:** `…/amounts/one-off?charge=maintenance|<financingChargeId>&month=YYYY-MM`. `ChargeExceptionForm.tsx` adds a `ChoiceField` for the charge (the maintenance charge and each financing charge that has periods).
- **Month field:** a shared `components/form/MonthField.tsx`, with a month `Select` (names from `formatMonthName`) and a year `Select`. The years run from the sequence's first month's year to the current year + 1. There is no native `type="month"`, because Firefox desktop has none.
- **Lists:**
  - The rent card and the *Poikkeavat kuukaudet* card list the one-off months newest first.
  - The month's payments page's breakdown shows the rent part's `oneOff`.
  - The charges page and the 7H breakdown read `MonthCharge.oneOff`.
- **7H breakdown runs:** `breakdown.ts` starts a new run at a one-off month and at the month after it, so a one-off month is always a run of one.
- **Wording:** a link that opens a one-off month is not _Muuta_ or _Muokkaa_. Adding is *Poikkeava kuukausi* (rent card), *Lisää poikkeava kuukausi* (the charge amounts page) or *Poikkeava vuokra tälle kuukaudelle* (the month's payments page), and the save button is *Tallenna poikkeus*. The final words come from the term bank and the `translate` skill.

### Term, messages and data export

- **Term bank:** a new term in `i18n/terms.json`, code `monthException`:
  - fi _poikkeava kuukausi_ (also _poikkeus_)
  - sv and en researched with the `translate` skill (candidates: _avvikande månad_, _one-off month_)
  - reviewed by `term-critic`
- **Reason codes:** `month_exception_no_amount`, `month_exception_same_amount`, `month_exception_note_too_long`, `month_exception_not_found` and `tenancy_rent_exception_outside`, in `reasons.ts` with their messages.
- **Logging:**
  - `tenancy.rent_exception_set` and `tenancy.rent_exception_removed`, with `propertyId`, `tenancyId` and `month`
  - `recurring_amount.exception_set` and `recurring_amount.exception_removed`, with `propertyId`, `kind`, `chargeId` and `month`
  - no amounts and no notes
- **Data export:** one new sheet `month_exceptions` (fi `poikkeavat-kuukaudet`), with the columns flat, sequence (the rent of a tenancy by tenant name, the maintenance charge, or a financing charge by name), month (`YYYY-MM`), amount and note. It is read by a list of flats in `export.server.ts`, and `readMe` describes it.

## Risks / Trade-offs

- [A loader or fixture is missed and a figure ignores one-off months] → The exceptions are required fields, so `tsc` fails until every caller passes them. The Workers tests of the year summary and rent status load a one-off month through the real loaders.
- [A rent period is corrected later, and a one-off rent now equals it or no longer makes sense] → The one-off amount is absolute and stays. The rent card shows it next to the usual rent, so the owner sees it. The same-amount rule applies only when setting.
- [A one-off charge month equal to its neighbours looks odd in the breakdown] → It is still its own run, marked one-off, so the owner sees why.
- [The free-text note may hold personal data about a tenant] → The form says what not to write. The record of processing lists it. It is in the data export. It is deleted with the flat or the tenancy.
- [The charges page's "changed from" marks now follow the periods only] → A month after a one-off month shows no change, which is what the spec wants. A Vitest test covers the month after a one-off month.

## Migration Plan

- One drizzle-kit migration that adds the two tables and their indexes. It only adds, so the previous version keeps working while the migration runs before the deploy.
- No data migration.
- Rollback: the new code can be reverted. The tables stay unused until a later migration drops them.

## Open Questions

- The privacy notice: the proposal keeps its text, because "rents" and "charges" cover one-off months, and updates only the record of processing. Confirm when reviewing the proposal.
- The Swedish and English words for the term. They are settled in the term bank group with the `translate` skill.
