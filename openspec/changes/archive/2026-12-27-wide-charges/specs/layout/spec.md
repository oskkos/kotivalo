## MODIFIED Requirements

### Requirement: The content column on wide screens
In a window 600 px or wider, each page's content SHALL sit in a column centred in the window on the cream background (a flat's page beside the menu of "A flat's pages in a menu on wide screens" starts at the menu instead), at most:
- 560 px wide for forms (except the entry form that shows its receipt, "The receipt beside the entry form on wide screens"), the account page, sign-in, the welcome page and dialogs
- 720 px wide for a flat's details page and its other pages, except the income and costs page, the entries and entry details pages, a document's details, the pages of a tenancy, the rent payments pages, and the charge and usage charge pages with their months in a window 1200 px or wider, the statistics page in a window narrower than 1200 px, and a flat's form 7H page in a window narrower than 900 px
- 1040 px wide for the flats list, the year summary page and, in a window 900 px or wider, a flat's form 7H page
- 1600 px wide in a window 1200 px or wider for the statistics page ("The statistics page on wide screens"), the entry form that shows its receipt and, together with the menu beside them, for a flat's pages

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
