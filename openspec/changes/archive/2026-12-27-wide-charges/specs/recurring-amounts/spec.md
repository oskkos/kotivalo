## ADDED Requirements

### Requirement: The charges and their months on one page on wide screens
In a window 1200 px or wider, the charge amounts page ("The charge amounts page") and the charges page ("The charges page") SHALL both show the charge amounts and, beside them, the chosen year's charges, under the title *Vastikkeet*. The year's months SHALL be a table, newest first: the month with its *Tyhjillään* mark, a column for each charge of the year, and the month's total, with the month's changes, started and ended charges, one-off months and notes under it, and a last row with each column's sum. The year's total, the treatments' sums, the estimate and the notes of the charges page SHALL be shown with the table. Choosing a year SHALL keep the charge amounts in view and open the charges page's address with the year. When no charge is set, the page SHALL show the charge amounts alone. In a narrower window the two pages SHALL be apart, each with its own title, and the months a list.

#### Scenario: The amounts and the months side by side
- **WHEN** the maintenance charge is 21400 cents and `Putkiremontti` 8600 cents, both from the 1st of last year's October, and Annika opens the charge amounts page in a window of 1280 × 800 px and chooses last year
- **THEN** the maintenance charge's card is on the left with "Muuta", the table on the right has December, November and October, each with `214,00 €`, `86,00 €` and `300,00 €`, and the last row `642,00 €`, `258,00 €` and `900,00 €`, and the page does not scroll sideways

#### Scenario: The charges page has the amounts beside it
- **WHEN** Annika opens the charges page of the same flat in that window
- **THEN** it has the title "Vastikkeet", the charge amounts on the left and the table on the right

#### Scenario: A one-off month in the table
- **WHEN** last year's November has the one-off maintenance charge 0 cents with the note `Vastikevapaa kuukausi`, and Annika opens last year's charges in that window
- **THEN** November's maintenance charge is `0,00 €` and its total `86,00 €`, and under it are "Poikkeava kuukausi, tavallisesti 214,00 €" and the note

#### Scenario: No charges on a wide screen
- **WHEN** an owner opens the charges page of a flat with no charges in that window
- **THEN** the page shows the charge amounts with "Aseta", and no table

#### Scenario: A phone has the amounts and the months apart
- **WHEN** Annika opens the charge amounts page and then the charges page in a window of 390 × 844 px
- **THEN** the first shows the charge amounts and no months, and the second the list of the months and no charge amounts
