## ADDED Requirements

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
