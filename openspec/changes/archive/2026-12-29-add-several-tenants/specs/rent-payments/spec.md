## MODIFIED Requirements

### Requirement: Marking a year's rent as paid
Someone who may record on a flat SHALL be able to record the missing rent of a year's months at once on the rent payments page. The months to mark SHALL be the months of the chosen year, of every tenancy of the flat, whose due date has passed and whose status is *Late* or *Partly paid* ("The rent status of a month"), whatever the year. A month that is not past its due date, has nothing to pay or has no rent set SHALL NOT be among them. The page SHALL offer the action, naming the year, when there are at least two such months, and SHALL NOT offer it to someone who can't record on the flat.

The action SHALL open a confirmation that lists the months oldest first, each with a checkbox and the amount to record, which SHALL be the month's expected rent still missing ("Expected rent of a month"), and the total of the ticked months. Every month SHALL be ticked at first. When the months are of more than one tenancy, they SHALL be listed under each tenancy's tenants, by first names ("How a tenancy's tenants are named"). The confirmation SHALL say that each month's due date becomes its payment date, and that rent received in another year is to be left out and recorded on its own. It SHALL NOT be possible to save with no month ticked. One confirmation SHALL list at most 24 months, the oldest of the year; the page SHALL offer the action again for the rest.

Saving SHALL record one payment for each ticked month, for the amount shown, paid on the month's due date, by the user who saved. They SHALL be ordinary payments: each is shown, counted and deleted as one recorded on its own. The payments SHALL be recorded all or none. When a ticked month's missing amount is no longer the amount shown, or the flat's payments change before the write, nothing SHALL be recorded, and the save SHALL be refused with the reason `rent_payments_changed`; the confirmation SHALL then stay open with the months and amounts as they are now. A month or a tenancy that isn't among the flat's months to mark SHALL be refused with the same reason. A user who can't record on the flat SHALL be refused as in "Recording a rent payment".

Marking SHALL be logged once as `rent_payment.year_recorded` with the flat's id and the number of payments, and no amounts or names.

#### Scenario: Marking a past year as paid
- **WHEN** today is `2026-12-22`, `Aino Koski` rents `Kuusikuja 3 B 12` from `2014-01-01` with the due day 5, the rent is 70000 cents and 72000 cents from `2014-06-01`, no payments are recorded, and Annika chooses 2014 and then "Merkitse vuoden 2014 vuokrat maksetuiksi"
- **THEN** the confirmation lists January to May with `700,00 €` each, June to December with `720,00 €` each and the total `8 540,00 €`, and saving it shows every month of 2014 "Maksettu" and the rent received in 2014 as `8 540,00 €`

#### Scenario: Leaving a month out
- **WHEN** every month of 2014 is late, and Annika unticks March in the confirmation and saves
- **THEN** the total was shown without March, March 2014 is still "Myöhässä", and the other eleven months are "Maksettu"

#### Scenario: No month ticked
- **WHEN** Annika unticks every month in the confirmation
- **THEN** the total is `0,00 €` and saving is not possible

#### Scenario: Each month is paid on its due date
- **WHEN** a tenancy started on `2014-01-15` with the due day 31, and January and February 2014 are marked as paid
- **THEN** January's payment is dated `2014-01-31` and February's `2014-02-28`

#### Scenario: A partly paid month gets the rest
- **WHEN** the rent is 89000 cents, October 2025 has a payment of 50000 cents, November 2025 has none, and both are marked as paid
- **THEN** October gets a second payment of 39000 cents and November one of 89000 cents

#### Scenario: Only months past their due date are listed
- **WHEN** today is `2026-12-03`, the due day is 5, and October, November and December 2026 have no payments, except 10000 cents paid in advance for December
- **THEN** October and November are to be marked, and December is not

#### Scenario: Months without a rent or with nothing to pay are left out
- **WHEN** a tenancy's rent is known from `2014-03-01`, June 2014 is a rent-free month, and 2014 has no payments
- **THEN** March to May and July to December 2014 are to be marked, and January, February and June are not

#### Scenario: Two tenants in the year
- **WHEN** `Pekka Virtanen`'s tenancy ended on `2014-06-15`, `Aino Koski`'s started on `2014-06-16`, and 2014 has no payments
- **THEN** the confirmation lists January to June under `Pekka` and June to December under `Aino`, June by days for both

#### Scenario: One unpaid month is recorded on its own
- **WHEN** only March 2025 is late in 2025
- **THEN** the rent payments page of 2025 doesn't offer marking the year

#### Scenario: Saving the same months twice
- **WHEN** the same confirmed months of 2014 are sent twice
- **THEN** the second is refused with `rent_payments_changed`, and each month has one payment

#### Scenario: A co-owner recorded a month in between
- **WHEN** Annika has the confirmation open for 2025 with every month, Jussi records March 2025's rent, and Annika saves
- **THEN** nothing is recorded, the confirmation says that the payments have changed, and March is no longer listed

#### Scenario: The rent changed in between
- **WHEN** the confirmation of 2014 shows 89000 cents a month, the rent is corrected to 70000 cents, and the confirmed months are then sent
- **THEN** they are refused with `rent_payments_changed` and no payment is recorded

#### Scenario: Another flat's tenancy
- **WHEN** Annika sends a month of a tenancy of another flat with the id of `Kuusikuja 3 B 12`
- **THEN** it is refused with `rent_payments_changed` and no payment is recorded

#### Scenario: A member can't mark a year as paid
- **WHEN** Liisa is a member of `Kuusikuja 3 B 12` without recording rights, and every month of 2014 is late
- **THEN** the page doesn't offer marking the year to her, and marking sent to the server is refused with `sharing_owner_only`

#### Scenario: More than 24 months to mark
- **WHEN** a year has 26 months to mark, because the tenant changed in the middle of every month
- **THEN** the oldest 24 are listed, and after saving them the page offers the remaining 2

#### Scenario: Marking a year is logged once
- **WHEN** Annika marks the 12 months of 2014 as paid
- **THEN** one `rent_payment.year_recorded` line is logged at `info` with the flat's id and 12 payments, and no `rent_payment.recorded` line

### Requirement: The month's rent payments page
Everyone with access to a flat SHALL be able to open a month's payments page for a tenancy from the rent card on the details page and from the rent payments page. It SHALL show the month, the tenants' first names ("How a tenancy's tenants are named"), the due date, the status, the expected rent, the total paid and the amount missing, and the payments with their amount, payment date and who recorded them. When the tenancy has fees or a one-off rent in the month, the page SHALL show the expected rent's breakdown: the rent and each fee with its amount, a per-occupant fee with the occupants and the amount per occupant, a one-off rent with the words *Poikkeava kuukausi*, the usual rent and its note, and a link to the tenancy's page ("The page of another tenancy"). Owners SHALL see *Poikkeava vuokra tälle kuukaudelle*, which opens the one-off rent form for the month ("A one-off rent for a month") and returns to this page; when the month has a one-off rent, its row SHALL open its form instead. Owners SHALL see "Lisää maksu" and a delete button on each payment; members SHALL NOT, nor the one-off rent's buttons. The payment form SHALL default to the amount missing of the expected rent with the fees, and say that the rent and the fees are recorded as one payment.

#### Scenario: The month's payments
- **WHEN** November has a payment of 50000 cents on `2026-11-04` recorded by Annika, and Jussi opens the month's payments page
- **THEN** it shows "Marraskuun vuokra", `Aino`, the due date `5.11.2026`, "Osittain maksettu", the rent `890,00 €`, paid `500,00 €`, missing `390,00 €`, and the payment `500,00 €` paid `4.11.2026` recorded by Annika

#### Scenario: A member sees the payments but can't change them
- **WHEN** Jussi, a member of the flat, opens a month's payments page
- **THEN** he sees the payments, no button to add or delete them and no button to set a one-off rent

#### Scenario: The breakdown of the rent and the fees
- **WHEN** `Aino Koski`'s rent is 89000 cents, she has two occupants, a water fee of 2200 cents per occupant and a parking fee of 1500 cents, November has a payment of 50000 cents, and Annika opens November's payments page
- **THEN** it shows the expected `949,00 €`, paid `500,00 €`, missing `449,00 €`, and the breakdown: rent `890,00 €`, `Vesimaksu` "2 × 22,00 €" `44,00 €` and `Autopaikka` `15,00 €`

#### Scenario: The rent and the fees as one payment
- **WHEN** November has no payments, and Annika chooses "Merkitse maksetuksi" for November with the same rent and fees
- **THEN** the amount shows `949,00`, and saving it makes November "Maksettu"

#### Scenario: A discount set from the month's payments page
- **WHEN** `Aino Koski`'s rent is 89000 cents, December 2026 has no payments, and Annika opens December's payments page, selects *Poikkeava vuokra tälle kuukaudelle* and sets `600` with the note `Remontti`
- **THEN** December's payments page opens again with the expected `600,00 €`, the rent `600,00 €` with "Poikkeava kuukausi", "tavallisesti 890,00 €" and `Remontti`, and "Merkitse maksetuksi" offers `600,00`

#### Scenario: The link to an ended tenancy
- **WHEN** `Aino Koski`'s tenancy with a water fee ended on `2026-12-31`, `Mikko Lehtinen`'s runs from `2027-01-01`, and Annika selects the link to the tenancy on `Aino Koski`'s payments page of December 2026
- **THEN** `Aino Koski`'s own page opens

### Requirement: The rent payments page
Everyone with access to a flat SHALL be able to open its rent payments page from the flat details page. It SHALL show one year at a time, the current year first, with a choice of the current year and the earlier years in which a tenancy of the flat ran or rent was paid. For the chosen year it SHALL show the rent received in the year: the total of the payments of the flat's tenancies whose payment date is in that year, whatever month they are for. It SHALL list the months up to the current one in which a tenancy ran, newest first, each with its status and a line about its payments, opening its payments page, whose Back returns to the chosen year; a month in which two tenancies ran SHALL be listed once per tenancy with the tenants' first names ("How a tenancy's tenants are named"). It SHALL warn about the year's months not fully paid ("Months not fully paid"), and say that the year summary does not assume them paid. A month that is not due yet SHALL give its due date once, in its status; its line SHALL give the month's expected rent ("Expected rent of a month") and that no payments are recorded.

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
- **THEN** 2025 lists February twice, once with `Pekka` and once with `Aino`

#### Scenario: A flat without tenancies
- **WHEN** a user opens the rent payments page of a flat that has never had a tenancy
- **THEN** the page says that rent payments are recorded once the flat has a tenant

#### Scenario: A month not due yet gives its due date once
- **WHEN** today is `2026-12-03`, `Aino Koski`'s tenancy runs from `2025-03-01` with the due day 5 and the rent 89000 cents, and December has no payments
- **THEN** December shows "Erääntyy 5.12." and "890,00 € · ei kirjattuja maksuja", and no "Eräpäivä 5.12."
