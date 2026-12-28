# statistics Specification

## Purpose
The statistics page, which comes with Kotivalo Plus: the net result of the flats Plus covers by month and by year with a comparison with the period before, the income and costs by category, the occupancy rate, the costs as a share of income, and a flat's rent and charges over time, at the chosen person's share or for the whole flats. Everything is computed from the recorded payments, entries and periods when the page opens, and nothing is stored. The figures for the tax return are in year-summary.
## Requirements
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

### Requirement: Statistics come with Kotivalo Plus
The statistics SHALL count only flats that someone's Plus covers ("Flats covered by Plus"), for everyone with access to them, owners and members alike. The server SHALL leave out the figures of every other flat. A flat no Plus covers SHALL be named in the list of flats that are not in the figures, on a line with the Plus mark.

When the user has access to flats and Plus covers none of them, or has no flats and no Plus, the page SHALL show an introduction in place of the figures: what the statistics show and, with the Plus mark, that they come with Kotivalo Plus. The navigation SHALL show Statistics to every user.

#### Scenario: A free user sees the introduction
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no Plus covers, and opens Statistics from the bottom bar
- **THEN** the page shows the introduction with the Plus mark and no figures

#### Scenario: A co-owner's Plus opens the statistics
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, which she owns with Jussi, and Jussi, without Plus, also owns `Rantatie 12 C 30` alone and opens `/statistics`
- **THEN** the figures are of `Kuusikuja 3 B 12` only, and `Rantatie 12 C 30` is named with the Plus mark as not in the figures

#### Scenario: The server leaves out a flat without Plus
- **WHEN** Jussi's statistics are requested from the server and no Plus covers `Rantatie 12 C 30`
- **THEN** the answer has the flat's address and the reason, and no amounts or tenancy data of it

#### Scenario: The statistics close when Plus ends
- **WHEN** Annika's Plus was the only one covering her flats and it ends
- **THEN** `/statistics` shows the introduction, and nothing recorded is deleted

### Requirement: The start of a flat's statistics
A flat's statistics SHALL start from the first month with a recorded rent payment (the month the rent is for) or an entry other than an improvement (the month of its date), counting only those on whose payment or entry date the chosen person had a share above 0. Nothing from earlier months SHALL count, neither charges nor improvements. An improvement alone SHALL NOT start the statistics, because one can be recorded years later for its ten-year deduction. The statistics SHALL go back at most to January nine years before the current year.

**No Playwright test:** the cases need years of history; the start is a pure function covered by Vitest.

#### Scenario: Charges before the first rent payment don't count
- **WHEN** `Kuusikuja 3 B 12` has a maintenance charge of 20000 cents a month from `2022-01-01`, and its first recorded rent payment is for `2026-11`
- **THEN** its statistics start from `2026-11`, and the year 2026 counts the maintenance charges of November and December only, 40000 cents

#### Scenario: An old improvement doesn't start the statistics
- **WHEN** a flat has an improvement of 800000 cents dated `2019-05-10`, and its next record is a rent payment for `2026-11`
- **THEN** its statistics start from `2026-11`, and the improvement is in no figure

#### Scenario: An expense before the first tenancy starts the statistics
- **WHEN** a flat has an annual repair of 120000 cents dated `2026-02-14`, and its first rent payment is for `2026-04`
- **THEN** its statistics start from `2026-02`

#### Scenario: A buyer's statistics start from their share
- **WHEN** a flat has rent payments for every month from `2025-01`, each paid on the 3rd of its month, and Annika's share starts on `2026-03-01`
- **THEN** the statistics of Annika's share start from `2026-03`

#### Scenario: At most ten calendar years
- **WHEN** today is `2027-03-15` and a flat has rent payments from `2015-01`
- **THEN** its statistics start from `2018-01`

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

### Requirement: The rent and charges of a flat over time
When one flat is chosen, or the statistics have only one flat, the page SHALL show its monthly rent and its monthly charges over time as two lines, from the recorded periods, whether or not payments have been recorded:
- the rent: the rent of the tenancy running in the month, the one that started last when two ran, without tenant fees; its one-off rent in a month that has one ("A one-off rent for a month"). A month without a tenancy or a rent SHALL be a gap in the line.
- the charges: the maintenance charge and the financing charges together, without usage charges; a one-off charge in place of the usual one in a month that has one ("A one-off charge for a month")

The lines SHALL go from the first month with a rent or a charge, at most from January nine years before the current year, to the current month, and SHALL step at each change, so a one-off month is a step one month wide. The amounts SHALL be the whole flat's, whoever's figures are chosen, and the page SHALL say so. Beside the chart, the page SHALL show the current month's rent and charges. When either is one-off, the page SHALL say so with the usual amount. Each SHALL have its change in euros from the same month a year earlier when both months have an amount, comparing the usual amounts of both months. The lines SHALL be told apart by more than colour and named on or beside the chart.

The time axis SHALL mark each year where it starts, at its January. It SHALL name the first and the last month with their year, the month's number in two digits (`03/2026`), unless the name would touch a year's or the other month's.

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
- **THEN** the time axis has `03/2026` at its start and `12/2026` at its end, and no year alone

#### Scenario: Ten years on the time axis
- **WHEN** today is `2026-12-16`, and the flat's first rent is from `2016-01-01`
- **THEN** the time axis has each year from `2017` to `2026` at its January, and no month that would touch a year

### Requirement: Choosing whose statistics
The page SHALL have the *Kenen luvut* selector of the year summary ("Choosing whose figures") when someone other than the user has had a share above 0 in a covered flat the user has access to, since January nine years before the current year. Its sheet SHALL list *Oma osuutesi* (the default), every such person and *Kaikkien osuudet (100 %)*, each with the number of covered flats in which they have had a share in that time. Everyone with access to a flat SHALL be able to choose, members with a 0 % share included.

The choice SHALL be in the URL, `?person=<user id>` or `?person=whole`, and be kept when the view or the flat changes. A `person` who is no owner of any of these flats SHALL show the own share. When the chosen person has had no share in any of the flats, the page SHALL say so, show no figures and keep the selector.

#### Scenario: A co-owner's share and the whole flats
- **WHEN** Annika and Jussi own 5000 basis points each of `Kuusikuja 3 B 12`, a month's rent of 89000 cents is its only record, and Annika chooses *Kaikkien osuudet (100 %)*
- **THEN** the net result changes from `445,00 €` to `890,00 €`, and the URL has `person=whole`

#### Scenario: A member looks at the owner's figures
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` with a 0 % share, opens `/statistics`, and Annika's Plus covers the flat
- **THEN** the page says that she has had no share in the flats, and choosing Annika shows Annika's figures

#### Scenario: No selector for a sole owner's statistics
- **WHEN** Annika alone has owned all her flats
- **THEN** the statistics page has no *Kenen luvut* selector

#### Scenario: An unknown person in the statistics URL
- **WHEN** Annika opens `/statistics?person=someone-else`, and that id has no share in her flats
- **THEN** the page shows her own share

#### Scenario: A flat the user can't see is not in a co-owner's figures
- **WHEN** Jussi also owns `Pyynikintie 5 A 3`, which Annika has no access to, and Annika chooses Jussi
- **THEN** the figures count only the flats Annika has access to, and the sheet's count for Jussi leaves `Pyynikintie 5 A 3` out

### Requirement: Choosing the flat in the statistics
When the chosen person has had a share in more than one covered flat, the page SHALL have a flat selector with *Kaikki asunnot* (the default) and each of these flats by street address. The choice SHALL apply to everything on the page and be in the URL, `?flat=<flat id>`; *Kaikki asunnot* SHALL remove it. A `flat` that is not among the choices SHALL show all flats. Changing the flat or the view SHALL NOT fetch the figures again.

#### Scenario: One of two flats
- **WHEN** Annika has Plus and recorded months in `Koivupolku 7 A 4` and `Kuusikuja 3 B 12`, and chooses `Kuusikuja 3 B 12`
- **THEN** the net result is that flat's alone, its rent and charges over time are shown, and the URL has its id as `flat`

#### Scenario: No flat selector for one flat
- **WHEN** the statistics have only `Kuusikuja 3 B 12`
- **THEN** there is no flat selector, and the flat's rent and charges over time are shown

#### Scenario: A flat in the URL that isn't a choice
- **WHEN** Annika opens `/statistics?flat=someone-elses-flat`
- **THEN** the page shows all her flats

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

### Requirement: The statistics figures in one table
In a window 1200 px or wider, the statistics page SHALL show under the net result and the income and costs by category one table, *Luvut taulukkona*, always open, of the same flats, person and view:
- a column for each month or year of the net result chart, oldest on the left, and a last column *Yhteensä* with the sums of the period named under the choice of the view ("The statistics page"). A month's heading SHALL be its number in two digits and its year (`01/2026`, `11/2026`); a year's SHALL be as in the net result's table, a year of which only some months count marked with those months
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

