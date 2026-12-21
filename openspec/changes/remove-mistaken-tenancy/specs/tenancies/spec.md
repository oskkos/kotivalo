## RENAMED Requirements

- FROM: `### Requirement: Removing a tenancy that hasn't started`
- TO: `### Requirement: Removing a tenancy added by mistake`

## MODIFIED Requirements

### Requirement: Removing a tenancy added by mistake
An owner SHALL be able to remove a tenancy added by mistake from the tenancy's correction form after a confirmation, whatever its dates: before its start day, while it runs, or after it has ended. Examples are a tenant who withdrew before moving in, a tenancy on the wrong flat, a duplicate, or an earlier tenancy entered wrongly.

Removing SHALL be refused when money is recorded on the tenancy:
- a deposit return, with the reason `tenancy_remove_has_deposit_return`. It is checked first, because deleting the return also deletes the rent payments it recorded ("Correcting and deleting a deposit return").
- rent payments, with the reason `tenancy_has_payments` ("Payments stay inside their tenancy").

Both SHALL be checked in the same write as the removal, so a payment or a return recorded meanwhile also refuses it. A refused removal SHALL change nothing.

The tenancy's rent periods, one-off rents, occupants, and tenant fees with their amounts SHALL be removed with it. Its leases SHALL stay on the flat without a tenancy ("A lease's tenancy").

The confirmation SHALL:
- name the tenant and the tenancy's dates
- say that its rent, occupants and fees are removed with it and that its leases stay with the flat
- for a tenancy whose start day has come, say that a tenancy that really ended is ended ("Ending a tenancy"), not removed

After removing, the owner SHALL land on the Tenancy page. A removal SHALL log `tenancy.removed` with the ids and be recorded in the change history ("Recording a flat's changes"). A member SHALL NOT be able to remove a tenancy.

#### Scenario: Removing a tenancy whose tenant withdrew
- **WHEN** today is `2026-11-22`, `Mikko Lehtinen`'s fixed-term tenancy starts on `1.1.2027` with the rent 91000 cents, and Annika removes it from its correction form and confirms
- **THEN** the Tenancy page no longer lists `Mikko Lehtinen`, and no rent period of his tenancy is stored

#### Scenario: Removing an earlier tenancy entered wrongly
- **WHEN** today is `2026-11-22`, `Pekka Virtanen`'s tenancy ran from `2023-06-01` to `2025-02-28` with the rent 82000 cents, two occupants and a water fee of 2200 cents per occupant, no payment or deposit return is recorded for it, and Annika opens *Muokkaa* on its own page and selects *Poista vuokrasuhde*
- **THEN** the confirmation names `Pekka Virtanen` with `1.6.2023–28.2.2025` and says that a tenancy that really ended is ended, not removed; after she confirms, the Tenancy page no longer lists `Pekka Virtanen`, and no rent period, occupants or fee of his tenancy is stored

#### Scenario: Removing the current tenancy added to the wrong flat
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy on `Kuusikuja 3 B 12` started on `2026-11-01` but belongs to another flat, no payment is recorded for it, and Annika removes it and confirms
- **THEN** the Tenancy page of `Kuusikuja 3 B 12` says that the flat is vacant, and the flats list shows it vacant

#### Scenario: A tenancy with rent payments can't be removed
- **WHEN** `Pekka Virtanen`'s tenancy from `2023-06-01` to `2025-02-28` has a payment of 82000 cents for `2024-01`, and Annika removes it
- **THEN** it is refused with the reason `tenancy_has_payments`, and the tenancy and the payment stay

#### Scenario: A tenancy with a deposit return can't be removed
- **WHEN** `Aino Koski`'s tenancy ended on `2026-12-31` with the deposit 178000 cents, a return on `2027-01-05` kept 40000 cents for unpaid rent, and Annika removes the tenancy
- **THEN** it is refused with the reason `tenancy_remove_has_deposit_return`, and the tenancy, the return and the payment it recorded stay

#### Scenario: A payment recorded meanwhile blocks the removal
- **WHEN** an owner's removal of `Pekka Virtanen`'s tenancy reads no payments, and a payment for `2024-01` is recorded before the removal is written
- **THEN** the removal is refused with the reason `tenancy_has_payments`, and the tenancy and the payment stay

#### Scenario: A member can't remove a tenancy
- **WHEN** Jussi, a member, sends removing a tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged
