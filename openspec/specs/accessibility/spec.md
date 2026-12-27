# accessibility Specification

## Purpose
Automated accessibility checks: the main pages, forms and dialogs are scanned with axe in Playwright, in the light and the dark scheme, with the data they show in use. Serious and critical findings fail the test; moderate and minor ones are attached to its report to be fixed later. Contrast of the theme's colour pairs is in appearance.
## Requirements
### Requirement: Automated accessibility check of the pages
The main pages, forms and dialogs SHALL have no serious or critical violations of axe's default rules (WCAG 2.x A and AA, and axe's best practices), in the light and in the dark scheme. Each page SHALL be scanned once it has loaded and hydrated, with the data it shows when in use (a flat, a tenancy, an entry, a payment). The check runs in Playwright with the other end-to-end tests, at the phone size 390 × 844.

#### Scenario: The signed-out pages pass axe
- **WHEN** the sign-in page's email step and code step, the name step after a first sign-in (`/welcome`) and the offline page (`/offline`) are scanned in both schemes
- **THEN** none has a serious or critical violation

#### Scenario: The flats pages pass axe
- **WHEN** the empty flats list, the flats list with a flat (Kuusikuja 3 B 12, 2 rooms, 48,5 m²), the new flat form, the flat details page, the edit form, the sharing page and the archive dialog are scanned in both schemes
- **THEN** none has a serious or critical violation

#### Scenario: The tenancy pages pass axe
- **WHEN** the Tenancy page with a running tenancy (rent 890 €, starting 2026-01-01), the new tenant form, the end form, an ended tenancy's own page, a tenant fee form, the rent change form, an ended tenancy's deposit return form and the record payment dialog of a month are scanned in both schemes
- **THEN** none has a serious or critical violation

#### Scenario: The money pages pass axe
- **WHEN** the entries list with an expense, the new entry form, an entry's details, the rent payments page, a month's payments page, the charge amounts page, the charges by month page, the usage charges page, the new usage charge form, the documents page and the new document form are scanned in both schemes
- **THEN** none has a serious or critical violation

#### Scenario: The tax and account pages pass axe
- **WHEN** the year summary page, its _Kenen luvut_ sheet opened, a flat's form 7H page, the tax help page with an answer and a ready question opened, the same page without Plus, and the account page are scanned in both schemes
- **THEN** none has a serious or critical violation

#### Scenario: The statistics page passes axe
- **WHEN** the statistics page with the figures of a flat, its three tables opened, in the monthly and the yearly view, and its introduction without Plus are scanned in both schemes
- **THEN** none has a serious or critical violation

### Requirement: Which axe findings fail the check
A violation with the impact `serious` or `critical` SHALL fail the check and name the rule, the page and the elements. A violation with the impact `moderate` or `minor` SHALL NOT fail it; it SHALL be attached to the test's report with the rule, the page and the elements, so it can be fixed later.

#### Scenario: An unnamed button fails the check
- **WHEN** a page with a `<button>` that has no text and no label (axe rule `button-name`, critical) is scanned
- **THEN** the check fails and names `button-name`

#### Scenario: A skipped heading level is only reported
- **WHEN** a page whose only finding is an `h1` followed by an `h3` (axe rule `heading-order`, moderate) is scanned
- **THEN** the check passes and the test's report has an attachment that names `heading-order`

