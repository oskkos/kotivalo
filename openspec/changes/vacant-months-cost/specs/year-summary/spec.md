## MODIFIED Requirements

### Requirement: Checks in the year summary
The year summary SHALL show what needs checking, without changing any figure:
- **Months not fully paid:** months of the year up to the current one, in the user's ownership, whose rent status is late or partly paid (rent-payments, "The rent status of a month"), named with the month, and partly paid with the amount missing. It opens the rent payments page of the year.
- **Vacant months:** whole calendar months of the year up to the current one in which no tenancy ran on any day, while the user had a share and the month had charges or usage charges counted in rows 2.2–2.5. It names the months, and their charges and usage charges at the share the summary is for: the amount in each row they are counted in (2.2, 2.3, 2.5), leaving out a row of 0, and the total when there is more than one row. A capitalised financing charge and one without a treatment are in no row and SHALL NOT be in the amounts. It says that these costs are deducted, but only if the flat was offered for rent.
- **Missing housing company details:** any of the housing company's name, Business ID or apartment number missing.
- **Treatment not set:** months with a financing charge above 0 but no treatment. Their financing charges are left out of row 2.3 and of the capitalised sum, and the check opens the charge amounts page.
- **Improvement before letting:** improvement entries with the ten-year deduction dated in the year, on a day with the user's share, before the start of the flat's first tenancy, or in a flat with no tenancy. It says that an improvement made before the flat is let goes to the acquisition cost and is not deducted even in tenths, and names each entry, opening it.
- **Share changed:** the user's share changed during the year, with the date and the shares before and after. A share that starts during the year changes from 0 %, and one that ends changes to 0 %.

On the year summary page each check SHALL be a chip on the flat's card; on the form 7H page each SHALL be listed with its explanation.

#### Scenario: A month not paid
- **WHEN** Annika's tenant's rent is 89000 cents due on the 5th, and December 2025 has no payment
- **THEN** the 2025 summary card shows a chip for one month not paid, and the form 7H page names December 2025 and opens the rent payments page

#### Scenario: A partly paid month
- **WHEN** November 2025 has a payment of 50000 cents of 89000
- **THEN** the form 7H page names November 2025 as partly paid with `390,00 €` missing

#### Scenario: Vacant months with charges
- **WHEN** the only tenancy of `Rantatie 15 C 21` ended on `2025-09-30`, and the maintenance charge is 24458 cents a month all year
- **THEN** the check names October to December 2025 as vacant, and their maintenance charges are in row 2.2

#### Scenario: The vacant months' costs by row
- **WHEN** Annika owns 5000 basis points of `Rantatie 15 C 21` all of 2025, its only tenancy ended on `2025-09-30`, the maintenance charge is 24458 cents a month, the financing charge 6050 cents a month income-recognised, the water usage charge 2200 cents per occupant and the parking usage charge 1500 cents a month, all year
- **THEN** the form 7H page's check names October to December 2025, with row 2.2 `399,87 €`, row 2.3 `90,75 €`, row 2.5 `22,50 €` and the total `513,12 €`

#### Scenario: A capitalised financing charge is not in the vacant months' costs
- **WHEN** Annika owns 10000 basis points, the only tenancy ended on `2025-09-30`, the maintenance charge is 24458 cents a month and the financing charge 6050 cents a month capitalised, all of 2025
- **THEN** the check names October to December 2025 with row 2.2 `733,74 €`, no row 2.3 and no total

#### Scenario: A share change during the vacant months
- **WHEN** Annika owns 5000 basis points until `2025-10-31` and 10000 from `2025-11-01`, the only tenancy ended on `2025-09-30`, and the maintenance charge is 24458 cents a month all of 2025
- **THEN** the check names October to December 2025 with row 2.2 `611,45 €`

#### Scenario: The whole flat's vacant months' costs
- **WHEN** Annika and Mikko own 5000 basis points each, the only tenancy ended on `2025-09-30`, the maintenance charge is 24458 cents a month all of 2025, and Annika opens the whole flat's page
- **THEN** the check names October to December 2025 with row 2.2 `733,74 €`

#### Scenario: A vacant month with only a capitalised financing charge
- **WHEN** the flat has no tenancy in 2025, no maintenance charge and no usage charges, and the financing charge is 6050 cents a month capitalised all year
- **THEN** there is no vacant months check

#### Scenario: The vacant months' costs in the PDF
- **WHEN** Annika makes the PDF of 2025 for the flat of "The vacant months' costs by row"
- **THEN** the flat's page shows the vacant months check with row 2.2 `399,87 €`, row 2.3 `90,75 €`, row 2.5 `22,50 €` and the total `513,12 €`

#### Scenario: A financing charge without a treatment
- **WHEN** the financing charge is 6050 cents a month all of 2025, and no treatment is set
- **THEN** the check says the treatment is not set for 12 months, row 2.3 is 0, and the card of capitalised financing charges is not shown

#### Scenario: A share change
- **WHEN** Annika's share changes from 5000 to 10000 basis points on `2025-07-01`
- **THEN** the check says her share changed on `1.7.2025` from `50 %` to `100 %`

#### Scenario: A share bought during the year
- **WHEN** Annika's first share of `Rantatie 15 C 21`, 5000 basis points, starts on `2025-10-01`
- **THEN** the check says her share changed on `1.10.2025` from `0 %` to `50 %`

#### Scenario: An improvement before the first tenancy
- **WHEN** Annika's first tenancy of `Rantatie 15 C 21` starts on `2025-06-01`, and an improvement with the ten-year deduction is dated `2025-04-20`
- **THEN** the check names the improvement of `20.4.2025` as made before letting, and row 2.5 still includes its tenth

#### Scenario: An improvement during a tenancy is not checked
- **WHEN** the first tenancy starts on `2025-06-01`, and an improvement with the ten-year deduction is dated `2025-08-05`
- **THEN** there is no check for improvements before letting
