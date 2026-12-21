## MODIFIED Requirements

### Requirement: The statistics page
The app SHALL have a statistics page `/statistics` (*Tilasto*) for signed-in users. It SHALL cover the flats the user has access to that Plus covers ("Statistics come with Kotivalo Plus"), flats the user has archived included. Flats the user formerly owned and has no access to SHALL NOT be on it.

The page SHALL show, from top to bottom:
- the selectors, when there is something to choose ("Choosing whose statistics", "Choosing the flat in the statistics")
- the choice of the view, *Kuukausittain* or *Vuosittain* ("The net result chart"), which applies to the net result, the income and costs by category and the rates
- under the choice, the period that the net result, the income and costs by category and the rates cover, the same for all of them: its first and last month with their years, as the charts' names write a range (*Joulukuu 2025–marraskuu 2026*), the year once when both months are in the same year (*Maaliskuu–marraskuu 2026*), or the month and year alone for a period of one month
- the net result ("The net result chart") with its comparison ("The comparison with the period before")
- the income and the costs by category ("Income and costs by category")
- the occupancy rate and the costs as a share of income ("Occupancy rate and costs as a share of income")
- the rent and the charges over time ("The rent and charges of a flat over time")
- a note that the net result is the income minus the costs before loan interest, principal and taxes, that rent counts in the month it is for, and that the sums can therefore differ from the Taxes page
- the flats that are not in the figures, by street address with the reason: no Plus covers the flat, the chosen person has had no share in it, or it has no recorded rent payments or entries yet

When no flat has a full month of statistics, the page SHALL say that the figures show once a rent payment or an entry has been recorded and its month has ended, in place of the choice of the view, the period, the net result, the income and costs by category and the rates. A user whose Plus covers no flat because they have none SHALL be offered to add one.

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

#### Scenario: The period under the view choice
- **WHEN** today is `2026-12-21`, the statistics of `Kuusikuja 3 B 12` started from `2025-06`, and Annika opens `/statistics`
- **THEN** the monthly view names the period *Joulukuu 2025–marraskuu 2026* under the view choice, and with *Vuosittain* the period is *Kesäkuu 2025–marraskuu 2026*

#### Scenario: A period within one year
- **WHEN** today is `2026-12-21` and the statistics started from `2026-03`
- **THEN** both views name the period *Maaliskuu–marraskuu 2026*

#### Scenario: A period of one month
- **WHEN** today is `2026-12-21` and the statistics started from `2026-11`
- **THEN** both views name the period *Marraskuu 2026*

### Requirement: The net result chart
The page SHALL show the net result in one of two views, chosen with *Kuukausittain* and *Vuosittain*:
- *Kuukausittain*, the default: one bar for each of the 12 latest full months from the start of the statistics, and the sum of these months
- *Vuosittain*: one bar for each calendar year from the start of the statistics, and the sum of every month from the start of the statistics to the last full month

With several flats, the statistics SHALL start from the earliest start among them. A year of which only some months count SHALL be marked with those months. The period SHALL be named once, under the choice of the view ("The statistics page"), and not again on the chart's card. The bars SHALL rise and fall from a zero line, so a month or a year with a negative net result is below it, and the amounts SHALL be on an axis with the zero marked. Values SHALL NOT be smoothed or interpolated. The view SHALL be in the URL, `?view=year` for *Vuosittain*.

#### Scenario: The latest 12 months
- **WHEN** today is `2027-03-15`, the statistics of `Kuusikuja 3 B 12` start from `2025-01`, every month's rent of 89000 cents is recorded, and the charges are 26000 cents a month
- **THEN** the monthly view has bars from `2026-03` to `2027-02` and the sum `7 560,00 €`

#### Scenario: Fewer than 12 months
- **WHEN** the statistics started from the month three months before the current one
- **THEN** the monthly view has three bars, and the sum names the three months as its period

#### Scenario: A month below zero
- **WHEN** a month has a rent of 89000 cents and an improvement of 300000 cents
- **THEN** its bar goes down from the zero line, and the table shows `−2 110,00 €`

#### Scenario: The years
- **WHEN** Annika selects *Vuosittain* and the statistics started in the year before the previous one
- **THEN** the URL has `view=year`, and there is a bar for each year, the current year marked with the months counted when it has a full month

#### Scenario: January opens on the previous year
- **WHEN** today is `2027-01-20` and the statistics started from `2025-06`
- **THEN** the yearly view has bars for 2025, marked with June–December, and 2026, and the sum is the net result from `2025-06` to `2026-12`

#### Scenario: The sum of the years
- **WHEN** today is `2027-03-15`, the statistics of `Kuusikuja 3 B 12` start from `2025-01`, every month's rent of 89000 cents is recorded, the charges are 26000 cents a month, and Annika selects *Vuosittain*
- **THEN** the sum is `16 380,00 €`, the 26 months from `2025-01` to `2027-02`

### Requirement: The comparison with the period before
In the monthly view, beside the sum of the net result, the page SHALL show how much it differs, in euros, from the sum of the 12 months before the 12 shown. The yearly view covers every month from the start of the statistics, so there is no period before it: it SHALL show no comparison and no note about one.

The difference SHALL have a plus or minus sign and say what it is compared with. The comparison SHALL be shown only when the statistics of every flat in the figures started no later than the first month compared with, and the monthly view has 12 months. Otherwise the page SHALL say that the comparison shows once there is data for the whole earlier period.

#### Scenario: A better year than the one before
- **WHEN** today is `2027-03-15`, the statistics started from `2025-01`, the charges are 26000 cents a month, and the recorded rent is 87000 cents for every month until `2026-02` and 89000 from `2026-03`
- **THEN** the monthly view shows `7 560,00 €` and a difference of `+240,00 €` from the 12 months before

#### Scenario: No comparison in the yearly view
- **WHEN** today is `2027-03-15`, the statistics started from `2025-01`, and Annika selects *Vuosittain*
- **THEN** the net result shows no difference and no note that the comparison shows later

#### Scenario: Not enough data to compare
- **WHEN** today is `2027-03-15` and the statistics started from `2025-06`
- **THEN** the monthly view shows no difference and says that the comparison shows once there is data for the whole earlier period

#### Scenario: A new flat without the earlier period
- **WHEN** today is `2027-03-15`, the statistics of `Kuusikuja 3 B 12` started from `2024-01` and those of `Koivupolku 7 A 4` from `2026-09`
- **THEN** all flats together show no difference, and `Kuusikuja 3 B 12` chosen alone does

### Requirement: Occupancy rate and costs as a share of income
The page SHALL show two rates for the period named under the choice of the view ("The statistics page"), the same as the net result's sum:
- *Käyttöaste*: the days on which a tenancy ran, as a share of the days counted. A flat's days SHALL count from the start of its statistics or from the first day of its first tenancy, whichever is later, on the days the chosen person had a share above 0. With several flats, the days SHALL be summed before dividing. A day with two tenancies SHALL count once.
- *Kulut tuloista*: the period's costs as a share of its income, counted as in "The net result of a month".

Both SHALL be rounded to a whole percent, half up. The costs' share MAY be over 100 %. A rate without days or income to divide by SHALL show a dash and say why.

#### Scenario: A vacancy between two tenancies
- **WHEN** today is `2027-03-15`, the statistics started from `2025-01`, one tenancy ended on `2026-08-31` and the next started on `2026-10-01`
- **THEN** the monthly view's occupancy rate is 92 % (335 of 365 days), and the yearly view's 96 % (759 of 789 days, from `2025-01-01` to `2027-02-28`)

#### Scenario: Two flats by days
- **WHEN** today is `2027-03-15`, one flat has been let without a break since `2025-01-01`, and another's statistics and first tenancy started on `2026-09-01`, that tenancy ended on `2026-10-31` and the next started on `2027-01-01`
- **THEN** the occupancy rate of both is 89 % (485 of 546 days)

#### Scenario: Days before the first tenancy don't count
- **WHEN** a flat's statistics start from `2026-02` with an annual repair, and its first tenancy starts on `2026-04-10` and still runs
- **THEN** its occupancy rate is 100 %

#### Scenario: Costs as a share of income
- **WHEN** the period's income is 1068000 cents and its costs 312000 cents
- **THEN** the costs' share is 29 %

#### Scenario: Costs over the income
- **WHEN** the same period also has an improvement of 800000 cents
- **THEN** the costs' share is 104 %

#### Scenario: No income in the period
- **WHEN** Annika has Plus and the only record of her flat is an insurance expense of the previous month
- **THEN** the costs' share shows a dash and says that the period has no income

### Requirement: Income and costs by category
Under the net result, the page SHALL show the income and the costs of the same months or years as the net result chart, for the same flats and the same person, as two stacked bars side by side for each month or year: the income on the left and the costs on the right. Both SHALL start from zero on the same axis. The categories, stacked from zero in this order, SHALL be:
- income: rent payments (*Vuokranmaksut*), rent kept from a deposit included; other income (*Muut tulot*): income entries and the damage compensation of deposit returns
- costs: the maintenance charge (*Hoitovastike*); the financing charges together (*Rahoitusvastikkeet*); the usage charges together (*Käyttömaksut*); annual repairs (*Vuosikorjaukset*); improvements (*Perusparannukset*); other costs (*Muut menot*): every other expense entry

A year of which only some months count SHALL be marked with those months under the chart, as in "The net result chart".

What counts, in which month and at which share SHALL be as in "The net result of a month", so the income less the costs of each month or year is its net result.

Under the chart, the page SHALL name each category that has an amount in the months or years shown, in the same order and with its colour, with its sum for the period named under the choice of the view ("The statistics page"), and the totals of the income and the costs. The period SHALL NOT be named again on the chart's card. A category without an amount in any of them SHALL be left out. A category SHALL have the same colour whatever the others shown.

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
- **WHEN** Annika selects *Vuosittain*, the statistics started in the year before the previous one, and only that first year has an improvement of 300000 cents
- **THEN** each year has an income bar and a costs bar, the sums are those of every year shown, and improvements are named with `3 000,00 €`

#### Scenario: The categories of one flat
- **WHEN** Annika has recorded months in two flats, and chooses `Kuusikuja 3 B 12`
- **THEN** the bars and the sums by category are that flat's alone

#### Scenario: A partial year by category
- **WHEN** today is `2026-12-16`, the statistics started from `2025-06`, and Annika selects *Vuosittain*
- **THEN** under the income and costs chart 2025 is marked with June–December and 2026 with January–November
