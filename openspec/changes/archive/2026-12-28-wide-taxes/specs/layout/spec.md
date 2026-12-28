## MODIFIED Requirements

### Requirement: The content column on wide screens
In a window 600 px or wider, each page's content SHALL sit in a column centred in the window on the cream background (a flat's page beside the menu of "A flat's pages in a menu on wide screens" starts at the menu instead), at most:
- 560 px wide for forms (except the entry form that shows its receipt, "The receipt beside the entry form on wide screens"), the account page, sign-in, the welcome page and dialogs
- 720 px wide for a flat's details page and its other pages, except, in a window 1200 px or wider, the details page, the income and costs page, the entries and entry details pages, a document's details, the pages of a tenancy, the rent payments pages, and the charge and usage charge pages with their months, the statistics page in a window narrower than 1200 px, and a flat's form 7H page in a window narrower than 900 px
- 1040 px wide in a window narrower than 1200 px for the flats list, the year summary page and, in a window 900 px or wider, a flat's form 7H page
- 1600 px wide in a window 1200 px or wider for the flats list, the statistics page ("The statistics page on wide screens"), the year summary page, a flat's form 7H page, the entry form that shows its receipt and, together with the menu beside them, for a flat's pages

No page SHALL scroll sideways. A bar fixed to the bottom of a form or page, such as the save button, SHALL be as wide as the column.

#### Scenario: A form in a laptop window
- **WHEN** a signed-in user opens the new flat form `/properties/new` in a window of 1280 × 800 px
- **THEN** the form's column is 560 px wide and centred in the space beside the side navigation, "Tallenna asunto" is no wider than the column, and the page does not scroll sideways

#### Scenario: The flat details page in a laptop window
- **WHEN** a signed-in user opens the details page of `Kuusikuja 3 B 12` in a window of 1280 × 800 px
- **THEN** the page's main column fills the space beside the menu of the flat's pages, and the page does not scroll sideways

#### Scenario: Sign-in in a laptop window
- **WHEN** a signed-out user opens `/sign-in` in a window of 1280 × 800 px
- **THEN** the sign-in form is at most 560 px wide and centred in the window

#### Scenario: A dialog in a laptop window
- **WHEN** an owner of `Kuusikuja 3 B 12` selects *Arkistoi asunto* on its details page in a window of 1280 × 800 px
- **THEN** the confirmation dialog is at most 560 px wide

#### Scenario: The statistics page in a small laptop window
- **WHEN** a signed-in user with statistics opens `/statistics` in a window of 1024 × 768 px
- **THEN** the page's column is at most 720 px wide and centred in the space beside the side navigation, the net result is above the income and costs by category, and the page does not scroll sideways

### Requirement: The flats grid on wide screens
In a window 600 px or wider, the flats list and, in a window narrower than 1200 px, the year summary page SHALL show the flat cards in a grid of equal columns, each at least 300 px wide, as many as fit the column: two in a window of 820 px and three in a window of 1280 px, or two there on a flats list that has this month's rent summary beside the cards ("The flats list on wide screens"). On the flats list, the archived flats section and the empty state SHALL be as wide as the grid; on the year summary page, the year, the intro card, the PDF button, the rental income after costs card and the note SHALL. The cards of a row SHALL be as tall as the tallest of them, with their content at the top. The cards SHALL keep their phone content and order (by street address).

#### Scenario: Three columns on a laptop
- **WHEN** a signed-in user with the flats `Hallilantie 12 B 8`, `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 15 C 21` opens `/` in a window of 1280 × 800 px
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

### Requirement: The form 7H page on wide screens
In a window 900 px or wider but narrower than 1200 px, a flat's form 7H page SHALL show the flat's details (or, for the whole flats, its owners) and the rows 2.1–2.5 side by side, in two equal columns aligned at the top. The checks above them and what is not on form 7H below them SHALL span the whole column. In a narrower window they SHALL stay one under the other, as on a phone.

In a window 1200 px or wider, the page SHALL have three columns:
- on the left, a link back to the year summary with its year, and the flats of that summary ("The year summary page") in address order, each with its share. The flat shown SHALL be marked as the current one. Selecting another flat SHALL open its form 7H page for the same year and the same choice of person, with its rows closed. The list SHALL replace the back button and stay in view when the page scrolls.
- in the middle, the rows, the widest of the three
- on the right, the checks and, under them, the flat's details or its owners

What is not on form 7H and the note SHALL be below the rows and the details. In a year without the person's share the list SHALL still show the summary's flats beside the text that says so.

#### Scenario: The flats, the rows and the details side by side on a laptop
- **WHEN** a signed-in owner of `Kuusikuja 3 B 12` opens its form 7H page for 2025 in a window of 1280 × 800 px
- **THEN** the list of flats is on the left, *Vuokratulot ja kulut* in the middle and *Asunnon tiedot* on the right, the page does not scroll sideways, and *Vuosiyhteenveto 2025* opens `/year-summary?year=2025`

#### Scenario: Going to another flat of the summary
- **WHEN** the owner of `Koivupolku 7 A 4` and `Rantatie 15 C 21` is on the form 7H page of `Koivupolku 7 A 4` in a window of 1280 × 800 px and selects `Rantatie 15 C 21` in the list
- **THEN** the page shows `Rantatie 15 C 21` for the same year, and the list marks it as the current one

#### Scenario: The details and the rows side by side on a small laptop
- **WHEN** a signed-in owner of `Kuusikuja 3 B 12` opens its form 7H page in a window of 1100 × 800 px
- **THEN** *Asunnon tiedot* is on the left and *Vuokratulot ja kulut* on the right, both starting at the same height, and the page does not scroll sideways
