## MODIFIED Requirements

### Requirement: Adding a document
An owner of a flat SHALL be able to add a document to it with *Lisää dokumentti*, on a page of its own, with:
- the file, from one button that opens the device's camera or files
- the kind, one of *Vuokrasopimus* (`lease`), *Taloyhtiön paperi* (`housing_company`) and *Muu* (`other`), *Muu* by default
- for a housing company paper, its category, optional ("A housing company paper's category")
- the name, required, at most 100 characters, prefilled from the file's name without its extension
- the date, required, today by default

For a lease the form SHALL also ask for its tenancy ("A lease's tenancy"). For a *Taloyhtiön paperi* on a flat whose papers can be read, the form SHALL show the switch *Lue tekoälyllä* ("Choosing whether charge invoices are read"). Opened from a tenancy's lease card ("The lease on the tenancy page"), the form SHALL open with *Vuokrasopimus* and that tenancy selected, and SHALL return to that tenancy's page ("The page of another tenancy") when closed. Opened from the entry form's housing charge invoice ("A housing charge invoice on the entry form"), it SHALL open with *Taloyhtiön paperi*, the category *Vastikeilmoitus tai -lasku* and the file chosen there. A kind, category or tenancy in the address that the form doesn't offer SHALL be ignored, leaving the defaults. After saving, the owner SHALL land on the document's details page. A member SHALL NOT be able to add a document; the server SHALL refuse it with the reason `sharing_owner_only`. A flat the user has no access to SHALL be refused as not found.

#### Scenario: Adding a financial statement
- **WHEN** Annika, the owner of `Kuusikuja 3 B 12`, adds the PDF `tilinpaatos_2025.pdf` of 3 400 000 bytes as *Taloyhtiön paperi* with the category *Tilinpäätös*, named `Tilinpäätös 2025` dated `2026-04-28`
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
Everyone with access to a flat SHALL be able to open its documents page from the *Dokumentit* section of the details page or the menu ("The flat details page"). It SHALL list the documents in groups, in this order and under these headings:
- *Vuokrasopimukset*
- the housing company papers by category: *Vastikeilmoitukset ja -laskut*, *Tiedotteet*, *Yhtiökokouskutsut*, *Pöytäkirjat*, *Tilinpäätökset*
- the housing company papers without a category: *Taloyhtiön paperit*
- *Muut*

Within a group the documents SHALL be newest first by date, each with its name, its category or, without one, its kind, its date and its file size, opening its details. A document whose name is that word in the viewer's language, ignoring case and surrounding spaces (a lease named `Vuokrasopimus`), SHALL show it only once, as its name; the same rows SHALL be used in the *Dokumentit* section of the details page. Groups without documents SHALL be left out. Filter buttons *Kaikki* and one per group that has documents SHALL show only that group. A flat without documents SHALL show an explanation of what documents are for instead.

Owners who can record on the flat ("What a read-only flat allows") SHALL see *Lisää dokumentti*. Owners of a flat that is read-only for them SHALL see the documents with a line that the flat is read-only. Members SHALL see the documents with a note that only owners add and delete them. The storage use SHALL be shown on the account page ("The Kotivalo Plus card on the account page"), not here.

#### Scenario: Documents are grouped by kind, newest first
- **WHEN** the flat has the financial statements `Tilinpäätös 2024` dated `2025-04-30` and `Tilinpäätös 2025` dated `2026-04-28`, and the minutes `Yhtiökokous 2026` dated `2026-05-15`
- **THEN** the page shows *Pöytäkirjat* with `Yhtiökokous 2026`, then *Tilinpäätökset* with `Tilinpäätös 2025` before `Tilinpäätös 2024`, and no other headings

#### Scenario: Charge invoices under their heading
- **WHEN** the flat has the housing company paper `Vastikkeet 2026` with the category *Vastikeilmoitus tai -lasku*
- **THEN** the page lists it under *Vastikeilmoitukset ja -laskut*, with *Vastikeilmoitus tai -lasku*

#### Scenario: A paper without a category
- **WHEN** the flat has the housing company paper `Kokouskutsu 2026` without a category
- **THEN** the page lists it under *Taloyhtiön paperit*, with *Taloyhtiön paperi*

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

### Requirement: Document details
Selecting a document SHALL open its details page with a preview (the image, or a PDF's file type), its name, its kind, for a housing company paper its category when it has one, its date, the file's name and size, who added it and on which day, and for a lease its tenancy, if it has one. Everyone with access SHALL get Download; owners SHALL also get Edit and *Poista dokumentti*. A document that doesn't exist, or one of a flat the user has no access to, SHALL show that the document was not found.

#### Scenario: An owner opens a document
- **WHEN** Annika opens `Tilinpäätös 2025`, a housing company paper with the category *Tilinpäätös*, which Annika added on `2026-05-02`
- **THEN** the page shows `Tilinpäätös 2025`, *Taloyhtiön paperi*, *Tilinpäätös*, `28.4.2026`, `tilinpaatos_2025.pdf`, "Sinä, 2.5.2026", Download, Edit and *Poista dokumentti*

#### Scenario: A member opens a document
- **WHEN** Jussi, a member of the flat, opens `Tilinpäätös 2025`, which Annika added
- **THEN** the page shows "Annika, 2.5.2026" and Download, and no Edit or *Poista dokumentti*

#### Scenario: A deleted document is not found
- **WHEN** a user opens the address of a document that has been deleted
- **THEN** the page shows that the document was not found

### Requirement: Editing a document
An owner SHALL be able to edit a document's kind, its category, its name, its date and, for a lease, its tenancy, with the same rules as adding one. A document that is no longer a housing company paper SHALL lose its category, and one that is no longer a lease its tenancy. The file SHALL NOT be changed; a wrong file is deleted and added again. Editing a document that no longer exists SHALL be refused with the reason `document_not_found`. A member SHALL NOT be able to edit; the server SHALL refuse it with the reason `sharing_owner_only`.

#### Scenario: Renaming a document
- **WHEN** Annika changes the name of `Tilinpäätös 2025` to `Tilinpäätös ja toimintakertomus 2025` and saves
- **THEN** the details page shows the new name, and the file is unchanged

#### Scenario: Changing a lease to another kind removes its tenancy
- **WHEN** Annika changes a lease that names Aino Koski's tenancy to *Muu* and saves
- **THEN** the document is *Muu* and has no tenancy

#### Scenario: Changing a housing company paper to another kind removes its category
- **WHEN** Annika changes `Tilinpäätös 2025` to *Muu* and saves
- **THEN** the document is *Muu*, has no category, and the documents page lists it under *Muut*

#### Scenario: Editing a deleted document is refused
- **WHEN** another owner has deleted a document, and Annika then saves changes to it
- **THEN** it is refused with the reason `document_not_found`

#### Scenario: A member can't edit a document
- **WHEN** Jussi, a member of the flat, sends a change to one of its documents to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

## ADDED Requirements

### Requirement: A housing company paper's category
A document of the kind *Taloyhtiön paperi* SHALL have at most one category, from a fixed list: *Vastikeilmoitus tai -lasku* (`charges`), *Tiedote* (`notice`), *Yhtiökokouskutsu* (`meeting_invitation`), *Pöytäkirja* (`minutes`), *Tilinpäätös* (`financial_statement`). A document of another kind SHALL have none; the server SHALL ignore a category sent with one. The add and edit forms SHALL offer the list and *Ei valittu*, which is the default. When the paper is read with AI, the form SHALL say that an empty category is filled in from the reading.

When a reading is stored ("What a charge invoice reading holds"), a document without a category SHALL get the category the reading gives, if any. A document with a category SHALL keep it, whatever the reading gives. Filling it in SHALL NOT be a change of the flat ("Recording a flat's changes"), as storing the reading isn't.

A document stored before this list existed, with the kind *Tilinpäätös*, *Vastikeilmoitus tai -lasku* or *Pöytäkirja*, SHALL become a housing company paper with that category, its other details unchanged.

#### Scenario: The user chooses the category
- **WHEN** Annika adds `Kevätkokous 2026.pdf` as *Taloyhtiön paperi* with the category *Yhtiökokouskutsu*, without Plus
- **THEN** the details page shows *Yhtiökokouskutsu*, and the documents page lists it under *Yhtiökokouskutsut*

#### Scenario: The reading fills in an empty category
- **WHEN** Annika, who has Plus, adds `Tiedote 6-2026.pdf` as *Taloyhtiön paperi* with *Ei valittu* and the switch on, and the reading gives the category *Tiedote*
- **THEN** the details page shows *Tiedote*, and the change history has only *Dokumentti lisätty* for it

#### Scenario: The reading doesn't replace the user's category
- **WHEN** Annika adds a paper with the category *Pöytäkirja*, and the reading gives *Tiedote*
- **THEN** the document's category is *Pöytäkirja*

#### Scenario: A reading without a category leaves it empty
- **WHEN** the reading of `Valtakirja.pdf`, a housing company paper without a category, gives no category
- **THEN** the documents page lists it under *Taloyhtiön paperit*

#### Scenario: A lease has no category
- **WHEN** an owner sends a lease with the category `minutes` to the server
- **THEN** the lease is stored without a category

#### Scenario: An old kind is a housing company paper
- **WHEN** the flat has the document `Yhtiökokous 2025` stored with the earlier kind *Pöytäkirja*, and the kinds are changed
- **THEN** its details page shows *Taloyhtiön paperi* and *Pöytäkirja*, and the edit form opens with *Taloyhtiön paperi* and *Pöytäkirja*
