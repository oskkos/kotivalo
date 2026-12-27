## ADDED Requirements

### Requirement: The invoice's charges compared on wide screens
In a window 1200 px or wider, the card of a read charge invoice SHALL show, for each of its periods that is compared with the flat's charges, a table with a row for each line: the charge, the flat's monthly amount in Kotivalo, the amount on the invoice and the difference. The flat's amount SHALL be that of the month the period is compared in, for a per-occupant charge times the occupants of that month. A line without a charge in Kotivalo SHALL have no amount in Kotivalo and no difference. A row with the sums SHALL be shown when every line has an amount and is one of the flat's monthly charges or a new one: not when a line needs a choice, is left out by the user or is not a monthly charge, such as an extra maintenance charge. The table SHALL only show: what is suggested and accepted SHALL be as without it. A paper that is not a charge invoice SHALL have no table, and neither SHALL a narrower window.

#### Scenario: The changes of a charge invoice in a table
- **GIVEN** a flat with a maintenance charge of 214 €, a financing charge *Putkiremontti* of 86 € and a water charge of 22 € per occupant with two occupants
- **WHEN** Annika opens in a window of 1280 × 800 px a read charge invoice with a maintenance charge of 228 €, a financing charge of 86 € and a water charge of 48 €
- **THEN** the table shows `214,00 €`, `228,00 €` and `+14,00 €` for the maintenance charge, *Ei muutosta* for *Putkiremontti*, `44,00 €`, `48,00 €` and `+4,00 €` for the water charge, and the sums `344,00 €`, `362,00 €` and `+18,00 €`

#### Scenario: A line without a charge in Kotivalo
- **WHEN** the invoice also has a line for a telecom charge of 7 € that the flat doesn't have
- **THEN** its row shows `7,00 €` on the invoice and no amount in Kotivalo and no difference

#### Scenario: A line that needs a choice leaves the sums out
- **WHEN** a line of the invoice could be either of the flat's two financing charges
- **THEN** its row shows only the invoice's amount, and the table has no row with the sums

#### Scenario: A line that is not a monthly charge leaves the sums out
- **WHEN** the invoice also has an extra maintenance charge of 228 €
- **THEN** its row shows only the invoice's amount, and the table has no row with the sums

#### Scenario: Accepting changes nothing else than without the table
- **WHEN** Annika accepts the changes of that invoice
- **THEN** the same changes are saved as before, and the table shows no change for them
