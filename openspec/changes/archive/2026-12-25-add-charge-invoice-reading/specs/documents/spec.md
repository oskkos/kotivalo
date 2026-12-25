## MODIFIED Requirements

### Requirement: Adding a document
An owner of a flat SHALL be able to add a document to it with *Lisää dokumentti*, on a page of its own, with:
- the file, from one button that opens the device's camera or files
- the kind, one of *Vuokrasopimus* (`lease`), *Tilinpäätös* (`financial_statement`), *Vastikeilmoitus tai -lasku* (`charge_notice`), *Pöytäkirja* (`minutes`) and *Muu* (`other`), *Muu* by default
- the name, required, at most 100 characters, prefilled from the file's name without its extension
- the date, required, today by default

For a lease the form SHALL also ask for its tenancy ("A lease's tenancy"). For a *Vastikeilmoitus tai -lasku* on a flat whose charges can be read, the form SHALL show the switch *Lue vastikkeet tekoälyllä* ("Choosing whether charge invoices are read"). Opened from a tenancy's lease card ("The lease on the tenancy page"), the form SHALL open with *Vuokrasopimus* and that tenancy selected, and SHALL return to that tenancy's page ("The page of another tenancy") when closed. Opened from the entry form's housing charge invoice ("A housing charge invoice on the entry form"), it SHALL open with *Vastikeilmoitus tai -lasku* and the file chosen there. A kind or tenancy in the address that the flat doesn't have SHALL be ignored, leaving the defaults. After saving, the owner SHALL land on the document's details page. A member SHALL NOT be able to add a document; the server SHALL refuse it with the reason `sharing_owner_only`. A flat the user has no access to SHALL be refused as not found.

#### Scenario: Adding a financial statement
- **WHEN** Annika, the owner of `Kuusikuja 3 B 12`, adds the PDF `tilinpaatos_2025.pdf` of 3 400 000 bytes as *Tilinpäätös* named `Tilinpäätös 2025` dated `2026-04-28`
- **THEN** the document's details page shows `Tilinpäätös 2025`, *Tilinpäätös*, `28.4.2026` and `tilinpaatos_2025.pdf`, and the documents page lists it under *Tilinpäätökset*

#### Scenario: The name is suggested from the file
- **WHEN** Annika chooses the file `Vastikkeet 2026.jpg` on the add page
- **THEN** the name field says `Vastikkeet 2026`, the kind is *Muu* and the date is today

#### Scenario: A document needs a name
- **WHEN** Annika empties the name and saves
- **THEN** the name field says that a name is needed, and nothing is stored

#### Scenario: Another flat's tenancy in the address is ignored
- **WHEN** Annika opens the add page of `Kuusikuja 3 B 12` with the kind `lease` and a tenancy of `Koivupolku 7 A 4` in the address
- **THEN** the form shows *Vuokrasopimus* with the flat's current tenancy preselected

#### Scenario: A member can't add a document
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, sends a new document for it to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and neither a document nor a file is stored

### Requirement: The documents page
Everyone with access to a flat SHALL be able to open its documents page from the *Dokumentit* section of the details page or the menu ("The flat details page"). It SHALL list the documents grouped by kind in the order lease, financial statement, charge notice, minutes, other, under the headings *Vuokrasopimukset*, *Tilinpäätökset*, *Vastikeilmoitukset ja -laskut*, *Pöytäkirjat* and *Muut*, newest first by date within a kind, each with its name, kind, date and file size, opening its details. A document whose name is its kind's name in the viewer's language, ignoring case and surrounding spaces (a lease named `Vuokrasopimus`), SHALL show the kind only once, as its name; the same rows SHALL be used in the *Dokumentit* section of the details page. Kinds without documents SHALL be left out. Filter buttons *Kaikki* and one per kind that has documents SHALL show only that kind. A flat without documents SHALL show an explanation of what documents are for instead.

Owners who can record on the flat ("What a read-only flat allows") SHALL see *Lisää dokumentti*. Owners of a flat that is read-only for them SHALL see the documents with a line that the flat is read-only. Members SHALL see the documents with a note that only owners add and delete them. The storage use SHALL be shown on the account page ("The Kotivalo Plus card on the account page"), not here.

#### Scenario: Documents are grouped by kind, newest first
- **WHEN** the flat has the financial statements `Tilinpäätös 2024` dated `2025-04-30` and `Tilinpäätös 2025` dated `2026-04-28`, and the minutes `Yhtiökokous 2026` dated `2026-05-15`
- **THEN** the page shows *Tilinpäätökset* with `Tilinpäätös 2025` before `Tilinpäätös 2024`, then *Pöytäkirjat* with `Yhtiökokous 2026`, and no other headings

#### Scenario: Charge invoices under their heading
- **WHEN** the flat has the charge invoice `Vastikkeet 2026` of the kind `charge_notice`
- **THEN** the page lists it under *Vastikeilmoitukset ja -laskut*, with the kind *Vastikeilmoitus tai -lasku*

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

#### Scenario: A document named as its kind
- **WHEN** the flat has the lease `Vuokrasopimus` dated `2025-03-01` and the lease `Vuokrasopimus Aino Koski` dated `2025-02-20`
- **THEN** the row of `Vuokrasopimus` shows its name, `1.3.2025` and its file size without the kind, and the row of `Vuokrasopimus Aino Koski` shows the kind *Vuokrasopimus*
