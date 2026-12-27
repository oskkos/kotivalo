## ADDED Requirements

### Requirement: The usage charges and their months on one page on wide screens
In a window 1200 px or wider, the usage charges page ("The usage charges page") and the usage charges by month page ("The usage charges by month page") SHALL both show the usage charges and, beside them, the chosen year's months, under the title *Käyttömaksut*, with owners' *Lisää käyttömaksu* at the top of the page. The year's months SHALL be a table, newest first: the month with its *Tyhjillään* mark, the occupants counted when the year has a per-occupant charge, a column for each usage charge of the year, and the month's total, with the month's changes, ended charges, one-off months and notes under it, and a last row with the sums of the charges and the total. The year's total and the notes of the usage charges by month page SHALL be shown with the table. Choosing a year SHALL keep the usage charges in view and open the usage charges by month page's address with the year. When the flat has no usage charges, the page SHALL show the usage charges page's content alone. In a narrower window the two pages SHALL be apart, each with its own title, and the months a list.

#### Scenario: The usage charges and the months side by side
- **WHEN** the water usage charge is 2200 cents per occupant and the parking usage charge 1500 cents, both from the 1st of last year's October, the flat is vacant, and Annika opens the usage charges page in a window of 1280 × 800 px and chooses last year
- **THEN** the usage charges are on the left with "Muuta", *Lisää käyttömaksu* is at the top, the table on the right has December, November and October, each marked "Tyhjillään" with 1 occupant, `22,00 €`, `15,00 €` and `37,00 €`, and the last row `66,00 €`, `45,00 €` and `111,00 €`, and the page does not scroll sideways

#### Scenario: No usage charges on a wide screen
- **WHEN** an owner opens the usage charges by month page of a flat with no usage charges in that window
- **THEN** the page says that there are no usage charges, once, with *Lisää käyttömaksu*, and shows no table

#### Scenario: A phone has the usage charges and the months apart
- **WHEN** Annika opens the usage charges page and then the usage charges by month page in a window of 390 × 844 px
- **THEN** the first shows the usage charges and no months, and the second the list of the months and no *Lisää käyttömaksu*
