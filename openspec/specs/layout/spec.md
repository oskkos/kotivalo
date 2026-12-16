# layout Specification

## Purpose

How pages adapt to the window width: the phone layout is the reference, and on tablets and laptops the same pages sit in a centred column of a fitting width, with the flats list as a grid.
## Requirements
### Requirement: The phone layout below 600 px
In a window narrower than 600 px, every page SHALL keep the phone layout: the content spans the window with the page's own margins, the flats list is one column, and the bottom navigation bar shows as described in "The bottom navigation bar". No page SHALL scroll sideways at 390 px or wider.

#### Scenario: A phone-sized window keeps the phone layout
- **WHEN** a signed-in user with three flats opens `/` in a window of 390 × 844 px
- **THEN** the flat cards are in one column as wide as the content, the bottom navigation bar is shown, and the page does not scroll sideways

### Requirement: The content column on wide screens
In a window 600 px or wider, each page's content SHALL sit in a column centred in the window on the cream background, at most:
- 560 px wide for forms, the account page, sign-in, the welcome page and dialogs
- 720 px wide for a flat's details page and its other pages, the statistics page, and a flat's form 7H page in a window narrower than 900 px
- 1040 px wide for the flats list, the year summary page and, in a window 900 px or wider, a flat's form 7H page

No page SHALL scroll sideways. A bar fixed to the bottom of a form or page, such as the save button, SHALL be as wide as the column.

#### Scenario: A form in a laptop window
- **WHEN** a signed-in user opens the new flat form `/properties/new` in a window of 1280 × 800 px
- **THEN** the form's column is 560 px wide and centred in the space beside the side navigation, "Tallenna asunto" is no wider than the column, and the page does not scroll sideways

#### Scenario: The flat details page in a laptop window
- **WHEN** a signed-in user opens the details page of `Kuusikuja 3 B 12` in a window of 1280 × 800 px
- **THEN** the page's main column is at most 720 px wide, and the page does not scroll sideways

#### Scenario: Sign-in in a laptop window
- **WHEN** a signed-out user opens `/sign-in` in a window of 1280 × 800 px
- **THEN** the sign-in form is at most 560 px wide and centred in the window

#### Scenario: A dialog in a laptop window
- **WHEN** an owner of `Kuusikuja 3 B 12` selects *Arkistoi asunto* on its details page in a window of 1280 × 800 px
- **THEN** the confirmation dialog is at most 560 px wide

#### Scenario: The statistics page in a laptop window
- **WHEN** a signed-in user with statistics opens `/statistics` in a window of 1280 × 800 px
- **THEN** the page's column is at most 720 px wide and centred in the space beside the side navigation, and the page does not scroll sideways

### Requirement: The flats grid on wide screens
In a window 600 px or wider, the flats list and the year summary page SHALL show the flat cards in a grid of equal columns, each at least 300 px wide, as many as fit the column: two in a window of 820 px and three in a window of 1280 px. On the flats list, the archived flats section and the empty state SHALL span the whole column; on the year summary page, the year, the intro card, the PDF button, the rental income after costs card and the note SHALL. The cards of a row SHALL be as tall as the tallest of them, with their content at the top. The cards SHALL keep their phone content and order (by street address).

#### Scenario: Three columns on a laptop
- **WHEN** a signed-in user with the flats `Hallilantie 12 B 8`, `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 15 C 21` opens `/` in a window of 1280 × 800 px
- **THEN** `Hallilantie 12 B 8`, `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` are on the first row from left to right, and `Rantatie 15 C 21` starts the second row

#### Scenario: Two columns on a tablet
- **WHEN** the same user opens `/` in a window of 820 × 1180 px
- **THEN** `Hallilantie 12 B 8` and `Koivupolku 7 A 4` are on the first row, and `Kuusikuja 3 B 12` starts the second row

#### Scenario: The cards of a row are equally tall
- **WHEN** the same user has a tenant in `Koivupolku 7 A 4` and opens `/` in a window of 1280 × 800 px
- **THEN** the cards of `Hallilantie 12 B 8`, `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` are equally tall, and the street address of each is at the same height

#### Scenario: The year summary's flats on a laptop
- **WHEN** the same user opens the year summary `/year-summary` in a window of 1280 × 800 px
- **THEN** the cards of `Hallilantie 12 B 8`, `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` are on the first row from left to right, `Rantatie 15 C 21` starts the second row, and the rental income after costs card is below them and as wide as the column

### Requirement: The form 7H page on wide screens
In a window 900 px or wider, a flat's form 7H page SHALL show the flat's details (or, for the whole flats, its owners) and the rows 2.1–2.5 side by side, in two equal columns aligned at the top. The checks above them and what is not on form 7H below them SHALL span the whole column. In a narrower window they SHALL stay one under the other, as on a phone.

#### Scenario: The details and the rows side by side on a laptop
- **WHEN** a signed-in owner of `Kuusikuja 3 B 12` opens its form 7H page in a window of 1280 × 800 px
- **THEN** _Asunnon tiedot_ is on the left and _Vuokratulot ja kulut_ on the right, both starting at the same height, and the page does not scroll sideways

