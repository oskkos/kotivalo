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
In a window 900 px or wider, every signed-in page except the welcome page SHALL show a navigation column at the left edge, from top to bottom: the logo (opening `/`), New entry (an icon button labelled for screen readers, opening `/transactions/new`), Flats (`/`), Statistics (`/statistics`), Taxes (`/year-summary`) and Account (`/account`), the sections in the bottom bar's order. It SHALL be shown on forms and a flat's subpages too, which keep their close or back button, except a flat's pages with the menu of "A flat's pages in a menu on wide screens" beside them, which have no back button. The current section SHALL be marked as current (`aria-current="page"`): New entry on `/transactions/new`, Taxes on `/year-summary` and a flat's form 7H page, Statistics on `/statistics`, Account on `/account` and `/account/whats-new`, and Flats on every other page.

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

#### Scenario: What is new is under Account
- **WHEN** a signed-in user opens `/account/whats-new` in a window of 1280 × 800 px
- **THEN** the side navigation is shown with Account marked as current, and the page keeps its back button

### Requirement: A flat's pages in a menu on wide screens
In a window 1200 px or wider, a flat's pages SHALL show beside them, between the side navigation and the page, a menu *Asunnon sivut* with a link to the flats list, *Kaikki asunnot*, and links to the flat's pages in this order: *Asunnon tiedot*, *Vuokrasuhde*, *Vuokranmaksut*, *Kirjaukset*, *Tulot ja kulut*, *Vastikkeet*, *Käyttömaksut*, *Dokumentit*, *Omistus ja jakaminen*. It SHALL be shown on those pages and on the pages opened from them that show something without being a form: another tenancy, a month's rent payments, an entry's and a document's details, the charges by month, the usage charges by month and the change history. The item of the page, or of the page it is opened from, SHALL be marked as current (`aria-current="page"`); on the change history none is. The menu SHALL be the same for everyone with access to the flat, and stay in the same place from page to page.

The flat's forms SHALL NOT show the menu, and neither SHALL a page that says the flat, the entry, the tenancy or the document was not found. On a page with the menu the back button in the page's header SHALL NOT be shown. In a narrower window there SHALL be no menu, and the pages keep their back button.

#### Scenario: Moving between a flat's pages with the menu
- **WHEN** Annika opens the entries page of `Kuusikuja 3 B 12` in a window of 1280 × 800 px and selects *Tulot ja kulut* and then *Dokumentit* in the menu
- **THEN** the income and costs page opens with *Tulot ja kulut* marked as current, and then the documents page with *Dokumentit* marked, and the menu is in the same place on each

#### Scenario: A form has no menu of the flat's pages
- **WHEN** Annika opens the form to edit `Kuusikuja 3 B 12` in a window of 1280 × 800 px
- **THEN** the page has no menu *Asunnon sivut*, and the form keeps its close button

#### Scenario: A flat that is not found has no menu
- **WHEN** a signed-in user opens the entries page of a flat they have no access to in a window of 1280 × 800 px
- **THEN** the page says that the flat was not found and has no menu *Asunnon sivut*

#### Scenario: A small laptop window has no menu of the flat's pages
- **WHEN** Annika opens the entries page of `Kuusikuja 3 B 12` in a window of 1024 × 768 px
- **THEN** the page has no menu *Asunnon sivut* and shows its back button

