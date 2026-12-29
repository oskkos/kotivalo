## MODIFIED Requirements

### Requirement: Adding a tenant
An owner of a flat SHALL be able to add a tenant to it from the Tenancy page: the tenant's name, an optional phone number and email address, the contract type (open-ended or fixed-term), the date the contract was made, the start date, the end date for a fixed-term contract, the monthly rent and the due day. *Contract made* SHALL default to the start date. When the start is before today, the owner SHALL be able to record the tenancy's ending in the same form: who gave notice, the notice date and the last rent day, under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", with the same reasons. The tenancy SHALL record the user who added it. The owner SHALL be able to attach the signed lease in the same form ("Attaching the lease on the new tenant form"). After saving, the owner SHALL land on the Tenancy page, which shows the new tenancy. A member SHALL NOT be able to add a tenant.

#### Scenario: Adding an open-ended tenancy
- **WHEN** today is `2026-11-22`, and Annika, owner of `Kuusikuja 3 B 12` since `2025-03-01` with no tenancy, adds `Aino Koski`, open-ended, contract made `12.2.2025`, starting `1.3.2025`, rent `890`, due day `5`
- **THEN** the Tenancy page shows `Aino Koski`, "Voimassa", "Toistaiseksi voimassa", contract made `12.2.2025`, start `1.3.2025`, rent `890,00 €/kk` and due day "kuun 5. päivä"

#### Scenario: Adding a fixed-term tenancy
- **WHEN** Annika adds `Mikko Lehtinen`, fixed-term from `1.1.2027` to `31.12.2027`, to a vacant flat
- **THEN** the Tenancy page shows `Mikko Lehtinen` with "Alkaa 1.1.2027" and the term `1.1.2027–31.12.2027`

#### Scenario: Contract made defaults to the start date
- **WHEN** an owner enters the start date `15.3.2027` in the new tenant form and leaves *Contract made* untouched
- **THEN** *Contract made* shows `15.3.2027`

#### Scenario: Adding an earlier tenancy with its ending
- **WHEN** today is `2026-11-22`, the flat's tenancy of `Aino Koski` runs open-ended from `2025-03-01`, and Annika adds `Pekka Virtanen`, open-ended from `1.6.2023`, with the tenant's notice on `20.1.2025` and the last rent day `28.2.2025`
- **THEN** the tenancy is stored with the last rent day `2025-02-28`, and the Tenancy page lists `Pekka Virtanen` as ended under the other tenancies

#### Scenario: The ending of an earlier tenancy follows the notice rules
- **WHEN** today is `2026-11-22`, and an owner adds an open-ended tenancy from `1.6.2023` with the landlord's notice on `10.1.2025`, the contract made on `15.5.2023` and the last rent day `28.2.2025`
- **THEN** it is refused with the reason `tenancy_end_before_notice_period`, because the earliest last rent day is `2025-07-31`, and nothing is stored

#### Scenario: The ending can't be recorded for a tenancy that hasn't started
- **WHEN** today is `2026-11-22`, and an owner sends a new tenancy starting `2027-01-01` with an agreed ending on `20.11.2026` and the last rent day `31.12.2026` to the server
- **THEN** it is refused with the reason `tenancy_notice_before_start`, and nothing is stored

#### Scenario: A member can't add a tenant
- **WHEN** Jussi, a member of the flat, sends a new tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored
