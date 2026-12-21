## MODIFIED Requirements

### Requirement: The usage charges by month page
Everyone with access to a flat SHALL be able to open its usage charges by month page, titled *Käyttömaksut kuukausittain*, from the *Käyttömaksut* card on the flat details page. It SHALL show one year at a time, the current year first, with a choice of the years in "Usage charges of a month". For the chosen year it SHALL show the year's total and each usage charge's sum, and, for the current year, which months are counted. It SHALL list the year's months newest first, each with each usage charge above 0, for a per-occupant charge with the occupants and the amount per occupant, the month's total, the previous amount of a charge marked as changed, and *X päättyi* for a charge marked as ended. A vacant month, a whole calendar month in which no tenancy of the flat ran on any day, SHALL be marked *Tyhjillään*, and the page SHALL say what the mark means; a month in which a tenancy ran on some day SHALL NOT be marked. A usage charge at 0 SHALL NOT be listed on a month. A year with no months SHALL say that there are no usage charges in that year. It SHALL say that the amounts come from the usage charges and the tenancies' occupants, not from actual payments, with a link to the usage charges page. When the flat has no usage charges, the page SHALL say so, and show owners a button to the usage charges page. Back SHALL return to the flat details page. A user without access SHALL see that the flat was not found.

#### Scenario: The current year's usage charges by month
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01` with one occupant until `2026-08-31` and two from `2026-09-01`, the parking usage charge 1500 cents from `2026-02-01`, and Annika opens the page
- **THEN** it shows 2026 with `458,00 €`, `Vesimaksu` `308,00 €` and `Autopaikka` `150,00 €`, November `59,00 €` with "Vesi 2 × 22,00 €", and September `59,00 €` with the water charge's previous amount `22,00 €`

#### Scenario: Vacant months by month
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01`, a tenancy with two occupants ended on `2026-06-15`, the next with two occupants started on `2026-09-01`, and Annika opens the page
- **THEN** July and August 2026 are marked "Tyhjillään" with `22,00 €` each, and June and September are not marked, with `44,00 €` each

#### Scenario: A member sees the usage charges by month
- **WHEN** Jussi, a member of the flat, opens the page
- **THEN** he sees the same years, totals and months as Annika

#### Scenario: A flat without usage charges by month
- **WHEN** an owner opens the page of a flat with no usage charges
- **THEN** the page says that there are no usage charges and shows *Lisää käyttömaksuja*, which opens the usage charges page

#### Scenario: An ended usage charge is not listed at 0
- **WHEN** today is `2026-12-04`, the usage charges `Telia netti` 1314 cents from `2025-01-01` and 0 from `2025-12-01`, and `Telia netti` 1399 cents from `2025-12-01` (kind *other*), and Annika opens the page
- **THEN** December 2026 lists `Telia netti` `13,99 €` once, with no `0,00 €`, and December 2025 shows "Telia netti päättyi"

#### Scenario: A year without usage charges by month
- **WHEN** today is `2026-12-04`, the flat's only usage charge `Telia netti` is 1314 cents from `2025-01-01` and 0 from `2025-12-01`, and Annika opens the page
- **THEN** the page shows 2026 and says that there are no usage charges in 2026
