## MODIFIED Requirements

### Requirement: Adding a document
An owner of a flat SHALL be able to add a document to it with *Lisää dokumentti*, on a page of its own, with:
- the kind, one of *Vuokrasopimus* (`lease`), *Taloyhtiön paperi* (`housing_company`) and *Muu* (`other`), *Muu* by default
- the file, from one button that opens the device's camera or files
- for a housing company paper, its category, optional ("A housing company paper's category")
- the name, required, at most 100 characters, prefilled from the file's name without its extension
- the date, required, today by default

The fields SHALL be in that order, so that what a housing company paper's reading fills in ("Filling in a document from its paper") comes after the file.

For a lease the form SHALL also ask for its tenancy ("A lease's tenancy"). For a *Taloyhtiön paperi* on a flat whose papers can be read, the form SHALL show the switch *Lue tekoälyllä* above the file ("Choosing whether charge invoices are read"). Opened from a tenancy's lease card ("The lease on the tenancy page"), the form SHALL open with *Vuokrasopimus* and that tenancy selected, and SHALL return to that tenancy's page ("The page of another tenancy") when closed. Opened from the entry form's housing charge invoice ("A housing charge invoice on the entry form"), it SHALL open with *Taloyhtiön paperi*, the category *Vastikeilmoitus tai -lasku* and the file chosen there. A kind, category or tenancy in the address that the form doesn't offer SHALL be ignored, leaving the defaults. After saving, the owner SHALL land on the document's details page. A member SHALL NOT be able to add a document; the server SHALL refuse it with the reason `sharing_owner_only`. A flat the user has no access to SHALL be refused as not found.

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

### Requirement: A housing company paper's category
A document of the kind *Taloyhtiön paperi* SHALL have at most one category, from a fixed list: *Vastikeilmoitus tai -lasku* (`charges`), *Tiedote* (`notice`), *Yhtiökokouskutsu* (`meeting_invitation`), *Pöytäkirja* (`minutes`), *Tilinpäätös* (`financial_statement`). A document of another kind SHALL have none; the server SHALL ignore a category sent with one. The add and edit forms SHALL offer the list and *Ei valittu*, which is the default. While the switch *Lue tekoälyllä* is on, no category is chosen and no reading has come, the add form SHALL say that an empty category is filled in from the reading. When the reading comes before the save, it SHALL be filled in on the form ("Filling in a document from its paper"), where the user may change it.

A document saved with its reading SHALL have the category the form had, also none. When a reading is stored with a document already saved ("Saving before a paper's reading has come", "Reading a charge invoice"), a document without a category SHALL get the category the reading gives, if any. A document with a category SHALL keep it, whatever the reading gives. Filling it in SHALL NOT be a change of the flat ("Recording a flat's changes"), as storing the reading isn't.

A document stored before this list existed, with the kind *Tilinpäätös*, *Vastikeilmoitus tai -lasku* or *Pöytäkirja*, SHALL become a housing company paper with that category, its other details unchanged.

#### Scenario: The user chooses the category
- **WHEN** Annika adds `Kevätkokous 2026.pdf` as *Taloyhtiön paperi* with the category *Yhtiökokouskutsu*, without Plus
- **THEN** the details page shows *Yhtiökokouskutsu*, and the documents page lists it under *Yhtiökokouskutsut*

#### Scenario: The reading fills in an empty category
- **WHEN** Annika, who has Plus, adds `Tiedote 6-2026.pdf` as *Taloyhtiön paperi* with *Ei valittu* and the switch on, the reading gives the category *Tiedote*, and she saves
- **THEN** the form shows *Tiedote* before saving, the details page shows *Tiedote*, and the change history has only *Dokumentti lisätty* for it

#### Scenario: The reading doesn't replace the user's category
- **WHEN** Annika adds a paper with the category *Pöytäkirja*, and the reading gives *Tiedote*
- **THEN** the document's category is *Pöytäkirja*

#### Scenario: A category removed on the form stays away
- **WHEN** the reading filled in *Tiedote*, and Annika changes it to *Ei valittu* and saves
- **THEN** the document has no category

#### Scenario: A reading without a category leaves it empty
- **WHEN** the reading of `Valtakirja.pdf`, a housing company paper without a category, gives no category
- **THEN** the documents page lists it under *Taloyhtiön paperit*

#### Scenario: A lease has no category
- **WHEN** an owner sends a lease with the category `minutes` to the server
- **THEN** the lease is stored without a category

#### Scenario: An old kind is a housing company paper
- **WHEN** the flat has the document `Yhtiökokous 2025` stored with the earlier kind *Pöytäkirja*, and the kinds are changed
- **THEN** its details page shows *Taloyhtiön paperi* and *Pöytäkirja*, and the edit form opens with *Taloyhtiön paperi* and *Pöytäkirja*
