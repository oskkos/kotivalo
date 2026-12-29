# rent-payments Specification

## Purpose
Rent received for a tenancy's months (CONCEPT.md §4.2): recording payments (several per month) and deleting a wrong one (owners only), a month's expected rent, the tenancy's rent (or its one-off rent for the month) and its tenant fees (each by days in a month a tenancy starts or ends in, with the breakdown on the month's payments page), and its status computed from the rent, fee and occupants periods, the due day and the payments, never stored, the months not fully paid of this and last year, the month's payments page and the rent payments page by year with the rent received by payment date. A year's missing rent can be marked as paid at once, after one confirmation, for a rent history moved in from elsewhere. This month's rent across the flats on the flats list: the summary of received and expected rent and a status chip on each card. Payments stay inside their tenancy. The rent received goes into form 7H in year-summary, and rent late email reminders are in reminders.
## Requirements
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

### Requirement: Deleting a rent payment
An owner SHALL be able to delete a recorded payment from the month's payments page after a confirmation, for example to record it again with the right amount or date. Payments SHALL NOT be edited. A payment recorded by a deposit return ("Rent kept from the deposit") SHALL NOT be deleted on its own: the page SHALL NOT offer deleting it, and the server SHALL refuse it with the reason `rent_payment_from_deposit`; correcting or deleting the return changes it ("Correcting and deleting a deposit return"). A member SHALL NOT be able to delete payments.

#### Scenario: Deleting a wrongly recorded payment
- **WHEN** November's only payment is 89000 cents on `2026-11-03`, and Annika deletes it and confirms
- **THEN** the month's payments page lists no payments, and the month's status is computed without it

#### Scenario: A payment from the deposit can't be deleted on its own
- **WHEN** December 2026 has a payment of 30000 cents recorded by a deposit return, and an owner sends deleting it to the server
- **THEN** it is refused with the reason `rent_payment_from_deposit`, and the payment stays; the month's payments page shows it as *Vakuudesta* without a delete button

#### Scenario: A member can't delete a payment
- **WHEN** Jussi, a member of the flat, sends deleting a payment to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the payment stays

### Requirement: Expected rent of a month
A month's expected rent for a tenancy SHALL be the tenancy's own rent in that month ("The rent of a tenancy") and each of its tenant fees in that month ("Tenant fees are recorded as periods"), each in proportion to the days of the month the tenancy runs: the amount × the tenancy's days in the month ÷ the month's days, rounded to the nearest cent, halves up, for the rent and for each fee separately, and then added up. For a month the tenancy runs in full it SHALL be the month's rent and fees. When the month has a one-off rent ("A one-off rent for a month"), the rent part SHALL be the one-off rent in full, not in proportion to the days, and the fees SHALL still be in proportion to the days. The breakdown (the rent and each fee with its amount in the month) SHALL be kept with the expected rent, and a one-off rent SHALL be marked in it with the rent periods' amount and its note. When the tenancy has no rent in the month, the expected rent SHALL be unknown, whatever its fees, and the month's status SHALL be *Rent not set*. When the tenant changes mid-month, each tenancy's part of the month SHALL use its own rent and fees.

**No Playwright test:** a pure calculation from the tenancy's rent, fee and occupants periods and dates; Vitest covers it, and the details page and the month's payments page show it in the browser tests of "The flat details page" and "The month's rent payments page".

#### Scenario: A full month
- **WHEN** a tenancy runs from `2025-03-01` without an end, with the rent 89000 cents from `2025-03-01`
- **THEN** the expected rent of `2026-11` is 89000 cents

#### Scenario: A tenancy starting mid-month
- **WHEN** a tenancy starts on `2026-11-15` with the rent 89000 cents
- **THEN** the expected rent of `2026-11` is 47467 cents (16 of 30 days)

#### Scenario: A tenancy ending mid-month
- **WHEN** a tenancy's rent is 89000 cents, and its last rent day is `2027-01-14`
- **THEN** the expected rent of `2027-01` is 40194 cents (14 of 31 days)

#### Scenario: A rent change during the tenancy
- **WHEN** a tenancy runs from `2025-03-01` with the rent 89000 cents from `2025-03-01` and 92000 cents from `2026-03-01`
- **THEN** the expected rent of `2026-02` is 89000 cents and of `2026-03` 92000 cents

#### Scenario: A tenant change with a new rent mid-month
- **WHEN** `Pekka Virtanen`'s tenancy has the rent 80000 cents and its last rent day is `2026-11-14`, and `Aino Koski`'s starts on `2026-11-15` with the rent 90000 cents
- **THEN** the expected rent of `2026-11` is 37333 cents (14 of 30 days of 80000) for the first and 48000 cents (16 of 30 days of 90000) for the second

#### Scenario: No rent set
- **WHEN** a tenancy runs in `2026-11` and has no rent in that month
- **THEN** the expected rent is unknown, and the month's status is *Rent not set*

#### Scenario: The rent with the tenant fees
- **WHEN** a tenancy runs from `2025-03-01` with the rent 89000 cents, two occupants, a water fee of 2200 cents per occupant and a parking fee of 1500 cents
- **THEN** the expected rent of `2026-11` is 94900 cents: the rent 89000, water 4400 and parking 1500 cents

#### Scenario: Fees by days in a partial month
- **WHEN** a tenancy starts on `2026-11-15` with the rent 89000 cents, one occupant and a water fee of 2200 cents per occupant
- **THEN** the expected rent of `2026-11` is 48640 cents: the rent 47467 and water 1173 cents (16 of 30 days each)

#### Scenario: A one-off rent in a full month
- **WHEN** a tenancy runs from `2025-03-01` with the rent 89000 cents, a parking fee of 1500 cents, and December 2026 has the one-off rent 60000 cents with the note `Remontti`
- **THEN** the expected rent of `2026-12` is 61500 cents: the rent 60000 cents marked one-off with 89000 cents and `Remontti`, and parking 1500 cents

#### Scenario: A one-off rent in a partial month is not prorated
- **WHEN** a tenancy starts on `2026-11-15` with the rent 89000 cents, one occupant, a water fee of 2200 cents per occupant, and November 2026 has the one-off rent 40000 cents
- **THEN** the expected rent of `2026-11` is 41173 cents: the rent 40000 and water 1173 cents (16 of 30 days)

#### Scenario: A rent-free month
- **WHEN** a tenancy without fees has the rent 89000 cents, the due day is 5, December 2026 has the one-off rent 0 cents and no payments, and the day is `2026-12-20`
- **THEN** the expected rent of `2026-12` is 0 cents, December is *Nothing to pay*, and it is not a month not fully paid

#### Scenario: Fees without a rent
- **WHEN** a tenancy has a parking fee of 1500 cents in `2026-11` and no rent in that month
- **THEN** the expected rent is unknown, and the month's status is *Rent not set*

### Requirement: The rent status of a month
A month's rent status for a tenancy on a given day SHALL be computed, never stored, from its expected rent, its payments and its due date. The due date SHALL be the tenancy's due day in that month, the month's last day in a shorter month ("Tenancy dates and details"), and no earlier than the tenancy's start. The status SHALL be:
- *Paid* (with the date of the latest payment) when the payments add up to at least the expected rent
- *Partly paid* (with the missing amount) when there are payments adding up to less
- *Late* (with the days since the due date) when there are no payments and the day is after the due date
- *Due* (with the due date) when there are no payments and the day is on or before the due date
- *Nothing to pay* when the expected rent is 0 € and there are no payments
- *Rent not set* when the expected rent is unknown, whatever the payments
For a day before the tenancy starts, the flat details page SHALL show *No rent this month* with the tenancy's start instead.

**No Playwright test:** a pure calculation from the expected rent, the payments and the day; Vitest covers it, and the details page shows the statuses in the browser tests of "The flat details page".

#### Scenario: Due until the due date
- **WHEN** the due day is 5, November has no payments, and the day is `2026-11-05`
- **THEN** November is *Due 5.11.*

#### Scenario: Late from the day after the due date
- **WHEN** the due day is 5, November has no payments, and the day is `2026-11-22`
- **THEN** November is *Late 17 days*

#### Scenario: Partly paid
- **WHEN** the expected rent is 89000 cents and November has a payment of 50000 cents
- **THEN** November is *Partly paid*, 39000 cents missing

#### Scenario: Paid in two payments
- **WHEN** the expected rent is 89000 cents, and November has payments of 50000 cents on `2026-11-04` and 39000 cents on `2026-11-20`
- **THEN** November is *Paid 20.11.*

#### Scenario: Paid more than expected
- **WHEN** the expected rent is 89000 cents and November has a payment of 90000 cents
- **THEN** November is *Paid*

#### Scenario: A rent of 0 € is never late
- **WHEN** the rent is 0 cents, the due day is 5, November has no payments, and the day is `2026-11-22`
- **THEN** November is *Nothing to pay*, and it is not a month not fully paid

#### Scenario: The due date in the first month is no earlier than the start
- **WHEN** the due day is 5, a tenancy starts on `2026-11-15`, and the day is `2026-11-10`
- **THEN** November's due date is `2026-11-15`, and on `2026-11-16` without payments it is *Late 1 day*

#### Scenario: The due day in a shorter month
- **WHEN** the due day is 31
- **THEN** the due date of `2027-02` is `2027-02-28`

### Requirement: Months not fully paid
The months not fully paid of a flat on a given day SHALL be the months of its tenancies in the current and the previous calendar year, up to and including the current month, whose status on that day is *Late* or *Partly paid*. A month that is *Due* or *Rent not set* SHALL NOT count. The flat details page SHALL warn about these months other than the one its rent card shows, opening the rent payments page on the year of the newest of them, and the rent payments page SHALL warn about those of the chosen year.

**No Playwright test:** a pure selection of months by their status; Vitest covers it, and the warnings are shown in the browser tests of "The flat details page" and "The rent payments page".

#### Scenario: Earlier months of this and last year count
- **WHEN** today is `2026-01-20`, the due day is 5, December 2025 has no payments and January 2026 has none
- **THEN** December 2025 and January 2026 are not fully paid, and the details page warns about December 2025

#### Scenario: Months two years back don't count
- **WHEN** today is `2026-11-22`, and a tenancy that ran in 2023 and 2024 has no payments
- **THEN** none of its months are not fully paid

#### Scenario: An earlier tenancy's month is warned about on the details page
- **WHEN** today is `2026-11-22`, `Pekka Virtanen`'s tenancy with the due day 5 ended on `2026-11-10` without a payment for November, and `Aino Koski`'s started on `2026-11-15`
- **THEN** the rent card shows Aino's November, and the details page warns about Pekka's November

#### Scenario: The warning opens the year of the newest month
- **WHEN** today is `2026-09-22`, and December 2025 is the only month not fully paid
- **THEN** the details page's warning opens the rent payments page on 2025

#### Scenario: A month before its due date doesn't count
- **WHEN** today is `2026-11-03`, the due day is 5, and November has no payments
- **THEN** November is not counted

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

### Requirement: The rent summary on the flats list
The flats list SHALL start with this month's rent summary across all the flats the user has access to and hasn't archived ("Archiving a flat"), owners and members alike: the month's title, the rent received out of the rent expected, and the number of flats whose card shows the rent as late ("The rent status on a flat's card") when above zero. In a window 1200 px or wider the summary SHALL be beside the cards instead ("The flats list on wide screens"). Each flat SHALL count with its whole rent, whatever the user's share. The expected rent SHALL be the sum of this month's expected rent ("Expected rent of a month") of every tenancy that runs in the month, so a month a tenancy starts or ends in counts by days and both tenancies of a mid-month change count. The received rent SHALL be the sum of the payments recorded for this month's rent of those tenancies, whatever their payment date. A tenancy without a rent in effect this month SHALL be left out of both sums. When no tenancy has a rent in effect this month, the summary SHALL NOT be shown.

#### Scenario: The summary adds up this month's rent of every flat
- **WHEN** today is `2026-11-22`; `Kuusikuja 3 B 12` is let from `2025-03-01` with the rent 89000 cents and the due day 5, and November has no payments; `Koivupolku 7 A 4` is let from `2026-01-01` with the rent 64000 cents, and 64000 cents were paid for November on `2026-11-03`; `Rantatie 15 C 21` is vacant
- **THEN** the flats list shows "Marraskuun vuokrat", "640,00 € / 1 530,00 € saatu" and "Vuokra myöhässä 1 asunnossa"

#### Scenario: A shared flat counts with its whole rent
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, its rent is 89000 cents, November has no payments, and Annika opens the flats list on `2026-11-22`
- **THEN** the summary shows "0,00 € / 890,00 € saatu"

#### Scenario: A tenancy that starts mid-month counts by days
- **WHEN** today is `2026-11-22`, the only flat is let from `2026-11-15` with the rent 90000 cents, and November has no payments
- **THEN** the summary shows "0,00 € / 480,00 € saatu"

#### Scenario: Both tenancies of a mid-month change count
- **WHEN** today is `2026-11-22`, the rent is 90000 cents, Pekka's tenancy ends on `2026-11-14` and 42000 cents were paid for his November, and Aino's tenancy starts on `2026-11-15`
- **THEN** the summary shows "420,00 € / 900,00 € saatu"

#### Scenario: A payment for a month without rent is left out
- **WHEN** today is `2026-11-22`, `Kuusikuja 3 B 12` is let with the rent 89000 cents and paid for November, and `Koivupolku 7 A 4` is let without a rent set and has a payment of 50000 cents for November
- **THEN** the summary shows "890,00 € / 890,00 € saatu"

#### Scenario: No summary without rent this month
- **WHEN** a user's only flat is vacant
- **THEN** the flats list shows no rent summary

#### Scenario: An archived flat is left out of the summary
- **WHEN** today is `2026-11-22`; `Kuusikuja 3 B 12` is let with the rent 89000 cents and `Koivupolku 7 A 4` with the rent 64000 cents, neither paid for November, and Annika has archived `Koivupolku 7 A 4`
- **THEN** Annika's summary shows "0,00 € / 890,00 € saatu"

### Requirement: The rent status on a flat's card
Each flat's card on the flats list SHALL show this month's rent status ("The rent status of a month") next to its tenancy status, for the same tenancy and month as the details page's rent card ("The flat details page"): *Maksettu*, *Osittain maksettu*, *Myöhässä N pv*, *Erääntyy D.M.*, *Vuokraa ei asetettu* or *Ei maksettavaa*. A vacant flat, and a flat whose tenancy starts after this month, SHALL show no rent status.

#### Scenario: A late month shows on the card
- **WHEN** today is `2026-11-22` and `Kuusikuja 3 B 12` is let to `Aino Koski` from `2025-03-01` with the rent 89000 cents and the due day 5, and November has no payments
- **THEN** its card shows "Vuokrattu", `Aino Koski` and "Myöhässä 17 pv"

#### Scenario: The card shows paid, partly paid and due
- **WHEN** the rent is 89000 cents with the due day 5, and on `2026-11-22` one flat has 89000 cents paid for November, another 50000 cents, and on `2026-11-03` a third has nothing paid
- **THEN** the cards show "Maksettu", "Osittain maksettu" and "Erääntyy 5.11." respectively

#### Scenario: A card without a rent set
- **WHEN** a flat is let without a rent set
- **THEN** its card shows "Vuokraa ei asetettu"

#### Scenario: A vacant flat has no rent status
- **WHEN** today is `2026-11-22`, `Koivupolku 7 A 4` has no tenancy, and `Rantatie 15 C 21` has a tenancy from `2026-12-01`
- **THEN** neither card shows a rent status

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

### Requirement: The rent payments as a table on wide screens
In a window 1200 px or wider, the rent payments page ("The rent payments page") SHALL show the chosen year's months as a table, newest first: the month, the tenant when the year has more than one tenancy, the due date, the date of the month's latest payment, the status and the amount paid for the month, and a last row with the sum of the amounts. The rent received in the year, the warning about months not fully paid and the button of "Marking a year's rent as paid" SHALL be beside the table. The year's choice SHALL be at the top of the page.

Selecting a month SHALL open its payments ("The month's rent payments page") beside the table, at the month's own address, with its row marked as current, and selecting another month SHALL open that one in the same place. The month's payments SHALL have a close button, which returns to the rent payments page of the month's year. No month SHALL be open until one is chosen. When the open month is still ahead, the table SHALL have its row and the year's choice its year; closing the payments of a month in a year ahead SHALL return to the current year. In a narrower window the months SHALL be a list, and a month's payments a page of their own with a back button and without the list.

#### Scenario: The months in a table
- **WHEN** `Aino Koski`'s rent is 89000 cents with the due day 5, last year's October was paid on the 5th of October, its November has a payment of 50000 cents on the 4th of November and its December none, and Annika opens last year's rent payments in a window of 1280 × 800 px
- **THEN** the table's rows are December with "Myöhässä" and `0,00 €`, November with "Osittain maksettu", the payment date and `500,00 €`, and October with "Maksettu" and `890,00 €`, the last row says `1 390,00 €`, the rent received is beside the table, and the page does not scroll sideways

#### Scenario: Going through the months
- **WHEN** Annika selects November and then December in that table
- **THEN** November's payments open beside the table with its row marked as current, then December's in the same place, and the URL is that of the month

#### Scenario: Recording a payment beside the table
- **WHEN** Annika records December's rent from the payments beside the table
- **THEN** December's row says "Maksettu" and `890,00 €` without leaving the page

#### Scenario: Closing a month's payments
- **WHEN** Annika closes the payments of last year's November
- **THEN** last year's rent payments page is shown with the table and no month's payments

#### Scenario: An open month still ahead
- **WHEN** today is `2026-11-22` and Annika opens the payments of January 2027 at their address
- **THEN** the table has January's row marked as current, and 2027 is a chosen year of the page

#### Scenario: A phone has the list and the month apart
- **WHEN** Annika opens the rent payments page in a window of 390 × 844 px and selects a month
- **THEN** the page shows the list and no table, and the month's payments open without the list

