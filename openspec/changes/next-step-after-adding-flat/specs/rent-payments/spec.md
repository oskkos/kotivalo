## MODIFIED Requirements

### Requirement: Recording a rent payment
An owner of a flat SHALL be able to record that rent was paid for a month of a tenancy: the amount and the payment date. The form SHALL open from the rent card on the flat details page (this month) and from a month's payments page, and SHALL show the month and the tenant. The amount SHALL default to the month's expected rent still missing ("Expected rent of a month"), or to empty when the rent is not set, and SHALL be more than 0 and at most 100 000 €, with at most two decimals, written with a comma or a point (`rent_payment_amount_invalid`). The payment date SHALL default to the month's due date ("The rent status of a month"), or to today while the due date is still ahead, so that a past month entered later gets its own date and year, and SHALL NOT be in the future (`rent_payment_date_in_future`); it MAY be before the month, for rent paid in advance. The month SHALL be a month in which the tenancy runs (`rent_payment_month_outside_tenancy`). A month MAY have several payments, and their total MAY exceed the expected rent. The payment SHALL record the user who recorded it. A member SHALL NOT be able to record payments.

#### Scenario: Recording this month's rent from the details page
- **WHEN** today is `2026-11-22`, `Aino Koski` rents `Kuusikuja 3 B 12` from `2025-03-01` with the due day 5 and the rent 89000 cents, and Annika chooses "Merkitse maksetuksi" on the details page and saves without changes
- **THEN** a payment of 89000 cents for `2026-11` paid on `2026-11-05`, the due date, is stored, and the rent card shows "Maksettu 5.11."

#### Scenario: A past month defaults to its due date
- **WHEN** today is `2026-12-22`, the due day is 5, and Annika opens the form for March 2025 on its month's payments page
- **THEN** the payment date shows `5.3.2025`

#### Scenario: Before the due date the date defaults to today
- **WHEN** today is `2026-11-03`, the due day is 5, and Annika opens the form for November 2026
- **THEN** the payment date shows `3.11.2026`

#### Scenario: Rent paid in advance defaults to today
- **WHEN** today is `2026-12-22`, the due day is 5, and Annika opens the form for January 2027 on its month's payments page
- **THEN** the payment date shows `22.12.2026`

#### Scenario: The first month defaults to the tenancy's start
- **WHEN** today is `2026-11-22`, the due day is 5, and the tenancy started on `2026-11-15`
- **THEN** the form for November 2026 shows the payment date `15.11.2026`

#### Scenario: A smaller amount leaves the month partly paid
- **WHEN** Annika records 50000 cents paid on `4.11.2026` for November
- **THEN** the rent card shows "Osittain maksettu" and "puuttuu 390,00 €"

#### Scenario: A second payment defaults to the missing amount
- **WHEN** November has a payment of 50000 cents, and Annika opens the form again
- **THEN** the amount shows `390,00`, and saving it makes the rent card show "Maksettu" with the second payment's date

#### Scenario: A payment date in the future is refused
- **WHEN** today is `2026-11-22`, and an owner records a payment dated `23.11.2026`
- **THEN** the date field shows the reason `rent_payment_date_in_future`, and nothing is stored

#### Scenario: An invalid amount is refused
- **WHEN** an owner records the amount `0` or `890,555`
- **THEN** the amount field shows the reason `rent_payment_amount_invalid`, and nothing is stored

#### Scenario: A month outside the tenancy is refused
- **WHEN** `Aino Koski`'s tenancy starts on `2025-03-01`, and an owner sends a payment for `2025-02` to the server
- **THEN** it is refused with the reason `rent_payment_month_outside_tenancy`, and nothing is stored

#### Scenario: A member can't record a payment
- **WHEN** Jussi, a member of the flat, sends a payment to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored
