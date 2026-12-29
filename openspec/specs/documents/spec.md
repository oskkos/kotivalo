# documents Specification

## Purpose
A flat's documents (lease, financial statement, charge notice, minutes or other): adding them with a file, kind, name and date, a lease naming its tenancy, the documents page by kind, details, viewing and downloading the file after an access check, editing and deleting (owners only), and the current tenancy's lease on the Tenancy page.
## Requirements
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

### Requirement: Document files
A document's file SHALL be a JPEG, PNG or WebP image or a PDF of at most 10 MB, chosen as for receipts ("Attaching a receipt"). Images SHALL be resized in the browser before upload so that their long edge is at most 2000 px; PDFs SHALL be sent as they are. The server SHALL check the type from the file's first bytes and store the file under a generated key. A file of another type SHALL be refused with the reason `document_unsupported_type`, and a file over 10 MB with `document_too_large`; nothing SHALL be stored then.

#### Scenario: A photo is resized before upload
- **WHEN** Annika adds a 4000 × 3000 JPEG photo of a charge notice
- **THEN** the stored file is an image with a long edge of at most 2000 px

#### Scenario: A PDF is stored as it is
- **WHEN** Annika adds a 300 kB PDF
- **THEN** the stored file is that PDF, byte for byte

#### Scenario: A file that isn't an image or a PDF is refused
- **WHEN** an owner sends a document with a text file renamed `sopimus.pdf` to the server
- **THEN** it is refused with the reason `document_unsupported_type`, and neither a document nor a file is stored

#### Scenario: A file over 10 MB is refused
- **WHEN** an owner sends a document with an 11 MB PDF to the server
- **THEN** it is refused with the reason `document_too_large`, and neither a document nor a file is stored

### Requirement: A lease's tenancy
A document of the kind *Vuokrasopimus* SHALL be able to name one tenancy of the same flat. The form SHALL offer the flat's tenancies, the current one first and preselected, then the others newest first, and *Ei vuokrasuhdetta*. A document of another kind SHALL have no tenancy; changing a lease to another kind SHALL remove its tenancy. A tenancy of another flat, or one that doesn't exist, SHALL be refused with the reason `tenancy_not_found`. When the lease's tenancy is removed ("Removing a tenancy added by mistake"), the document SHALL stay with the flat without a tenancy.

#### Scenario: A lease names its tenancy
- **WHEN** `Aino Koski` rents `Kuusikuja 3 B 12` from `2025-03-01`, and Annika adds `vuokrasopimus_aino.pdf` as *Vuokrasopimus*
- **THEN** the form preselects Aino Koski's tenancy, and the document's details page shows "Vuokrasuhde: Aino Koski"

#### Scenario: Another flat's tenancy is refused
- **WHEN** an owner sends a lease for `Kuusikuja 3 B 12` naming a tenancy of `Koivupolku 7 A 4`
- **THEN** it is refused with the reason `tenancy_not_found`, and nothing is stored

#### Scenario: A lease stays when its tenancy is removed
- **WHEN** `Mikko Lehtinen`'s tenancy starts on `2027-01-01`, it has a lease document, and Annika removes the tenancy on `2026-11-25`
- **THEN** the lease is still on the documents page, without a tenancy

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

### Requirement: Viewing and downloading a document
Everyone with access to a flat SHALL be able to open and download its documents' files. A file SHALL be served by the app only after checking that the user has access to the document's flat, inline for viewing and as an attachment for downloading, under the file name it was uploaded with. An image SHALL open full screen from the details page; a PDF SHALL open in the browser's own viewer. A user without access, or a visitor who is not signed in, SHALL get a not-found response.

#### Scenario: A member downloads a document
- **WHEN** Jussi, a member of the flat, selects Download on `Tilinpäätös 2025`
- **THEN** Jussi gets the file as an attachment named `tilinpaatos_2025.pdf`

#### Scenario: A user without access can't open a document's file
- **WHEN** a signed-in user with no access to the flat requests the address of one of its documents' files
- **THEN** the response is 404 and contains no file

#### Scenario: Opening an image document full screen
- **WHEN** a user selects the image preview on the details page of `Vastikkeet 2026`
- **THEN** the image opens full screen, with Close and Download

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

### Requirement: Deleting a document
An owner SHALL be able to delete a document with *Poista dokumentti* on its details page, after a confirmation that names it and says that it is deleted for everyone with access to the flat and can't be undone. Deleting SHALL remove the document, then its file from storage; a file that can't be deleted SHALL be logged and SHALL NOT fail the deletion. Afterwards the owner SHALL land on the documents page. A member SHALL NOT be able to delete; the server SHALL refuse it with the reason `sharing_owner_only`.

#### Scenario: Deleting a document and its file
- **WHEN** Annika deletes `Tilinpäätös 2025` and confirms
- **THEN** Annika lands on the documents page without `Tilinpäätös 2025`, and its file is no longer in storage

#### Scenario: Cancelling keeps the document
- **WHEN** Annika selects *Poista dokumentti* and then Cancel
- **THEN** the details page stays open and the document is unchanged

#### Scenario: A member can't delete a document
- **WHEN** Jussi, a member of the flat, sends deleting one of its documents to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: The lease on the tenancy page
The Tenancy page SHALL show, below the *Vakuus* card of the current tenancy, a *Vuokrasopimus* card listing the leases naming that tenancy ("A lease's tenancy"), newest first by date, each with its name, date and file type, opening its details page ("Document details"). Another tenancy's own page ("The page of another tenancy") SHALL show the same card with the leases naming that tenancy. Without one, the card SHALL say that the signed lease can be kept with the flat's documents. Owners SHALL see *Lisää vuokrasopimus*, opening the add document form with *Vuokrasopimus* and the tenancy selected ("Adding a document"). Members SHALL see the leases without the button.

#### Scenario: The current tenancy's lease
- **WHEN** `vuokrasopimus_aino.pdf`, named `Vuokrasopimus Aino K.` and dated `2025-02-12`, is a lease naming `Aino Koski`'s tenancy, and Annika opens the Tenancy page
- **THEN** the *Vuokrasopimus* card shows `Vuokrasopimus Aino K.`, `12.2.2025` and PDF, and selecting it opens the document's details page

#### Scenario: Adding the lease from the tenancy page
- **WHEN** `Aino Koski`'s tenancy has no lease, and Annika selects *Lisää vuokrasopimus* on the Tenancy page
- **THEN** the add document form opens with *Vuokrasopimus* and `Aino Koski`'s tenancy selected

#### Scenario: A lease of another tenancy isn't on the card
- **WHEN** the flat's only lease names `Pekka Virtanen`'s ended tenancy
- **THEN** the *Vuokrasopimus* card of `Aino Koski`'s tenancy lists no lease

#### Scenario: A member sees the lease but can't add one
- **WHEN** Jussi, a member of the flat, opens the Tenancy page
- **THEN** he sees `Vuokrasopimus Aino K.`, without *Lisää vuokrasopimus*

#### Scenario: The lease of an ended tenancy
- **WHEN** `Vuokrasopimus Pekka V.` is a lease naming `Pekka Virtanen`'s ended tenancy, and Annika opens its own page
- **THEN** the *Vuokrasopimus* card shows `Vuokrasopimus Pekka V.`, and *Lisää vuokrasopimus* opens the form with `Pekka Virtanen`'s tenancy selected

### Requirement: A note on personal identity codes in documents
The add and edit document forms SHALL say that documents are visible to everyone with access to the flat, and that a document about a tenant is worth storing only if it is needed. When the kind is _Vuokrasopimus_, the form SHALL add, as a warning, that a lease usually holds the tenant's personal identity code. The note SHALL NOT block saving.

#### Scenario: The general note on the add form
- **WHEN** Annika opens the add document form of `Kuusikuja 3 B 12` with the kind _Muu_
- **THEN** the form says that documents are visible to everyone with access to the flat, without the warning about personal identity codes

#### Scenario: A lease warns about the personal identity code
- **WHEN** Annika chooses the kind _Vuokrasopimus_ on the add or edit document form
- **THEN** the form warns that a lease usually holds the tenant's personal identity code, and saving the lease still succeeds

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

### Requirement: A read paper beside its file on wide screens
In a window 1200 px or wider, the details of a housing company paper whose reading is shown on its card (charge-invoice-reading, "The charge invoice card") SHALL be shown without the list of documents: the file on the left, and on the right the reading, the document's facts and its actions. The close button SHALL return to the documents page. In a narrower window the details SHALL be as for any document.

#### Scenario: Checking a charge invoice against its file
- **WHEN** Annika opens a read charge invoice in a window of 1280 × 800 px
- **THEN** the file is on the left and the card with the reading on the right, the list of documents is not shown, and the page does not scroll sideways

#### Scenario: Closing a read paper
- **WHEN** Annika closes that document
- **THEN** the documents page opens with the list

### Requirement: Attaching the lease on the new tenant form
The new tenant form ("Adding a tenant") SHALL end with an optional section *Vuokrasopimus*. It SHALL hold:
- a note that the signed lease is stored with the flat's documents as this tenancy's lease
- the warning that a lease usually holds the tenant's personal identity code ("A note on personal identity codes in documents")
- the file button of "Document files"

The section SHALL be shown only while the form's *Onko sopimus tehty?* is *On tehty*: with *Ei vielä* there is no signed lease yet, and a file chosen before switching to *Ei vielä* SHALL NOT be stored. The lease of a contract not made is attached when the contract is marked made ("Marking a tenancy's contract made"). The form for correcting a tenancy ("Correcting a tenancy") SHALL NOT have the section.

With a file chosen, saving SHALL first store the tenancy as without one. It SHALL then store the lease as a document of the kind *Vuokrasopimus* naming the new tenancy ("A lease's tenancy"), named *Vuokrasopimus* followed by the tenant's name, cut to 100 characters, and dated on the day the contract was made. The file SHALL be prepared and checked as in "Document files". A file the browser can't use SHALL be shown under the field with its reason, and nothing SHALL be stored. Whoever may add the tenant SHALL be able to attach the lease.

When the tenancy is stored but the lease isn't, for example because the storage quota is full, the server refuses the file or the connection fails, the tenancy SHALL stay. The Tenancy page, where saving lands, SHALL then show at its top that the tenant was added but the lease wasn't, with the reason, and that the lease can be added from the *Vuokrasopimus* card ("The lease on the tenancy page"). The notice SHALL be shown only on arriving from saving the form: not when the page is reloaded, returned to or opened otherwise. Nothing about it SHALL be stored.

#### Scenario: Attaching the lease to a new tenant
- **WHEN** Annika adds `Aino Koski` to `Kuusikuja 3 B 12`, contract made `12.2.2025`, starting `1.3.2025`, chooses `vuokrasopimus_aino.pdf` in *Vuokrasopimus* and saves
- **THEN** the Tenancy page's *Vuokrasopimus* card shows `Vuokrasopimus Aino Koski`, `12.2.2025` and PDF, and the documents page lists it under *Vuokrasopimukset*

#### Scenario: A new tenant without a lease
- **WHEN** Annika adds `Aino Koski` without choosing a file in *Vuokrasopimus*
- **THEN** the Tenancy page shows `Aino Koski`, its *Vuokrasopimus* card says that the signed lease can be kept with the flat's documents, and the flat has no document

#### Scenario: The lease section warns about the personal identity code
- **WHEN** Annika opens the new tenant form
- **THEN** its *Vuokrasopimus* section warns that a lease usually holds the tenant's personal identity code

#### Scenario: A file that can't be used stops the save
- **WHEN** Annika chooses `sopimus.docx` in *Vuokrasopimus* and saves
- **THEN** the field says that the document must be a JPEG, PNG or WebP image or a PDF, and neither a tenancy nor a document is stored

#### Scenario: The tenancy stays when the lease isn't stored
- **WHEN** Annika's storage quota is full, and she adds `Aino Koski` with `vuokrasopimus_aino.pdf` in *Vuokrasopimus*
- **THEN** the Tenancy page shows `Aino Koski`, and at its top that the lease wasn't saved because the storage is full, and the *Vuokrasopimus* card lists no lease

#### Scenario: The notice of a lease not saved is shown once
- **WHEN** the Tenancy page has shown that the lease wasn't saved, and Annika reloads it
- **THEN** the page shows `Aino Koski` without the notice

#### Scenario: The lease's name is cut to 100 characters
- **WHEN** the tenant's name is 95 characters long
- **THEN** the lease's name is its first 100 characters: *Vuokrasopimus*, a space and the first 86 characters of the name

#### Scenario: No lease section for a contract not made
- **WHEN** Annika chooses *Ei vielä* in the new tenant form
- **THEN** the form has no *Vuokrasopimus* section

#### Scenario: A lease chosen before Ei vielä is not stored
- **WHEN** Annika chooses `vuokrasopimus_sara.pdf` in *Vuokrasopimus*, then chooses *Ei vielä* and saves `Sara Niemi`
- **THEN** the tenancy is stored with its contract not made, and the flat has no document

#### Scenario: Correcting a tenancy has no lease section
- **WHEN** Annika opens *Muokkaa* on `Aino Koski`'s tenancy
- **THEN** the form has no *Vuokrasopimus* section

