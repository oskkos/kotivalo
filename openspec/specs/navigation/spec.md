# navigation Specification

## Purpose
Moving between the main sections: the bottom navigation bar below 900 px on the flats list, the statistics page, the year summary and the account page (Flats, Statistics, New entry, Taxes and Account), and the side navigation from 900 px on every signed-in page but the welcome page.
## Requirements
### Requirement: The bottom navigation bar
In a window narrower than 900 px, the flats list `/`, the statistics page `/statistics`, the year summary page `/year-summary` and the account page `/account` SHALL show a bottom navigation bar with five items: Flats (`/`), Statistics (`/statistics`), New entry (an icon button labelled for screen readers, opening `/transactions/new`), Taxes (`/year-summary`) and Account (`/account`). The item of the current page SHALL be marked as current (`aria-current="page"`). Other pages (forms, a flat's subpages, a flat's form 7H page, sign-in and the welcome page) SHALL NOT show the bar; they keep their close or back button. From 600 px the bar's items SHALL be centred within the form column width ("The content column on wide screens"). In a window 900 px or wider the bar SHALL NOT be shown; the side navigation takes its place ("The side navigation on wide screens").

#### Scenario: Moving between the flats list and the account page
- **WHEN** a signed-in user on `/` selects Account in the bottom bar, and then Flats
- **THEN** `/account` opens with Account marked as current, and then `/` opens with Flats marked as current

#### Scenario: The bottom bar opens a new entry
- **WHEN** a signed-in user on `/` selects New entry in the bottom bar
- **THEN** `/transactions/new` opens

#### Scenario: The bottom bar opens the year summary
- **WHEN** a signed-in user on `/` selects Taxes in the bottom bar
- **THEN** `/year-summary` opens with Taxes marked as current

#### Scenario: The bottom bar opens the statistics
- **WHEN** a signed-in user on `/` selects Statistics in the bottom bar
- **THEN** `/statistics` opens with Statistics marked as current

#### Scenario: Forms don't show the bottom bar
- **WHEN** a signed-in user opens the new flat form `/properties/new`
- **THEN** the page has no bottom navigation bar

#### Scenario: A laptop window has no bottom bar
- **WHEN** a signed-in user opens `/` in a window of 1280 × 800 px
- **THEN** the page has no bottom navigation bar, and the side navigation is shown

### Requirement: The side navigation on wide screens
In a window 900 px or wider, every signed-in page except the welcome page SHALL show a navigation column at the left edge, from top to bottom: the logo (opening `/`), New entry (an icon button labelled for screen readers, opening `/transactions/new`), Flats (`/`), Statistics (`/statistics`), Taxes (`/year-summary`) and Account (`/account`), the sections in the bottom bar's order. It SHALL be shown on forms and a flat's subpages too, which keep their close or back button. The current section SHALL be marked as current (`aria-current="page"`): New entry on `/transactions/new`, Taxes on `/year-summary` and a flat's form 7H page, Statistics on `/statistics`, Account on `/account`, and Flats on every other page.

#### Scenario: The side navigation on the flats list
- **WHEN** a signed-in user opens `/` in a window of 1280 × 800 px and selects Account in the side navigation
- **THEN** `/account` opens with Account marked as current in the side navigation

#### Scenario: The side navigation in the bottom bar's order
- **WHEN** a signed-in user opens `/` in a window of 1280 × 800 px
- **THEN** the side navigation's links are, from top to bottom, Flats, Statistics, Taxes and Account

#### Scenario: The side navigation on a form
- **WHEN** a signed-in user opens the new flat form `/properties/new` in a window of 1280 × 800 px
- **THEN** the side navigation is shown with Flats marked as current, and the form keeps its close button

#### Scenario: The side navigation opens a new entry
- **WHEN** a signed-in user on the details page of `Kuusikuja 3 B 12` selects New entry in the side navigation in a window of 1280 × 800 px
- **THEN** `/transactions/new` opens with New entry marked as current

#### Scenario: A flat's form 7H page is under Taxes
- **WHEN** a signed-in user with a share in `Kuusikuja 3 B 12` opens its form 7H page `/year-summary/<id>` in a window of 1280 × 800 px
- **THEN** the side navigation is shown with Taxes marked as current, and the page keeps its back button

#### Scenario: The side navigation opens the statistics
- **WHEN** a signed-in user on `/` selects Statistics in the side navigation in a window of 1280 × 800 px
- **THEN** `/statistics` opens with Statistics marked as current in the side navigation

#### Scenario: A tablet window has no side navigation
- **WHEN** a signed-in user opens `/` in a window of 820 × 1180 px
- **THEN** the page shows the bottom navigation bar and no side navigation

#### Scenario: The welcome page has no side navigation
- **WHEN** a newly signed-in user without a display name lands on the welcome page in a window of 1280 × 800 px
- **THEN** the page has no side navigation

