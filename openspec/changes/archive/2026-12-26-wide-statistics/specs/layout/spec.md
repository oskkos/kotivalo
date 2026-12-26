## MODIFIED Requirements

### Requirement: The content column on wide screens
In a window 600 px or wider, each page's content SHALL sit in a column centred in the window on the cream background, at most:
- 560 px wide for forms, the account page, sign-in, the welcome page and dialogs
- 720 px wide for a flat's details page and its other pages, the statistics page in a window narrower than 1200 px, and a flat's form 7H page in a window narrower than 900 px
- 1040 px wide for the flats list, the year summary page and, in a window 900 px or wider, a flat's form 7H page
- 1600 px wide for the statistics page in a window 1200 px or wider ("The statistics page on wide screens")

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

#### Scenario: The statistics page in a small laptop window
- **WHEN** a signed-in user with statistics opens `/statistics` in a window of 1024 × 768 px
- **THEN** the page's column is at most 720 px wide and centred in the space beside the side navigation, the net result is above the income and costs by category, and the page does not scroll sideways

## ADDED Requirements

### Requirement: The statistics page on wide screens
In a window 1200 px or wider, the statistics page SHALL place its parts in two equal columns, each part aligned at the top of its row:
- the selectors and the choice of the view with its period in one row above everything else
- the net result on the left and the income and costs by category on the right
- under them, the figures in one table ("The statistics figures in one table"), the whole column wide
- under it, the rent and charges on the left, and on the right the two rates side by side with the flats that are not in the figures under them
- the note at the bottom, the whole column wide

The order in which a screen reader reads them SHALL stay that of "The statistics page". The introduction, the offer to add a flat and the text shown when no flat has a full month SHALL span the whole column.

A chart's text SHALL be the same size as on a phone, whatever the chart's width: a wider window draws a wider chart, not a larger one.

#### Scenario: The statistics side by side on a laptop
- **WHEN** Annika has Plus, owns `Kuusikuja 3 B 12` alone with recorded rent payments for the last two full months, and opens `/statistics` in a window of 1280 × 800 px
- **THEN** the net result and the income and costs by category start at the same height, the net result on the left, the figures table is under both, the rent and charges are under the table on the left with the occupancy rate on the right, and the page does not scroll sideways

#### Scenario: The statistics column on a large screen
- **WHEN** the same user opens `/statistics` in a window of 1920 × 1080 px
- **THEN** the page's column is at most 1600 px wide and centred in the space beside the side navigation

#### Scenario: Chart text at the phone's size
- **WHEN** the same user opens `/statistics` in a window of 1920 × 1080 px, and then in a window of 390 × 844 px
- **THEN** the net result chart is wider in the first, and the labels of its euro axis are equally tall in both, within 1 px
