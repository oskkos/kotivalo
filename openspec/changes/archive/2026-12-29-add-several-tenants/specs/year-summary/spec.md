## MODIFIED Requirements

### Requirement: Flat details for form 7H
The form 7H page SHALL show the flat details form 7H asks for:
- the housing company's name, Business ID and apartment number as stored on the flat. Each missing one SHALL be shown as missing, with an Add button that opens the flat's edit form.
- the tenant: the full name of the tenant whose tenancy ran in the year, on days up to today in the current year; "Several" when more than one tenancy ran or the only one has more than one tenant, as the form's instructions ask; nothing, with a note, when none ran
- a row for the tenant's personal identity code, saying it is not stored in Kotivalo and is filled in on MyTax
- the tenancy period: from the later of the tenancy's start and 1 January to the earlier of its last day and 31 December; the whole year when more than one tenancy ran
- the ownership share: the user's share on the last day of their ownership in the year (31 December, the day before their share ended, or today in the current year)

#### Scenario: Missing housing company details
- **WHEN** `Koivupolku 7 A 4` has no housing company name, Business ID or apartment number, and Annika opens its form 7H page
- **THEN** the three rows show that they are missing, each with Add, and Add opens the flat's edit form

#### Scenario: One tenancy for part of the year
- **WHEN** `Mikko Laine`'s tenancy runs from `2025-01-01` to `2025-09-30`
- **THEN** the tenant is `Mikko Laine` and the tenancy period `1.1.–30.9.2025`

#### Scenario: Several tenancies in the year
- **WHEN** one tenancy ends on `2025-05-31` and the next starts on `2025-06-15`
- **THEN** the tenant is "Several" and the tenancy period `1.1.–31.12.2025`

#### Scenario: The share at the end of the year
- **WHEN** Annika's share is 5000 basis points until `2025-06-30` and 10000 from `2025-07-01`
- **THEN** the ownership share is `100 %`

#### Scenario: The share at the end of the user's period
- **WHEN** Annika's share is 5000 basis points until `2025-06-30` and 0 from `2025-07-01`
- **THEN** the ownership share is `50 %`

#### Scenario: Two tenants in the year's only tenancy
- **WHEN** the year's only tenancy, of `Aino Koski` and `Mikko Lehtinen`, runs from `2025-01-01` to `2025-09-30`
- **THEN** the tenant is "Several" and the tenancy period `1.1.–30.9.2025`, and the flat's page in the PDF lists the tenancy with `Aino Koski ja Mikko Lehtinen`
