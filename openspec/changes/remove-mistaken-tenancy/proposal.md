## Why

A tenancy added by mistake can be removed only before its start day: on a wrong flat, as a duplicate, or as an earlier tenancy entered wrongly. From the start day on, removing is refused with `tenancy_already_started`. An earlier tenancy added to record the history has always started, so a mistake there stays for good. It takes up its dates, because tenancies can't overlap, and it counts in the occupancy rate (#277).

What removing must never do is take money with it. Rent payments are taxable income on form 7H row 2.1, and a deposit return records the rent kept from the deposit as payments. The database cascade would delete both without a word.

## What Changes

- **Removing is allowed whatever the dates,** when no money is recorded on the tenancy: no rent payments and no deposit return. This covers a running tenancy, an ended one and one still to come. Its rent periods, one-off rents, occupants, tenant fees and their amounts go with it. **BREAKING** (behaviour): `tenancy_already_started` is no longer a reason, and the reason and its messages are removed.
- **Money blocks it, with a reason that says what to delete first.**
  - Rent payments are refused with `tenancy_has_payments`, as today.
  - A deposit return is refused with a new reason, `tenancy_remove_has_deposit_return`. Deleting the return also deletes the rent payments it recorded, so the reason points to the return first.
  - Both checks are in the delete statement itself, so a payment recorded between the read and the write still blocks it.
- **The confirmation says what removing means.** It names the tenant and the dates, and says that the rent, occupants and fees go with the tenancy and that its leases stay on the flat without a tenancy. For a tenancy that has started, it also says that a tenancy that really ended should be ended, not removed.
- **Where:** *Poista vuokrasuhde* stays in the tenancy's correction form (*Muokkaa*). That form opens from the Tenancy page for the current tenancy and from its own page for any other one (#276). After removing, the owner lands on the Tenancy page.
- **Unchanged:**
  - Owners only; members are refused with `sharing_owner_only`.
  - A flat read-only under the plan can't remove (`recordOnFlat`, as today).
  - A removal is recorded in the change history as `tenancy.removed` and logged with ids.

**Not in this change:**
- Erasing a former tenant's personal data at their request. The payments have to be kept for taxation, so clearing the name and contact details is likely the answer, not removing the tenancy. That is a separate need, and nothing is decided about it here.
- Undoing a removal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: _Removing a tenancy that hasn't started_ is renamed _Removing a tenancy added by mistake_. It allows any date, refuses rent payments and a deposit return, and its confirmation says what goes and what stays.
- `rent-payments`: _Payments stay inside their tenancy_ refers to the renamed requirement and no longer limits it to a tenancy that hasn't started.
- `documents`: _A lease's tenancy_ refers to the renamed requirement.

## Impact

- **Tables:** none added or altered, no migration. Every table that references `tenancies` already cascades (`tenancy_rents`, `tenancy_rent_exceptions`, `tenancy_occupants`, `tenant_fees`, `tenant_fee_amounts`, `deposit_returns`, `rent_payments`), except `property_documents.tenancy_id`, which is set to null. That is why the delete must refuse payments and a return itself.
- **Code:**
  - `features/tenancies/`: the repository write `removeNotStarted` becomes `removeMistaken`, the server function `removeTenancy`, `RemoveTenancyDialog`, `TenancyForm`.
  - The correction route `…/tenancy/$tenancyId/edit`.
  - `lib/reasons.ts`.
- **UI:** the correction form (_Muokkaa_) and its confirmation dialog. The Design canvas has no screen for removing a tenancy; the dialog stays as it is, with new text.
- **Personal data:** no new kind and no new reader. Removing deletes the tenancy's own data, as it does today before the start day. The privacy notice already says that deleted data goes away, and the backups expire in 30 days. Neither the privacy notice nor the terms change.
- **Tier:** free, as tenancies are.
- **Docs:**
  - `docs/agents/current-state.md` and CONCEPT.md's Tenancy row.
  - The user guide page _Vuokrasuhteen päättyminen_ in three languages, whose section on removing a tenancy that hasn't started becomes the section on removing one added by mistake.
