## ADDED Requirements

### Requirement: The statistics figures in one table
In a window 1200 px or wider, the statistics page SHALL show under the net result and the income and costs by category one table, *Luvut taulukkona*, always open, of the same flats, person and view:
- a column for each month or year of the net result chart, oldest on the left, and a last column *Yhteensä* with the sums of the period named under the choice of the view ("The statistics page"). A month's heading SHALL be its number and year (`11/2026`); a year's SHALL be as in the net result's table, a year of which only some months count marked with those months
- the rows, from the top: each income category with an amount in the months or years shown, the income (*Tulot*), each cost category with an amount, in the order of "Income and costs by category", the costs (*Kulut*) and the net result (*Nettotulos*)

Each amount SHALL be as in "The net result of a month" and "Income and costs by category", so the rows of a column add up to its income, costs and net result. A table too wide for the column SHALL scroll sideways inside its own box, not the page. In a narrower window the table SHALL NOT be shown; the charts' buttons show their figures ("The figures of a chart as a table").

#### Scenario: The figures in one table
- **WHEN** today is `2026-12-16`, the statistics of Annika's only flat started from `2026-11`, November has a rent payment of 89000 cents, a maintenance charge of 20000 and an annual repair of 12000 cents and nothing else, and she opens `/statistics` in a window of 1280 × 800 px
- **THEN** the table has the columns `11/2026` and *Yhteensä*, and its rows are *Vuokranmaksut* `890,00 €`, *Tulot* `890,00 €`, *Hoitovastike* `200,00 €`, *Vuosikorjaukset* `120,00 €`, *Kulut* `320,00 €` and *Nettotulos* `570,00 €` in both columns

#### Scenario: The years in one table
- **WHEN** today is `2026-12-16`, the statistics started from `2025-06`, and Annika selects *Vuosittain* in a window of 1280 × 800 px
- **THEN** the table's columns are 2025 marked with June–December, 2026 marked with January–November, and *Yhteensä*

#### Scenario: A phone has no table of all the figures
- **WHEN** Annika opens `/statistics` with recorded months in a window of 390 × 844 px
- **THEN** the page has no table *Luvut taulukkona*, and the net result has its button that shows its figures as a table

## MODIFIED Requirements

### Requirement: The figures of a chart as a table
Each chart on the statistics page SHALL have an accessible name that says what it shows and the months it covers, from the first shown to the last, and a button that opens its figures as a table under it, closed at first:
- the net result: each month or year shown, newest first, with its income, costs and net result
- the income and the costs by category: each month or year shown, newest first, with the amount of each category named under the chart
- the rent and the charges: each period in which both stayed the same, newest first, with both amounts. A row SHALL name its first and last month, or the month alone when it is one; the period that still holds SHALL be named as starting from its first month (*Helmikuusta 2026 alkaen*). A one-off month SHALL have a row of its own, marked as one, also when it is the current month

In a window 1200 px or wider, the net result and the income and costs by category SHALL NOT have the button: their figures are in the table of "The statistics figures in one table". The rent and charges SHALL keep theirs.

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

#### Scenario: No table buttons beside the one table
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12` alone with recorded rent payments, and opens `/statistics` in a window of 1280 × 800 px
- **THEN** the net result and the income and costs by category have no button that shows their figures as a table, and the rent and charges have one
