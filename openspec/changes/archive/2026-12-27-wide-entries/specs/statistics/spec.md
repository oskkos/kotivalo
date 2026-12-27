## MODIFIED Requirements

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
