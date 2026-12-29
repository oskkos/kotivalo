## MODIFIED Requirements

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
