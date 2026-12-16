## ADDED Requirements

### Requirement: Income and costs by category
Under the net result, the page SHALL show the income and the costs of the same months or years as the net result chart, for the same flats and the same person, as two stacked bars side by side for each month or year: the income on the left and the costs on the right. Both SHALL start from zero on the same axis. The categories, stacked from zero in this order, SHALL be:
- income: rent payments (*Vuokranmaksut*), rent kept from a deposit included; other income (*Muut tulot*): income entries and the damage compensation of deposit returns
- costs: the maintenance charge (*Hoitovastike*); the financing charges together (*Rahoitusvastikkeet*); the usage charges together (*Käyttömaksut*); annual repairs (*Vuosikorjaukset*); improvements (*Perusparannukset*); other costs (*Muut menot*): every other expense entry

What counts, in which month and at which share SHALL be as in "The net result of a month", so the income less the costs of each month or year is its net result.

Under the chart, the page SHALL name each category that has an amount in the months or years shown, in the same order and with its colour, with its sum for the period of the net result's sum, and the totals of the income and the costs. The period SHALL be named. A category without an amount in any of them SHALL be left out. A category SHALL have the same colour whatever the others shown.

#### Scenario: A month by category
- **WHEN** Annika has Plus and her only full month has a rent payment of 89000 cents, a maintenance charge of 20000, a financing charge of 6000, a usage charge of 2500, an annual repair of 12000 and an insurance of 1500 cents
- **THEN** the chart has one income bar and one costs bar, rent payments show `890,00 €`, maintenance charge `200,00 €`, financing charges `60,00 €`, usage charges `25,00 €`, annual repairs `120,00 €`, other costs `15,00 €`, and the costs' total `420,00 €`

#### Scenario: A category without amounts is left out
- **WHEN** no month shown has an improvement or a usage charge
- **THEN** neither is named under the chart

#### Scenario: Financing charges together
- **WHEN** a month has the financing charges `Putkiremontti` of 6000 and `Julkisivu` of 4000 cents
- **THEN** financing charges show `100,00 €`

#### Scenario: Other income and other costs
- **WHEN** a month has a tenant's water charge of 2200 cents, another income entry of 5000, damage of 20000 cents kept from a deposit, a water charge of 3000 paid to the housing company and another expense of 1000 cents
- **THEN** other income is 27200 and other costs 4000 cents

#### Scenario: A one-off charge by category
- **WHEN** the maintenance charge is 20000 cents a month, and November 2026 has the one-off charge 35000 cents
- **THEN** November's maintenance charge is 35000 cents, and October's and December's 20000

#### Scenario: The categories of the years
- **WHEN** Annika selects *Vuosittain*, the statistics started in the year before the previous one, and only that first year has an improvement
- **THEN** each year has an income bar and a costs bar, the sums are those of the latest year with a full month, and improvements are named with `0,00 €`

#### Scenario: The categories of one flat
- **WHEN** Annika has recorded months in two flats, and chooses `Kuusikuja 3 B 12`
- **THEN** the bars and the sums by category are that flat's alone

## MODIFIED Requirements

### Requirement: The statistics page
The app SHALL have a statistics page `/statistics` (*Tilasto*) for signed-in users. It SHALL cover the flats the user has access to that Plus covers ("Statistics come with Kotivalo Plus"), flats the user has archived included. Flats the user formerly owned and has no access to SHALL NOT be on it.

The page SHALL show, from top to bottom:
- the selectors, when there is something to choose ("Choosing whose statistics", "Choosing the flat in the statistics")
- the choice of the view, *Kuukausittain* or *Vuosittain* ("The net result chart"), which applies to the net result, the income and costs by category and the rates
- the net result ("The net result chart") with its comparison ("The comparison with the period before")
- the income and the costs by category ("Income and costs by category")
- the occupancy rate and the costs as a share of income ("Occupancy rate and costs as a share of income")
- the rent and the charges over time ("The rent and charges of a flat over time")
- a note that the net result is the income minus the costs before loan interest, principal and taxes, that rent counts in the month it is for, and that the sums can therefore differ from the Taxes page
- the flats that are not in the figures, by street address with the reason: no Plus covers the flat, the chosen person has had no share in it, or it has no recorded rent payments or entries yet

When no flat has a full month of statistics, the page SHALL say that the figures show once a rent payment or an entry has been recorded and its month has ended, in place of the choice of the view, the net result, the income and costs by category and the rates. A user whose Plus covers no flat because they have none SHALL be offered to add one.

#### Scenario: The page of a flat with recorded months
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12` alone, has recorded its rent payments for the last three full months, and opens `/statistics`
- **THEN** the page shows the net result of those months, their income and costs by category, the occupancy rate, the costs as a share of income, and the flat's rent and charges over time

#### Scenario: Nothing recorded yet
- **WHEN** Annika has Plus and adds `Kuusikuja 3 B 12` with a tenant and a maintenance charge, without rent payments or entries, and opens `/statistics`
- **THEN** the page says when the figures show, shows no net result and no income and costs by category, and shows the flat's rent and charges over time

#### Scenario: A Plus user without flats
- **WHEN** Annika has Plus, has no flats, and opens `/statistics`
- **THEN** the page offers to add a flat

#### Scenario: An archived flat is in the statistics
- **WHEN** Annika has Plus and has archived `Rantatie 12 C 30`, which has recorded rent payments
- **THEN** its figures are in her statistics

#### Scenario: A former owner's flat is not in the statistics
- **WHEN** Jussi has Plus, owned 5000 basis points of `Kuusikuja 3 B 12` until `2026-06-30`, and his access to it was removed
- **THEN** his statistics have no figures from `Kuusikuja 3 B 12`, and its address is nowhere on the page

### Requirement: The net result of a month
A month's net result SHALL be its income minus its costs, in integer cents, at the chosen person's share.

Income SHALL be:
- rent payments for the month, whenever they were paid, rent kept from a deposit included
- income entries dated in the month
- the damage compensation of deposit returns dated in the month

Costs SHALL be:
- the month's maintenance charge and financing charges, one-off months included, whatever the financing charges' treatment, also when it is not set
- the month's usage charges ("Usage charges of a month")
- expense entries dated in the month, improvements in full

Each amount SHALL count at the share the year summary uses ("Shares on the cash basis"): a rent payment at the share on its payment date, an entry or a deposit return at the share on its date, a charge at the share on the month's first day. A flat's amount of a month in each category ("Income and costs by category") SHALL be rounded once to the cent, half up, and every sum on the page SHALL be the sum of these. Only full months SHALL count: the current month and later ones SHALL be left out, and so SHALL rent paid in advance for them.

**No Playwright test:** the cases need share changes and dates in the past; the calculation is covered by Vitest, and the browser tests of "The net result chart" show its figures.

#### Scenario: Rent counts in the month it is for
- **WHEN** today is `2027-03-15`, Annika owns 10000 basis points, the rent of 89000 cents for `2027-02` is paid on `2027-01-29`, and February's maintenance charge is 20000 and financing charge 6000 cents
- **THEN** February's income is 89000, its costs 26000 and its net result 63000 cents, and January has no income from that payment

#### Scenario: An improvement counts in full in its month
- **WHEN** the same February also has an improvement of 300000 cents to be deducted in ten years
- **THEN** its net result is −237000 cents

#### Scenario: A financing charge counts whatever its treatment
- **WHEN** a month's financing charge of 6000 cents is capitalised, and another month's has no treatment set
- **THEN** each month's costs include 6000 cents

#### Scenario: The share on the payment date
- **WHEN** Annika's share changes from 5000 to 10000 basis points on `2027-02-01`, the rent of 89000 cents for `2027-02` is paid on `2027-01-29`, and February's maintenance charge is 20000 cents
- **THEN** February's income is 44500 cents and its costs 20000 cents

#### Scenario: Damage kept from a deposit is income
- **WHEN** Annika owns 10000 basis points, and a deposit return dated `2027-02-10` keeps 20000 cents for damage and 89000 cents for the unpaid rent of `2027-01`
- **THEN** January's income includes 89000 cents and February's 20000 cents

#### Scenario: The current month is left out
- **WHEN** today is `2027-03-15`, and the rents of `2027-03` and `2027-04` are paid
- **THEN** the latest month in the statistics is `2027-02`

#### Scenario: A month is rounded once
- **WHEN** Annika owns 3333 basis points, and a month has two other income entries of 44500 cents
- **THEN** the month's income is 29664 cents (89000 × 3333 ÷ 10000 = 29663.7)

#### Scenario: The categories add up to the costs
- **WHEN** Annika owns 3333 basis points, and a month has a maintenance charge of 10050 and a financing charge of 10050 cents
- **THEN** each is 3350 cents (10050 × 3333 ÷ 10000 = 3349.7), and the month's costs are 6700 cents

#### Scenario: One-off amounts in the net result
- **WHEN** Annika owns 10000 basis points, February 2027 has the one-off maintenance charge 35000 cents instead of 20000 and the one-off rent 60000 cents instead of 89000, and the rent payment recorded for it is 60000 cents
- **THEN** February's income is 60000, its costs 35000 and its net result 25000 cents

### Requirement: The rent and charges of a flat over time
When one flat is chosen, or the statistics have only one flat, the page SHALL show its monthly rent and its monthly charges over time as two lines, from the recorded periods, whether or not payments have been recorded:
- the rent: the rent of the tenancy running in the month, the one that started last when two ran, without tenant fees; its one-off rent in a month that has one ("A one-off rent for a month"). A month without a tenancy or a rent SHALL be a gap in the line.
- the charges: the maintenance charge and the financing charges together, without usage charges; a one-off charge in place of the usual one in a month that has one ("A one-off charge for a month")

The lines SHALL go from the first month with a rent or a charge, at most from January nine years before the current year, to the current month, and SHALL step at each change, so a one-off month is a step one month wide. The amounts SHALL be the whole flat's, whoever's figures are chosen, and the page SHALL say so. Beside the chart, the page SHALL show the current month's rent and charges. When either is one-off, the page SHALL say so with the usual amount. Each SHALL have its change in euros from the same month a year earlier when both months have an amount, comparing the usual amounts of both months. The lines SHALL be told apart by more than colour and named on or beside the chart.

With all of several flats chosen, the page SHALL say that choosing a flat shows its rent and charges over time.

#### Scenario: The rent and charges now and a year ago
- **WHEN** today is `2026-12-16`, the rent is 89000 cents from `2025-01-01` and 92000 from `2026-01-01`, and the maintenance charge 18000 cents from `2025-01-01` and 19600 from `2026-07-01`
- **THEN** the page shows the rent `920,00 €` with `+30,00 €` and the charges `196,00 €` with `+16,00 €` from a year earlier

#### Scenario: The lines without recorded payments
- **WHEN** Annika has Plus and adds a flat with a tenant, a rent and a maintenance charge, without recording a payment
- **THEN** the chart shows both lines

#### Scenario: A vacancy is a gap
- **WHEN** one tenancy ended on `2026-06-30` and the next started on `2026-09-15`
- **THEN** the rent has no amount for July and August, and the charges do

#### Scenario: The whole flat's amounts for a co-owner
- **WHEN** Annika owns 5000 basis points of a flat with a rent of 89000 cents and looks at her own share
- **THEN** the rent is shown as `890,00 €`, with a note that the amounts are the whole flat's

#### Scenario: All flats together
- **WHEN** Annika has two covered flats and no flat is chosen
- **THEN** the page has no rent and charges chart and says that choosing a flat shows it

#### Scenario: A one-off rent in the line
- **WHEN** today is `2027-03-15`, the rent is 89000 cents from `2026-01-01`, and December 2026 has the one-off rent 60000 cents
- **THEN** the rent is 89000 cents until November 2026, 60000 in December and 89000 again from January 2027

#### Scenario: A one-off charge in the line
- **WHEN** the maintenance charge is 18000 and the financing charge 6000 cents a month, and November 2026 has the one-off maintenance charge 36000 cents
- **THEN** the charges are 42000 cents in November 2026 and 24000 in October and December

#### Scenario: This month is a one-off month
- **WHEN** Annika has Plus, the rent of her flat is 89000 cents, and the current month has the one-off rent 60000 cents
- **THEN** the current rent is `600,00 €`, with the text that it is a one-off month and usually `890,00 €`

#### Scenario: A one-off month doesn't change the comparison
- **WHEN** today is `2026-12-16`, the rent is 89000 cents from `2025-01-01` and 92000 from `2026-01-01`, and December 2025 has the one-off rent 0 cents
- **THEN** the current rent is `920,00 €` with `+30,00 €` from a year earlier

### Requirement: The figures of a chart as a table
Each chart on the statistics page SHALL have an accessible name that says what it shows, and a button that opens its figures as a table under it, closed at first:
- the net result: each month or year shown, newest first, with its income, costs and net result
- the income and the costs by category: each month or year shown, newest first, with the amount of each category named under the chart
- the rent and the charges: each month in which either changed, newest first, with both amounts, a one-off amount marked as one

The charts SHALL be readable in both colour schemes: bars, the segments of the stacked bars, lines and the zero line with a contrast of at least 3:1 against their background, and text at least 4.5:1.

#### Scenario: The net result as a table
- **WHEN** Annika opens the table of the net result, and the previous month has an income of 89000 and costs of 20000 cents
- **THEN** its row shows `890,00 €`, `200,00 €` and `690,00 €`

#### Scenario: The rent and charges as a table
- **WHEN** the rent is 89000 cents from `2025-01-01` and 92000 from `2026-01-01`, the maintenance charge is 18000 cents from `2025-01-01`, and Annika opens the table of the rent and charges
- **THEN** it has a row for January 2026 with `920,00 €` and `180,00 €`, and one for January 2025 with `890,00 €` and `180,00 €`

#### Scenario: The charts' colours in both schemes
- **WHEN** the colours of the bars, every category, the two lines and the zero line are compared with the card behind them in the light and the dark scheme
- **THEN** each has a contrast of at least 3:1

#### Scenario: The income and costs as a table
- **WHEN** the previous month has a rent payment of 89000 cents, a maintenance charge of 20000 and an annual repair of 12000 cents and nothing else, and Annika opens the table of the income and costs
- **THEN** its row shows `890,00 €`, `200,00 €` and `120,00 €` under rent payments, maintenance charge and annual repairs, and the table has no other categories

#### Scenario: A one-off month in the table
- **WHEN** the rent is 89000 cents, December 2026 has the one-off rent 60000 cents, and Annika opens the table of the rent and charges
- **THEN** December 2026 shows `600,00 €` marked as one-off, and January 2027 has a row with `890,00 €` without the mark
