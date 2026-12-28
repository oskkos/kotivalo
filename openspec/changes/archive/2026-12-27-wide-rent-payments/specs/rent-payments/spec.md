## ADDED Requirements

### Requirement: The rent payments as a table on wide screens
In a window 1200 px or wider, the rent payments page ("The rent payments page") SHALL show the chosen year's months as a table, newest first: the month, the tenant when the year has more than one tenancy, the due date, the date of the month's latest payment, the status and the amount paid for the month, and a last row with the sum of the amounts. The rent received in the year, the warning about months not fully paid and the button of "Marking a year's rent as paid" SHALL be beside the table. The year's choice SHALL be at the top of the page.

Selecting a month SHALL open its payments ("The month's rent payments page") beside the table, at the month's own address, with its row marked as current, and selecting another month SHALL open that one in the same place. The month's payments SHALL have a close button, which returns to the rent payments page of the month's year. No month SHALL be open until one is chosen. When the open month is still ahead, the table SHALL have its row and the year's choice its year; closing the payments of a month in a year ahead SHALL return to the current year. In a narrower window the months SHALL be a list, and a month's payments a page of their own with a back button and without the list.

#### Scenario: The months in a table
- **WHEN** `Aino Koski`'s rent is 89000 cents with the due day 5, last year's October was paid on the 5th of October, its November has a payment of 50000 cents on the 4th of November and its December none, and Annika opens last year's rent payments in a window of 1280 × 800 px
- **THEN** the table's rows are December with "Myöhässä" and `0,00 €`, November with "Osittain maksettu", the payment date and `500,00 €`, and October with "Maksettu" and `890,00 €`, the last row says `1 390,00 €`, the rent received is beside the table, and the page does not scroll sideways

#### Scenario: Going through the months
- **WHEN** Annika selects November and then December in that table
- **THEN** November's payments open beside the table with its row marked as current, then December's in the same place, and the URL is that of the month

#### Scenario: Recording a payment beside the table
- **WHEN** Annika records December's rent from the payments beside the table
- **THEN** December's row says "Maksettu" and `890,00 €` without leaving the page

#### Scenario: Closing a month's payments
- **WHEN** Annika closes the payments of last year's November
- **THEN** last year's rent payments page is shown with the table and no month's payments

#### Scenario: An open month still ahead
- **WHEN** today is `2026-11-22` and Annika opens the payments of January 2027 at their address
- **THEN** the table has January's row marked as current, and 2027 is a chosen year of the page

#### Scenario: A phone has the list and the month apart
- **WHEN** Annika opens the rent payments page in a window of 390 × 844 px and selects a month
- **THEN** the page shows the list and no table, and the month's payments open without the list
