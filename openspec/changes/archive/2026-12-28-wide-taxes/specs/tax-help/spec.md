## MODIFIED Requirements

### Requirement: The tax help card on the Taxes page
The year summary page ("The year summary page") SHALL show a card *Kysy verotuksesta* as the first item under the year's heading, above the choice of whose figures and the flats' cards; in a window 1200 px or wider the choice of whose figures SHALL be beside it instead. It SHALL say in one line that the answers come from the Tax Administration's guidance, and SHALL open `/year-summary/ask`. It SHALL be shown to every signed-in user, with or without Plus, with or without flats, and for every year.

#### Scenario: Opening the tax help from Taxes
- **WHEN** Annika, who owns `Kuusikuja 3 B 12`, opens Taxes and selects *Kysy verotuksesta*
- **THEN** the card is above the flat's card, and `/year-summary/ask` opens

#### Scenario: The card without flats
- **WHEN** a user who sees no flat opens Taxes
- **THEN** the page shows the card *Kysy verotuksesta* above the text that they had no ownership share in any flat that year
