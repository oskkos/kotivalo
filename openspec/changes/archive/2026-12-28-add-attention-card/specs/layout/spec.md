## MODIFIED Requirements

### Requirement: The flats grid on wide screens
In a window 600 px or wider, the flats list and, in a window narrower than 1200 px, the year summary page SHALL show the flat cards in a grid of equal columns, each at least 300 px wide, as many as fit the column: two in a window of 820 px and three in a window of 1280 px, or two there on a flats list that has the right column beside the cards, with this month's rent summary or the attention card ("The flats list on wide screens"). On the flats list, the archived flats section and the empty state SHALL be as wide as the grid; on the year summary page, the year, the intro card, the PDF button, the rental income after costs card and the note SHALL. The cards of a row SHALL be as tall as the tallest of them, with their content at the top. The cards SHALL keep their phone content and order (by street address).

#### Scenario: Three columns on a laptop
- **WHEN** a signed-in user with the flats `Hallilantie 12 B 8`, `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 15 C 21`, each with charges and its housing company details and none with a tenant, opens `/` in a window of 1280 × 800 px
- **THEN** `Hallilantie 12 B 8`, `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` are on the first row from left to right, and `Rantatie 15 C 21` starts the second row

#### Scenario: Two columns on a tablet
- **WHEN** the same user opens `/` in a window of 820 × 1180 px
- **THEN** `Hallilantie 12 B 8` and `Koivupolku 7 A 4` are on the first row, and `Kuusikuja 3 B 12` starts the second row

#### Scenario: The cards of a row are equally tall
- **WHEN** the same user has a tenant in `Koivupolku 7 A 4` and opens `/` in a window of 1280 × 800 px
- **THEN** the cards of `Hallilantie 12 B 8` and `Koivupolku 7 A 4`, the first row, are equally tall, and the street address of each is at the same height

#### Scenario: The year summary's flats on a tablet
- **WHEN** the same user opens the year summary `/year-summary` in a window of 820 × 1180 px
- **THEN** the cards of `Hallilantie 12 B 8` and `Koivupolku 7 A 4` are on the first row, `Kuusikuja 3 B 12` starts the second row, and the rental income after costs card is below them and as wide as the column
### Requirement: The flats list on wide screens
In a window 1200 px or wider, the flats list SHALL show this month's rent summary ("The rent summary on the flats list") in a column of its own on the right of the flat cards, with the attention card under it ("The attention card on wide screens"). When only one of them is shown, it SHALL be alone in the column. When neither is shown, the cards SHALL have the whole width. *Lisää asunto* SHALL be a button beside the page's title, and the page SHALL NOT show the header with the logo, which is in the side navigation. A user without flats has the button of the empty state instead. In a narrower window the header and the summary above the cards SHALL stay as they are, with the attention row between the summary and the cards ("The attention row on narrow screens").

#### Scenario: The month's rent beside the flats
- **WHEN** a signed-in user with the flats `Hallilantie 12 B 8`, `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 15 C 21` has a tenant in `Koivupolku 7 A 4` and opens `/` in a window of 1280 × 800 px
- **THEN** `Hallilantie 12 B 8` and `Koivupolku 7 A 4` are on the first row, this month's rent summary is on the right of them, and the page does not scroll sideways

#### Scenario: Adding a flat from beside the title
- **WHEN** the same user selects *Lisää asunto* on `/` in a window of 1280 × 800 px
- **THEN** the new flat form opens

#### Scenario: A phone has the month's rent above the flats
- **WHEN** the same user opens `/` in a window of 390 × 844 px
- **THEN** this month's rent summary is above the cards, and the header has the logo and the button that adds a flat

#### Scenario: The attention card without a rent summary
- **WHEN** a signed-in user's only flat `Kuusikuja 3 B 12` has no tenant and no charges, and they open `/` in a window of 1280 × 800 px
- **THEN** the attention card is on the right of the flat's card, and the page does not scroll sideways
