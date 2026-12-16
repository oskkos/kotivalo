## MODIFIED Requirements

### Requirement: The rent and charges of a flat over time
When one flat is chosen, or the statistics have only one flat, the page SHALL show its monthly rent and its monthly charges over time as two lines, from the recorded periods, whether or not payments have been recorded:
- the rent: the rent of the tenancy running in the month, the one that started last when two ran, without tenant fees; its one-off rent in a month that has one ("A one-off rent for a month"). A month without a tenancy or a rent SHALL be a gap in the line.
- the charges: the maintenance charge and the financing charges together, without usage charges; a one-off charge in place of the usual one in a month that has one ("A one-off charge for a month")

The lines SHALL go from the first month with a rent or a charge, at most from January nine years before the current year, to the current month, and SHALL step at each change, so a one-off month is a step one month wide. The amounts SHALL be the whole flat's, whoever's figures are chosen, and the page SHALL say so. Beside the chart, the page SHALL show the current month's rent and charges. When either is one-off, the page SHALL say so with the usual amount. Each SHALL have its change in euros from the same month a year earlier when both months have an amount, comparing the usual amounts of both months. The lines SHALL be told apart by more than colour and named on or beside the chart.

The time axis SHALL mark each year where it starts, at its January. It SHALL name the first and the last month with their year, unless the name would touch a year's or the other month's.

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

#### Scenario: The years on the time axis
- **WHEN** today is `2026-12-16`, and the flat's first rent is from `2025-10-01`
- **THEN** the time axis has `2026` at January 2026, `10/2025` at its start and `12/2026` at its end, and no `2025` alone

#### Scenario: A time axis within one year
- **WHEN** today is `2026-12-16`, and the flat's first rent is from `2026-03-01`
- **THEN** the time axis has `3/2026` at its start and `12/2026` at its end, and no year alone

#### Scenario: Ten years on the time axis
- **WHEN** today is `2026-12-16`, and the flat's first rent is from `2016-01-01`
- **THEN** the time axis has each year from `2017` to `2026` at its January, and no month that would touch a year

### Requirement: The figures of a chart as a table
Each chart on the statistics page SHALL have an accessible name that says what it shows and the months it covers, from the first shown to the last, and a button that opens its figures as a table under it, closed at first:
- the net result: each month or year shown, newest first, with its income, costs and net result
- the income and the costs by category: each month or year shown, newest first, with the amount of each category named under the chart
- the rent and the charges: each period in which both stayed the same, newest first, with both amounts. A row SHALL name its first and last month, or the month alone when it is one; the period that still holds SHALL be named as starting from its first month (*Helmikuusta 2026 alkaen*). A one-off month SHALL have a row of its own, marked as one, also when it is the current month

The charts SHALL be readable in both colour schemes: bars, the segments of the stacked bars, lines and the zero line with a contrast of at least 3:1 against their background, and text at least 4.5:1.

#### Scenario: The net result as a table
- **WHEN** Annika opens the table of the net result, and the previous month has an income of 89000 and costs of 20000 cents
- **THEN** its row shows `890,00 €`, `200,00 €` and `690,00 €`

#### Scenario: The rent and charges as a table
- **WHEN** today is `2026-12-16`, the rent is 89000 cents from `2025-01-01` and 92000 from `2026-01-01`, the maintenance charge is 18000 cents from `2025-01-01`, and Annika opens the table of the rent and charges
- **THEN** it has the row *Tammikuusta 2026 alkaen* with `920,00 €` and `180,00 €`, and under it *Tammikuu–joulukuu 2025* with `890,00 €` and `180,00 €`

#### Scenario: The charts' colours in both schemes
- **WHEN** the colours of the bars, every category, the two lines and the zero line are compared with the card behind them in the light and the dark scheme
- **THEN** each has a contrast of at least 3:1

#### Scenario: The income and costs as a table
- **WHEN** the previous month has a rent payment of 89000 cents, a maintenance charge of 20000 and an annual repair of 12000 cents and nothing else, and Annika opens the table of the income and costs
- **THEN** its row shows `890,00 €`, `200,00 €` and `120,00 €` under rent payments, maintenance charge and annual repairs, and the table has no other categories

#### Scenario: A one-off month in the table
- **WHEN** today is `2027-03-15`, the rent is 89000 cents from `2026-01-01`, December 2026 has the one-off rent 60000 cents, and Annika opens the table of the rent and charges
- **THEN** the rows are *Tammikuusta 2027 alkaen* with `890,00 €`, *Joulukuu 2026* with `600,00 €` marked as one-off, and *Tammikuu–marraskuu 2026* with `890,00 €`

#### Scenario: The current month is one-off in the table
- **WHEN** today is `2027-03-15`, the rent is 89000 cents from `2026-01-01`, and March 2027 has the one-off rent 60000 cents
- **THEN** the first row is *Maaliskuu 2027*, not *Maaliskuusta 2027 alkaen*, with `600,00 €` marked as one-off

#### Scenario: Two one-off months with the same amount
- **WHEN** January and February 2027 both have the one-off rent 0 cents
- **THEN** each has a row of its own, marked as one-off

#### Scenario: A vacancy in the table
- **WHEN** one tenancy ended on `2026-06-30`, the next started on `2026-09-15`, and the flat has no charges
- **THEN** *Heinäkuu–elokuu 2026* has a row that says there is no amount

#### Scenario: The name of a yearly chart
- **WHEN** today is `2026-12-16`, the statistics started from `2025-06`, and Annika selects *Vuosittain*
- **THEN** the names of the net result chart and of the income and costs chart both cover *Kesäkuu 2025–marraskuu 2026*

### Requirement: Income and costs by category
Under the net result, the page SHALL show the income and the costs of the same months or years as the net result chart, for the same flats and the same person, as two stacked bars side by side for each month or year: the income on the left and the costs on the right. Both SHALL start from zero on the same axis. The categories, stacked from zero in this order, SHALL be:
- income: rent payments (*Vuokranmaksut*), rent kept from a deposit included; other income (*Muut tulot*): income entries and the damage compensation of deposit returns
- costs: the maintenance charge (*Hoitovastike*); the financing charges together (*Rahoitusvastikkeet*); the usage charges together (*Käyttömaksut*); annual repairs (*Vuosikorjaukset*); improvements (*Perusparannukset*); other costs (*Muut menot*): every other expense entry

A year of which only some months count SHALL be marked with those months under the chart, as in "The net result chart".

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

#### Scenario: A partial year by category
- **WHEN** today is `2026-12-16`, the statistics started from `2025-06`, and Annika selects *Vuosittain*
- **THEN** under the income and costs chart 2025 is marked with June–December and 2026 with January–November
