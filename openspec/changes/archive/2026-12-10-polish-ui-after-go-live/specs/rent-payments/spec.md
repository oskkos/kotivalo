## MODIFIED Requirements

### Requirement: The rent payments page
Everyone with access to a flat SHALL be able to open its rent payments page from the flat details page. It SHALL show one year at a time, the current year first, with a choice of the current year and the earlier years in which a tenancy of the flat ran or rent was paid. For the chosen year it SHALL show the rent received in the year: the total of the payments of the flat's tenancies whose payment date is in that year, whatever month they are for. It SHALL list the months up to the current one in which a tenancy ran, newest first, each with its status and a line about its payments, opening its payments page, whose Back returns to the chosen year; a month in which two tenancies ran SHALL be listed once per tenancy with the tenant's name. It SHALL warn about the year's months not fully paid ("Months not fully paid"), and say that the year summary does not assume them paid. A month that is not due yet SHALL give its due date once, in its status; its line SHALL give the month's expected rent ("Expected rent of a month") and that no payments are recorded.

#### Scenario: Months newest first with their statuses
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy runs from `2025-03-01` with the due day 5, every month to September 2026 is paid, October has no payments and November has 50000 cents
- **THEN** the page shows 2026 with November "Osittain", October "Myöhässä" and September to January "Maksettu", and a warning about October and November

#### Scenario: Rent is received in the year it is paid
- **WHEN** December 2025's rent of 89000 cents was paid on `2026-01-02`, and the months January to September 2026 were paid in 2026, each 89000 cents
- **THEN** 2026 shows the rent received `8 900,00 €`, and 2025 doesn't count December's payment

#### Scenario: Rent paid in advance before the tenancy
- **WHEN** today is `2026-01-20`, a tenancy starts on `2026-01-01`, and January's rent was paid on `2025-12-28`
- **THEN** the page offers 2026 and 2025

#### Scenario: Two tenancies in the same month
- **WHEN** `Pekka Virtanen`'s tenancy ended on `2025-02-14` and `Aino Koski`'s started on `2025-02-15`
- **THEN** 2025 lists February twice, once with `Pekka Virtanen` and once with `Aino Koski`

#### Scenario: A flat without tenancies
- **WHEN** a user opens the rent payments page of a flat that has never had a tenancy
- **THEN** the page says that rent payments are recorded once the flat has a tenant

#### Scenario: A month not due yet gives its due date once
- **WHEN** today is `2026-12-03`, `Aino Koski`'s tenancy runs from `2025-03-01` with the due day 5 and the rent 89000 cents, and December has no payments
- **THEN** December shows "Erääntyy 5.12." and "890,00 € · ei kirjattuja maksuja", and no "Eräpäivä 5.12."
