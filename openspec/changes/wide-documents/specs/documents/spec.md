## MODIFIED Requirements

### Requirement: The documents page
Everyone with access to a flat SHALL be able to open its documents page from the *Dokumentit* section of the details page or the menu ("The flat details page"). It SHALL list the documents in groups, in this order and under these headings:
- *Vuokrasopimukset*
- the housing company papers by category: *Vastikeilmoitukset ja -laskut*, *Tiedotteet*, *Yhtiökokouskutsut*, *Pöytäkirjat*, *Tilinpäätökset*
- the housing company papers without a category: *Taloyhtiön paperit*
- *Muut*

Within a group the documents SHALL be newest first by date, each with its name, its category or, without one, its kind, its date and its file size, opening its details. A document whose name is that word in the viewer's language, ignoring case and surrounding spaces (a lease named `Vuokrasopimus`), SHALL show it only once, as its name; the same rows SHALL be used in the *Dokumentit* section of the details page. Groups without documents SHALL be left out. Filter buttons *Kaikki* and one per group that has documents SHALL show only that group. The choice SHALL be in the URL, `?group=minutes`, and SHALL stay when a document is opened and closed; a group without documents SHALL show them all. A flat without documents SHALL show an explanation of what documents are for instead.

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
- **THEN** only `Yhtiökokous 2026` is shown, and the URL has `group=minutes`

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

## ADDED Requirements

### Requirement: A document beside the documents on wide screens
In a window 1200 px or wider, a document's details ("Document details") SHALL open beside the flat's documents ("The documents page"), at the document's own address, with the document's row marked as current and the chosen group kept. Selecting another row SHALL open that document in the same place. The chosen group SHALL also stay when the document is edited or its reading corrected, but a document saved into another group than the chosen one SHALL open beside all the documents. Choosing a group the open document is not in SHALL show the documents page with that group and no details; any other choice SHALL keep the document open. The details SHALL have a close button, which returns to the documents page. The documents page SHALL show the list alone until a document is chosen, with *Lisää dokumentti* at the top of the page, for those who can add documents, and not at the bottom. In a narrower window the details SHALL be a page of their own, with a back button and without the list.

#### Scenario: Going through the documents one by one
- **WHEN** Annika opens the documents page of a flat with the minutes `Yhtiökokous 2026` and the financial statement `Tilinpäätös 2025` in a window of 1280 × 800 px, selects the minutes and then the financial statement
- **THEN** the details of the minutes open on the right of the list with their row marked as current, then those of the financial statement in the same place, the URL is that of the document, and the page does not scroll sideways

#### Scenario: The chosen group stays when a document opens
- **WHEN** Annika selects *Pöytäkirjat* on that page, opens `Yhtiökokous 2026` and closes it
- **THEN** only the minutes are listed beside the details and after closing them

#### Scenario: Choosing a group the open document is not in
- **WHEN** Annika opens `Yhtiökokous 2026` on that page and selects *Tilinpäätökset* above the list
- **THEN** the documents page lists only `Tilinpäätös 2025` and no details are open

#### Scenario: A document's details on a phone
- **WHEN** Annika opens the address of `Yhtiökokous 2026` in a window of 390 × 844 px
- **THEN** the page shows its details and a back button, and not the list

### Requirement: A document's file on the page on wide screens
In a window 1200 px or wider, a document's details SHALL show the file itself: an image, which opens full screen as in a narrower window, or a PDF in the browser's own viewer inside the page. Beside a PDF there SHALL be a button that opens it in a tab of its own, also for a browser that can't show it inside a page. In a narrower window a PDF SHALL NOT be fetched before the user opens it.

#### Scenario: A PDF document on the page
- **WHEN** Annika opens the details of a PDF document in a window of 1280 × 800 px
- **THEN** the page shows the PDF in a frame of its own, and *Avaa PDF* that opens it in a new tab

#### Scenario: A phone does not fetch the PDF
- **WHEN** Annika opens the details of a PDF document in a window of 390 × 844 px
- **THEN** the page shows *Avaa PDF* and no frame, and the file is not requested
