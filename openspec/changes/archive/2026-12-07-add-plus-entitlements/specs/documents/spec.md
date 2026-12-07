## MODIFIED Requirements

### Requirement: The documents page
Everyone with access to a flat SHALL be able to open its documents page from the *Dokumentit* section of the details page or the menu ("The flat details page"). It SHALL list the documents grouped by kind in the order lease, financial statement, charge notice, minutes, other, under the headings *Vuokrasopimukset*, *Tilinpäätökset*, *Vastikeilmoitukset*, *Pöytäkirjat* and *Muut*, newest first by date within a kind, each with its name, kind, date and file size, opening its details. Kinds without documents SHALL be left out. Filter buttons *Kaikki* and one per kind that has documents SHALL show only that kind. A flat without documents SHALL show an explanation of what documents are for instead.

Owners who can record on the flat ("What a read-only flat allows") SHALL see *Lisää dokumentti*. Owners of a flat that is read-only for them SHALL see the documents with a line that the flat is read-only. Members SHALL see the documents with a note that only owners add and delete them. The storage use SHALL be shown on the account page ("The Kotivalo Plus card on the account page"), not here.

#### Scenario: Documents are grouped by kind, newest first
- **WHEN** the flat has the financial statements `Tilinpäätös 2024` dated `2025-04-30` and `Tilinpäätös 2025` dated `2026-04-28`, and the minutes `Yhtiökokous 2026` dated `2026-05-15`
- **THEN** the page shows *Tilinpäätökset* with `Tilinpäätös 2025` before `Tilinpäätös 2024`, then *Pöytäkirjat* with `Yhtiökokous 2026`, and no other headings

#### Scenario: Filtering by kind
- **WHEN** the page lists financial statements and minutes, and the user selects *Pöytäkirjat*
- **THEN** only `Yhtiökokous 2026` is shown

#### Scenario: A flat without documents
- **WHEN** an owner opens the documents page of a flat without documents
- **THEN** the page explains what documents are for and shows *Lisää dokumentti*

#### Scenario: A member sees the documents but can't add
- **WHEN** Jussi, a member of the flat, opens its documents page
- **THEN** Jussi sees its documents and no *Lisää dokumentti*, and a note that only owners add and delete documents

#### Scenario: An owner of a read-only flat can't add
- **WHEN** the flat is read-only for Annika, an owner, and she opens its documents page
- **THEN** she sees its documents and no *Lisää dokumentti*, and a line that the flat is read-only

#### Scenario: Another user can't open the documents page
- **WHEN** a user without access opens the documents page of `Kuusikuja 3 B 12`
- **THEN** they see that the flat was not found

## REMOVED Requirements

### Requirement: Storage quota for documents
**Reason**: The quota now depends on the plan and on the flat's coverage, and receipts and documents share it. One requirement in `plus` covers both: "Storage quota by plan".
**Migration**: The tests of this requirement move to "Storage quota by plan" with the new limits. The storage use moves from the documents page to the account page's Plus card.
