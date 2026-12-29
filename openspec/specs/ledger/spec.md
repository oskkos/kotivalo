# ledger Specification

## Purpose
A flat's income and costs page: one year at a time, the months newest first, each with its rent payments, entries, charges and usage charges, for the whole flat and never a share. The rows are the year summary's items, so the year's income, costs and net result are always those of the whole flat's form 7H page; what is not a cost is listed but left out, each marked with why. The page is read-only: every row opens where it is recorded or set. Nothing is stored.
## Requirements
### Requirement: The income and costs page
Everyone with access to a flat SHALL be able to open its income and costs page, titled *Tulot ja kulut*, from the flat details page ("The flat details page"). It SHALL show one year at a time, the current year first, with a choice of the years in which the flat had an owner with a share above 0. For the chosen year it SHALL show the year's income, costs and net result, and the year's months newest first, the current year's up to the current month, each month that has rows with its rows and its own income, costs and net result. A month's rows SHALL be its rent payments by the day paid, each with the tenants' first names ("How a tenancy's tenants are named") and the month it pays, and marked when it was paid from the deposit; its income and expense entries by date, each with its category and note; and then the month's charges and usage charges, each with its name and, for a one-off month ("A one-off charge for a month", "A one-off usage charge for a month"), the words *Poikkeava kuukausi* and its note. Rows computed from periods (charges and usage charges) SHALL be marked *Laskettu*, and the page SHALL say that they come from the amounts set, not from actual payments, while payments and entries are what was recorded. Selecting a row SHALL open where it is recorded or set: a payment the month's rent payments page ("The month's rent payments page"), an entry its details, and damage kept from a deposit the tenancy's deposit return ("Recording a deposit return"). For an owner, a charge or usage charge row SHALL open the one-off month form of that charge and month ("A one-off charge for a month", "A one-off usage charge for a month"), filled in when the month already has a one-off amount, so that it can be changed or removed; the form SHALL then have a link to the charge's page, the charge amounts page ("The charge amounts page") for a charge and the usage charges page ("The usage charges page") for a usage charge, and saving, removing or closing it SHALL return to the income and costs page of the same year. For a member, a charge row SHALL open the charges page ("The charges page") of the year, and a usage charge row the usage charges by month page ("The usage charges by month page") of the year. The page itself SHALL change nothing. A vacant month, a whole calendar month in which no tenancy of the flat ran on any day, SHALL be marked *Tyhjillään*. The amounts SHALL be the whole flat's, never a share. A year with no rows SHALL say that the flat has no income or costs in that year. Back SHALL return to the flat details page. A user without access SHALL see that the flat was not found, a former owner too ("A former owner's year summary").

#### Scenario: A month on the income and costs page
- **WHEN** Annika and Mikko own `Kuusikuja 3 B 12` at 5000 basis points each, `Aino Koski` rents it from `2025-03-01` for 89000 cents a month, March 2025's rent of 89000 cents was paid on `2025-03-03`, the maintenance charge is 21400 cents a month and the water usage charge 2200 cents per occupant with one occupant, all from `2025-01-01`, and Annika opens the income and costs page of 2025
- **THEN** March 2025 lists the rent payment `890,00 €` of `Aino` for March, the maintenance charge `214,00 €` and the water usage charge `22,00 €`, the last two marked "Laskettu", with the month's income `890,00 €`, costs `236,00 €` and net result `654,00 €`

#### Scenario: The year's totals on the income and costs page
- **WHEN** the flat of "A month on the income and costs page" has also an insurance entry of 24000 cents on `2025-05-10`, and no other payments or entries in 2025
- **THEN** the page shows for 2025 the income `890,00 €`, the costs `3 072,00 €` and the net result `−2 182,00 €`, the same as rows 2.1 and 2.2–2.5 of the whole flat's form 7H page of 2025

#### Scenario: Each row opens its source
- **WHEN** Jussi, a member of the flat, selects, on the page of "The year's totals on the income and costs page", the rent payment, the insurance entry, the maintenance charge and the water usage charge in turn
- **THEN** they open `/properties/<id>/rent/<tenancy id>/2025-03`, the entry's details, `/properties/<id>/charges?year=2025` and `/properties/<id>/usage-charges/months?year=2025`

#### Scenario: An owner sets a one-off month from the income and costs page
- **WHEN** Annika selects the water usage charge of March 2025 on the page of "A month on the income and costs page", enters `10` and saves
- **THEN** the one-off month form opens with the water usage charge and March 2025 chosen and a link to the usage charges page, and after saving she is back on the page of 2025, where March lists the water usage charge `10,00 €` with "Poikkeava kuukausi" and the month's costs `224,00 €`

#### Scenario: A one-off charge opens filled in from the income and costs page
- **WHEN** March 2025's maintenance charge has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`, and Annika selects it on the page of 2025
- **THEN** the one-off month form opens with `0` and `Vastikevapaa kuukausi`, offers removing it, and links to the charge amounts page; closing it returns to the page of 2025

#### Scenario: Vacant months on the income and costs page
- **WHEN** Annika opens the page of 2025 of the flat of "A month on the income and costs page"
- **THEN** January and February 2025 are marked "Tyhjillään" with the maintenance charge and the water usage charge, and March is not marked

#### Scenario: A rent payment from the deposit on the income and costs page
- **WHEN** the rent of December 2025, 89000 cents, was recorded as kept from the deposit on `2026-01-15`
- **THEN** January 2026 lists the payment of `890,00 €` for December, marked as paid from the deposit

#### Scenario: Choosing a year on the income and costs page
- **WHEN** today is `2026-11-24`, the flat has been owned since `2024-06-01`, and Annika opens the income and costs page
- **THEN** the page shows 2026 with November first, and offers 2024, 2025 and 2026; choosing 2025 shows December to January 2025

#### Scenario: A member sees the income and costs
- **WHEN** Jussi, a member of the flat, opens the income and costs page of 2025
- **THEN** he sees the same totals and months as Annika

#### Scenario: A year without income or costs
- **WHEN** the flat has been owned since `2024-06-01` with no charges, usage charges, payments or entries, and Annika opens the income and costs page of 2024
- **THEN** the page says that the flat has no income or costs in 2024

#### Scenario: Another user can't open the income and costs page
- **WHEN** a user without access opens `/properties/<id of Annika's flat>/ledger`
- **THEN** they see that the flat was not found

#### Scenario: A former owner can't open the income and costs page
- **WHEN** Mikko owned 5000 basis points until `2025-06-30`, Annika recorded herself at 10000 from `2025-07-01` with Mikko's access removed, and Mikko opens `/properties/<id>/ledger`
- **THEN** he sees that the flat was not found

### Requirement: What the income and costs page leaves out of the costs
The income and costs page SHALL count as income what the year summary counts in row 2.1, and as costs what it counts in rows 2.2–2.5, for the whole flat ("Choosing whose figures"), so that the year's income, costs and net result are always those of the whole flat's form 7H page. These SHALL be listed but left out of the costs and the net result, each marked with why:
- a capitalised financing charge, in its month, marked *Rahastoitu*; the year SHALL also show the sum of the year's capitalised financing charges
- an improvement entry, on its date, with its full amount, marked as deducted in tenths ("Ten-year deduction of an improvement") or as added to the acquisition cost; the tenths of the year, of this year's improvements and of earlier years', SHALL be listed under the year, each with which tenth it is, and counted in the costs
- damage kept from a deposit is listed in the month of the return as a negative cost; what is over the year's annual repairs SHALL be named under the year as not counted, as on the form 7H page

A financing charge without a treatment SHALL NOT be listed, and the page SHALL say for how many months the treatment is missing, with a link to the charge amounts page ("The charge amounts page").

#### Scenario: A capitalised financing charge on the income and costs page
- **WHEN** the maintenance charge is 21400 cents and the financing charge `Putkiremontti` 6050 cents a month, capitalised, all of 2025, and Annika opens the income and costs page of 2025
- **THEN** each month lists `Putkiremontti` `60,50 €` marked "Rahastoitu", each month's costs are `214,00 €`, and the year shows the capitalised financing charges `726,00 €` apart from the costs `2 568,00 €`

#### Scenario: An improvement on the income and costs page
- **WHEN** an improvement entry of 100000 cents with the ten-year deduction is dated `2025-06-10`, and the flat has no other costs in 2025
- **THEN** June 2025 lists the entry `1 000,00 €` marked as deducted in tenths, with the month's costs `0,00 €`, and the year lists its first tenth `100,00 €`, with the year's costs `100,00 €`

#### Scenario: An earlier year's improvement on the income and costs page
- **WHEN** an improvement entry of 100000 cents with the ten-year deduction is dated `2024-06-10`, and Annika opens the income and costs page of 2025
- **THEN** no month of 2025 lists the entry, and the year lists its second tenth `100,00 €`, counted in the costs

#### Scenario: An improvement added to the acquisition cost on the income and costs page
- **WHEN** an improvement entry of 100000 cents to be added to the acquisition cost is dated `2025-06-10`
- **THEN** June 2025 lists the entry `1 000,00 €` marked as added to the acquisition cost, and the year's costs don't include it

#### Scenario: Deposit damage on the income and costs page
- **WHEN** an annual repair entry of 30000 cents is dated `2025-04-02`, and a deposit return on `2025-10-15` keeps 15000 cents for damage
- **THEN** October 2025 lists the damage kept `−150,00 €`, the month's costs are `−150,00 €`, and the year's costs include `150,00 €` of annual repairs

#### Scenario: Deposit damage over the annual repairs on the income and costs page
- **WHEN** an annual repair entry of 30000 cents is dated `2025-04-02`, and a deposit return on `2025-10-15` keeps 40000 cents for damage
- **THEN** October 2025 lists the damage kept `−400,00 €`, the year's annual repairs count as `0,00 €`, and the year names `100,00 €` of damage as not counted

#### Scenario: A financing charge without a treatment on the income and costs page
- **WHEN** the financing charge is 6050 cents a month all of 2025 and no treatment is set
- **THEN** no month lists the financing charge, and the page says the treatment is missing for 12 months, with a link to the charge amounts page

### Requirement: The income and costs page as a table on wide screens
In a window 1200 px or wider, the income and costs page ("The income and costs page") SHALL show the year's income, costs and net result, and the capitalised financing charges and the damage not counted when there are any, side by side in one row above everything else, and under it the year's months as a table, *Kuukaudet taulukkona*, with one month's card beside it.

The table SHALL have a row for each month shown on the page, newest first, and these columns:
- the month, marked *Tyhjillään* when it is vacant
- the rent payments
- other recorded income, only when the year has some
- each charge and usage charge of the year by its name, two of the same name apart
- the recorded costs: the cost entries that are counted, less the damage kept from a deposit
- the month's costs and its net result
- what is listed but not counted ("What the income and costs page leaves out of the costs"), only when the year has some

A cell without an amount SHALL show a dash. A last row, *Kuukaudet yhteensä*, SHALL sum each column. The tenths of improvements belong to no month, so they SHALL NOT be in the table; they are listed on the page as on a phone. When the table is wider than its space, it SHALL scroll sideways in its own box with the months staying in view, and the page SHALL NOT scroll sideways.

Beside the table the page SHALL show the chosen month's card, as on a phone, and no other month's: its rows, each opening where it is recorded or set, and its sums. Selecting a month in the table SHALL choose it and mark it as current. The chosen month SHALL be in the URL, `?month=2025-03`; without one, or with a month that has no rows, the newest month SHALL be chosen. In a narrower window the page SHALL list every month's card and no table, whatever the URL says.

#### Scenario: The months as a table
- **WHEN** the flat of "A month on the income and costs page" has also an insurance entry of 24000 cents on `2025-05-10`, and Annika opens the income and costs page of 2025 in a window of 1280 × 800 px
- **THEN** the row of March 2025 has the rent payments `890,00 €`, the maintenance charge `214,00 €`, the water usage charge `22,00 €`, no recorded costs, the costs `236,00 €` and the net result `654,00 €`, the row of May 2025 the recorded costs `240,00 €`, and the last row the costs `3 072,00 €`

#### Scenario: Choosing a month in the table
- **WHEN** Annika opens that page and selects March 2025 in the table
- **THEN** the URL has `month=2025-03`, March is marked as current, and beside the table is the card of March with the rent payment of `Aino Koski` and no other month's card

#### Scenario: The newest month is chosen first
- **WHEN** Annika opens that page without a month in the URL
- **THEN** the card beside the table is December 2025's, and the page does not scroll sideways

#### Scenario: What is not counted has a column of its own
- **WHEN** the flat also has a capitalised financing charge of 8600 cents a month from `2025-01-01`
- **THEN** the table has the column *Ei lasketa mukaan* with `86,00 €` in each month, and the months' costs don't include it

#### Scenario: A phone has the months as cards only
- **WHEN** Annika opens the page of 2025 with `month=2025-03` in a window of 390 × 844 px
- **THEN** every month's card is listed and there is no table

