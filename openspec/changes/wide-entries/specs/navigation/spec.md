## ADDED Requirements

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
