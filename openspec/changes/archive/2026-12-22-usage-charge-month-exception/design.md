## Context

`add-month-exceptions` gave rent and charges one-off months:
- the tables `tenancy_rent_exceptions` and `recurring_amount_exceptions`;
- the pure `amountInMonth()` and the type `MonthException` (`recurring-amounts/periods.ts`), and the shared rules `checkMonthException()` (`recurring-amounts/exceptions.ts`);
- the delete-then-insert write in one atomic batch, guarded in SQL;
- the route `…/amounts/one-off?charge=&month=` with `ChargeExceptionForm.tsx` and `components/form/MonthField.tsx`.

Usage charges were left out. Their month is computed in one place, `usageChargesOfMonth()` in `usage-charges/months.ts` (period amount × occupants on the month's first day for a per-occupant charge). The flat details page, the usage charges by month page, the year summary (`summary.ts` `collect()`), the statistics (`statistics/months.ts`) and so the ledger all call it. Every loader reads the usage charges through `usageChargeRepository(db).forProperties(ids)`, which returns `UsageChargePeriods[]` per flat.

The ledger (`features/ledger/`) builds its rows from the year summary's items. A month item's `source` is `{ kind: 'month', month, id, name, oneOff? }`: `id` is the charge's key (`maintenance` or a financing charge's id) or the usage charge's id. `LedgerLink` sends a charge row to `charges{year}` and a usage charge row to `usage_charges{year}`.

## Goals / Non-Goals

**Goals:**
- A usage charge's one-off month changes every figure computed from its month, with no new code path per consumer.
- An owner can fix a month from the row where the wrong amount shows, and land back there.
- Reuse the charges' rules, month field, messages and term.

**Non-Goals:**
- One-off months for tenant fees.
- A one-off amount per occupant, or as a difference.
- Entering one-off months from the ledger for rent or entries (those rows already open their own forms).

## Decisions

### One new table, cascading from the usage charge

`usage_charge_exceptions`:
- `id()`
- `usage_charge_id`: FK `usage_charges`, `ON DELETE CASCADE`
- `month`: `isoDate()`, the month's first day
- `amount`: `cents()`, the whole month's amount
- `note`: text, nullable

It has a unique index `(usage_charge_id, month)`. Every exception has a usage charge, so no partial indexes are needed, unlike the charges' table. The flat is reached through `usage_charges.property_id`, so deleting a flat or removing the usage charge by undoing its only period cleans up through the cascades. The table goes into `CHILD_TABLES` and `fill` in `property.repository.server.test.ts`.

Alternative considered: a row kind `usage_charge` in `recurring_amount_exceptions`. Rejected: that table's foreign keys are the flat and the financing charge, so a usage charge's exception would lose its cascade.

### The month's amount: exceptions as a required field of `UsageChargePeriods`

- `UsageChargePeriods` gets `exceptions: readonly MonthException[]`. It is required, so `tsc` lists every fixture and loader that builds one.
- `forProperties()` reads the exceptions of the flats' usage charges in the same call, with one more query. Every loader gets them with no change, and the query count stays fixed.
- In `months.ts`, `amountIn()` computes the usual amount as today, then looks up the month's exception:
  - With one, `cents` is the exception's amount, and the row gets `oneOff: { usual, note }`, where `usual` is the computed amount (`perUnit × persons`).
  - `persons` and `perUnit` stay set, so the form and the pages can show the usual computation.
  - A month the periods give no amount for ignores an exception, as `amountInMonth()` does.
- **The marks** (`previous`, `ended`) compare the computed amounts, never the one-off ones. A private `computedIn()` gives them, so a one-off month doesn't mark itself or the next month as changed or ended.
- **The year:** `usageChargesOfYear()` keeps a month whose total is 0 when a charge in it is one-off, as it keeps an ending. The page lists a 0 charge only when it is one-off.
- **The year summary:** `collect()` passes `oneOff: { note }` on the usage charge item's `source`, as it does for charges. A one-off at 0 is then listed (the `listed` rule in `add`), and the breakdown (`breakdown.ts`) starts a run at it already, because it keys runs on `source.oneOff`. Check that it does for usage charges too, with a Vitest test.
- **The statistics** use `usageChargesOfMonth()`, so they count one-off amounts with no change.

### Rules and writes: reuse the charges'

- **Rules:** `checkMonthException(computed, amount)` with `computed` the month's usual amount. The amount schema is the usage charges' (`amount_invalid`). The note is checked by the shared note schema (`month_exception_note_too_long`, trimmed, empty → null).
- **Writes:** two server functions in `usage-charges/functions.ts`:
  - `setUsageChargeException({ propertyId, usageChargeId, month, amount, note })` is `atomically(db, [delete, insert])`. The insert is `INSERT … SELECT` from `usage_charges`, guarded by the owner check (`owned`) and by `EXISTS` a period of that usage charge covering the month's first day.
  - `removeUsageChargeException({ propertyId, id })` is one guarded `DELETE` by id, scoped to the flat through `usage_charges`. A missed delete gives `month_exception_not_found`.
- **Server-side check:** the server function reads the usage charge's periods, exceptions and the flat's tenancies with occupants through the same loader as the usage charges page. It computes the month's usual amount with `usageChargesOfMonth()` and runs the rules before writing. That gives `usage_charge_not_found`, `sharing_owner_only`, `month_exception_no_amount` and `month_exception_same_amount`.
- **Recording:** both go through `recordChange` as `usage_charge.exception_set` and `usage_charge.exception_removed`, with `propertyId`, `usageChargeId` and `month`, and no amount or note. They are added to `change-history/kinds.ts` (under `usageCharge`) and `texts.ts`, which also gives the change notifications their text.
- **Undo:** removing the usage charge by undoing its only period already deletes the `usage_charges` row, and the cascade removes its exceptions. The confirmation (`UndoDialog` text) gets the count from the loaded `exceptions`, worded like the maintenance charge's.

### The form: a sibling of `ChargeExceptionForm`

- **Route:** `/properties/$propertyId/usage-charges/one-off?charge=<usageChargeId>&month=YYYY-MM&from=usage-charges|ledger&year=`. A member is redirected to the usage charges page, as on the charges' route.
- **The form** is `usage-charges/UsageChargeExceptionForm.tsx`:
  - a `ChoiceField` of the usage charges that have periods;
  - `MonthField`, the amount and the note;
  - the usual amount, for a per-occupant charge with "2 × 22,00 €" from the month's occupants;
  - the difference, and a line saying the amount is the whole month's;
  - *Poista* when the month has a one-off amount.
- It shares the field layout with `ChargeExceptionForm`. If the two grow the same structure, extract a `MonthExceptionFields` component in the group that adds the second form, rather than copying.
- Messages reuse `month_exception_*` where the text fits (`month_exception_title`, `_month_label`, `_amount_label`, `_note_label`, `_note_hint`, `_usually`, `_difference`, `_remove*`, `_save`). New ones:
  - the charge label (*Käyttömaksu*)
  - the whole-month line
  - the per-occupant usual line
  - the link texts
  - the undo count
  - the change history texts
  - the *Poikkeavat kuukaudet* card's empty text

### Opening the forms from the ledger, and coming back

- **Links:** `LedgerLink` changes the computed rows to carry what the form needs:
  - `{ kind: 'charge', key, month, year }`
  - `{ kind: 'usage_charge', id, month, year }`
  - `charges{year}` and `usage_charges{year}` go away.
- **Owner or member:** `LedgerView` gets `canSetOneOff` (role `owner`, the same check as the one-off routes). `LedgerPage`'s `Opens` decides per row:
  - an owner goes to the one-off route with `charge`, `month`, `from=ledger` and `year`;
  - a member goes to the charges page or the usage charges by month page of the year, as today.

  The decision is in the page, not in `ledger.ts`, so the pure rows stay the same for everyone.
- **Coming back:** both one-off routes get `from: 'ledger' | undefined` and `year` in `validateSearch`.
  - With `from=ledger`, saving, removing and closing navigate to `/properties/$propertyId/ledger?year=<year>` after `router.invalidate()`. Without it, they go to the charge's own page as today.
  - Only with `from=ledger`, the form shows a link under its title: *Avaa Vastikkeet* or *Avaa Käyttömaksut*. Opened from those pages, the link would only point back to where the owner came from.
- **Filled in:** both forms already fill in an existing one-off amount when the chosen charge and month have one (`fillIn`). The new form does the same.
- **Capitalised rows:** a capitalised financing charge row opens the one-off form too, because it is a charge month. A missing treatment lists no row, so nothing opens for it.

### Pages

- **The usage charges page** gets the *Poikkeavat kuukaudet* card below the charges in effect and the ended ones, and above the per-occupant note. It is left out when the flat has no usage charges. Owners get *Lisää poikkeava kuukausi* (outlined, in the card); a listed month opens its form for owners. The per-month amounts on this page stay the periods', because it shows the amount in effect today, not a month.
- **The usage charges by month page:** a one-off charge shows *Poikkeava kuukausi*, "tavallisesti X" and the note in place of "Vesi 2 × 22,00 €".
- **The flat details page:** the *Käyttömaksut* card shows this month's amount. On a one-off month it shows *Poikkeava kuukausi* and the usual amount in place of the per-occupant details.
- **The ledger** reads `source.oneOff` on usage charge rows as it does for charges, so the mark and the note show with no new code beyond the source field.

### Data export

The `month_exceptions` sheet gets usage charge rows. `export.server.ts` maps them from the loaded `UsageChargePeriods.exceptions`, so no new query is needed. The sequence column names the usage charge with the existing kind label (`Vesimaksu`, or *other*'s description). `data_export_about_month_exceptions` and the column header `data_export_col_rent_or_charge` are reworded to include usage charges in all three languages.

## Risks / Trade-offs

- **The occupants change after a one-off is set, and its amount now equals the computed one.** The amount is absolute and stays. The same-amount rule applies only when setting, as for charges.
- **A per-occupant owner expects the one-off to scale with the occupants.** The form says the amount is the whole month's and shows the usual computation next to it.
- **The ledger's links now depend on the reader's role.** `LedgerPage.test.tsx` covers an owner and a member. The e2e scenario "Each row opens its source" moves to Jussi, and a new owner scenario covers the form and the return.
- **Two near-identical forms drift apart.** They share `MonthField`, the messages and the rules. Shared fields are extracted if the second form copies more than the layout.

## Migration Plan

- One drizzle-kit migration that adds `usage_charge_exceptions` and its index. It only adds, so the previous version keeps working while the migration runs before the deploy.
- No data migration.
- Rollback: revert the code. The table stays unused until a later migration drops it.

## Open Questions

None. The user decided that the one-off is always a fixed amount for the whole month, and that a ledger row opens the form directly, with a link to the charge's page in the form.
