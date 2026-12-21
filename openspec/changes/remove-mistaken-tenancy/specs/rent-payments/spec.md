## MODIFIED Requirements

### Requirement: Payments stay inside their tenancy
Recorded payments SHALL stay within the months of their tenancy. Correcting a tenancy's start or end ("Correcting a tenancy"), ending it ("Ending a tenancy", "Ending a fixed-term tenancy early") so that a month with payments would fall outside it SHALL be refused with the reason `tenancy_has_payments_outside`, and removing a tenancy that has payments ("Removing a tenancy added by mistake") SHALL be refused with the reason `tenancy_has_payments`, whatever the tenancy's dates. Nothing SHALL change. The owner deletes those payments first.

**No Playwright test:** server-side checks with the same forms and reason display as the tenancy forms' browser tests; Vitest covers them.

#### Scenario: Ending before a paid month is refused
- **WHEN** `Aino Koski`'s rent for `2027-01` was paid in advance, and an owner ends the tenancy with the last rent day `2026-12-31`
- **THEN** it is refused with the reason `tenancy_has_payments_outside`, and the tenancy is unchanged

#### Scenario: Correcting the start past a paid month is refused
- **WHEN** `Aino Koski`'s tenancy starts on `2025-03-01` and March 2025 has a payment, and an owner corrects the start to `2025-04-01`
- **THEN** it is refused with the reason `tenancy_has_payments_outside`, and the tenancy is unchanged

#### Scenario: Moving the start within the paid month is allowed
- **WHEN** March 2025 has a payment, and an owner corrects the start from `2025-03-01` to `2025-03-15`
- **THEN** the correction is saved, and March's expected rent becomes 17 of 31 days

#### Scenario: Removing a tenancy with payments is refused
- **WHEN** `Mikko Lehtinen`'s tenancy starts on `2027-01-01` and January 2027 was paid in advance, and an owner removes it
- **THEN** it is refused with the reason `tenancy_has_payments`, and the tenancy and the payment stay
