## ADDED Requirements

### Requirement: Filling in a document from its paper
On the add document form of a flat whose papers can be read ("Charge invoice reading comes with Kotivalo Plus"), while the kind is *Taloyhtiön paperi* and the switch *Lue tekoälyllä* is on, choosing a file SHALL start reading it, after an image has been resized. A file brought along from the entry form ("A housing charge invoice on the entry form") SHALL be read when the form opens.

Changing the kind SHALL never start a reading. When the kind becomes *Taloyhtiön paperi* with a file already chosen that hasn't been read, the form SHALL show the button *Lue tekoälyllä* by the file, and only the button, or turning the switch on, SHALL start the reading. The button SHALL be shown also after a reading that failed.

While the file is read:
- the form SHALL say that the document is being read, and show it with a light sweeping over the chosen file
- the name, the date and the category SHALL glow, except those the reading won't fill in
- when the device asks for reduced motion, the light and the glow SHALL NOT move
- the form SHALL stay usable, and saving SHALL NOT wait for the reading ("Saving before a paper's reading has come")

When the reading comes, the form SHALL fill in the name and the date where the user hasn't changed them since the form opened, and the category only when none is chosen ("What a housing company paper fills in"). A name suggested from the file's name is not the user's change. Each filled field SHALL be marked *Dokumentista* until the user changes it. The form SHALL say that the details were filled in from the document and are to be checked, and that what was read of the charges is shown on the document's page after saving. A field the reading leaves empty SHALL keep its value.

Replacing or removing the file SHALL drop its reading, and the fields it filled in that the user hasn't changed SHALL return to what they are without a reading: the name to the new file's name, or empty without a file, the date to today and the category to none.

Changing the kind from *Taloyhtiön paperi* SHALL remove the marks and the category; the name and the date SHALL keep their values, and the reading SHALL NOT be stored. While the file stays the same, the form SHALL remember its reading, also one that comes meanwhile: changing the kind back SHALL fill in and mark the fields again without a new reading.

#### Scenario: A paper fills in the document
- **WHEN** Annika, who has Plus, opens the add document page of `Koivupolku 7 A 4` on 2026-12-28, chooses *Taloyhtiön paperi* and the PDF `529605414308779.pdf`, an invoice dated 1.7.2026 of the charges from 7/2026 to 6/2027
- **THEN** the name is `Vastikelasku 7/2026–6/2027`, the date `1.7.2026` and the category *Vastikeilmoitus tai -lasku*, each marked *Dokumentista*, and the form says that the details are to be checked

#### Scenario: A field the user changed is kept
- **WHEN** Annika types the name `Uudet vastikkeet` and chooses *Pöytäkirja* before the reading comes, and it gives another name, a date and the category *Tiedote*
- **THEN** the name and the category stay as she set them without the mark, and the date is filled in

#### Scenario: Changing a field filled in from the paper removes its mark
- **WHEN** the name was filled in as `Vastikelasku 7/2026–6/2027` and Annika changes it to `Vastikkeet 2026`
- **THEN** the name has no *Dokumentista* mark, and the date and the category keep theirs

#### Scenario: A file chosen before the kind waits for the button
- **WHEN** Annika chooses `vuokrasopimus.pdf` with the kind *Muu* and then selects *Taloyhtiön paperi*
- **THEN** nothing is sent for reading, and the form shows *Lue tekoälyllä* by the file, which reads it when selected

#### Scenario: A replaced paper's reading is dropped
- **WHEN** a paper's reading filled in the name, the date and the category, and Annika replaces the file with `Kutsu.pdf`, whose reading gives a name and no date or category
- **THEN** the name is the second reading's, the date is today without the mark, and no category is chosen

#### Scenario: Changing the kind and back reads once
- **WHEN** a paper's reading has filled in the form, and Annika changes the kind to *Muu* and back to *Taloyhtiön paperi*
- **THEN** with *Muu* the name and the date keep their values without marks, and after changing back the three fields are filled in and marked, with one reading counted

#### Scenario: A document saved as another kind has no reading
- **WHEN** a paper's reading has filled in the form, and Annika changes the kind to *Muu* and saves
- **THEN** the document has the name and the date from the reading, and no reading is stored

### Requirement: What a housing company paper fills in
The reading SHALL give a document's name, date and category for the form ("Filling in a document from its paper"):
- **The name:** what the paper is and the time or the matter it is about, in the paper's own language, such as `Vastikelasku 7/2026–6/2027`, `Yhtiökokouskutsu 14.5.2027` or `Tilinpäätös 2026`. It SHALL be asked for in at most 60 characters, without people's names, invoice or reference numbers, the flat's number or the housing company's name.
- **The date:** the paper's own printed date: an invoice's date, the date of a letter, a notice or an invitation, or the day financial statements were signed. Without one, the day of the meeting for minutes or a notice of a meeting that was held, and the last day of the financial year for financial statements. Otherwise none. A due date, the first day of a charge, the day of a coming event and the day until which a paper is to be kept SHALL NOT be asked for as the date.
- **The category:** as "What a charge invoice reading holds" says.

A value that fails its check SHALL be left empty without an error:
- a name that is empty or over 100 characters after trimming
- a date that is not a valid date, or that is more than a year after today

The name and the date SHALL NOT be stored with the reading, only as the document's own when it is saved. A paper read from its card ("Reading a charge invoice") SHALL keep its name and date.

#### Scenario: Minutes are dated by the meeting
- **WHEN** Annika chooses the minutes of a meeting held on 21.4.2026 that print no other date
- **THEN** the date is filled in as `21.4.2026`

#### Scenario: A paper's own date comes before the meeting's
- **WHEN** the reading of a notice gives its own date `2025-12-17` and the meeting's day `2025-12-16`
- **THEN** the suggested date is `2025-12-17`

#### Scenario: A statement without a signing date is dated by its financial year
- **WHEN** the reading of a financial statement gives no own date and the last day of the financial year `2024-12-31`
- **THEN** the suggested date is `2024-12-31`

#### Scenario: A paper without a date keeps today
- **WHEN** on 2026-12-28 Annika chooses a notice whose reading gives a name and neither date
- **THEN** the name is filled in, and the date stays `28.12.2026` without the mark

#### Scenario: A date over a year ahead is left out
- **WHEN** on 2026-12-28 a reading gives the date `2027-12-28`, and another `2027-12-29`
- **THEN** the first is suggested and the second is left empty

#### Scenario: A name that is too long is left out
- **WHEN** a reading gives a name of 101 characters
- **THEN** no name is suggested, and the form keeps the file's name

#### Scenario: A paper read from its card keeps its name
- **WHEN** Annika opens `Liite 1` dated `2026-06-02`, which has no reading, and selects *Lue tekoälyllä*
- **THEN** the paper is read, and its name is still `Liite 1` and its date `2.6.2026`

### Requirement: Saving before a paper's reading has come
Saving a document whose file is being read SHALL store it at once and open its details page, where the card SHALL say that the document is being read. When the reading comes, the browser SHALL send it to be stored with the document, also when the user has gone on to another page of the app, and the card SHALL then show it.

A reading that comes after the save SHALL fill in the category only when the document has none ("A housing company paper's category"). It SHALL NOT change the document's name or date. When it fails, the card SHALL say so as "When a charge invoice can't be read" says.

A reading in progress is lost when the page is closed or reloaded. The document SHALL stay without a reading, and the card SHALL offer *Lue tekoälyllä*, which counts the allowance again.

#### Scenario: Saving while the paper is read
- **WHEN** Annika chooses the PDF `Liite 1.pdf` as *Taloyhtiön paperi* and saves before its reading comes
- **THEN** the details page of `Liite 1` opens and says that the document is being read, and then the card shows the reading, the category is the reading's, and the name is still `Liite 1`

#### Scenario: Leaving the page while the paper is read
- **WHEN** Annika saves before the reading comes and opens the documents page, and the reading comes there
- **THEN** the reading is stored with the document, and its card shows it, with one reading counted

#### Scenario: Reloading while the paper is read
- **WHEN** Annika saves before the reading comes and reloads the details page
- **THEN** the document has no reading, and the card offers *Lue tekoälyllä*

### Requirement: A reading is stored with the file it was made from
The server SHALL NOT store anything of a paper read before its document is saved, except the pages counted. It SHALL give the reading to the browser sealed, so that the server can tell that it made the reading itself, for whom, for which flat and from which file.

The server SHALL store a reading sent with a new document, or sent after it, only when all of these hold:
- the seal is the server's own and at most 24 hours old
- it was made for the same user and the same flat
- the document's stored file is byte for byte the file that was read
- the document is a *Taloyhtiön paperi* of the flat without a reading, and the user may record on the flat

Otherwise it SHALL store no reading and log `charge_invoice.reading_refused` at `warn` with the reason and no value read from the file. A new document SHALL be saved all the same. Storing a reading SHALL NOT send anything to the provider or count the allowance.

**No Playwright test:** the browser never sends a reading that fails these checks; Workers tests send them, and the browser tests of "Filling in a document from its paper" and "Saving before a paper's reading has come" store readings that pass.

#### Scenario: A reading is stored with its new document
- **WHEN** Annika sends a new *Taloyhtiön paperi* with the file that was read and its sealed reading
- **THEN** the document and its reading are stored, nothing is sent to the provider, and her allowance is not counted again

#### Scenario: A reading of another file is refused
- **WHEN** Annika sends a new document with a sealed reading that was made from another file
- **THEN** the document is saved without a reading, and `charge_invoice.reading_refused` is logged at `warn`

#### Scenario: A changed reading is refused
- **WHEN** a sealed reading's amount is changed from 22800 to 12800 cents before it is sent with the document
- **THEN** the document is saved without a reading

#### Scenario: Another user's or another flat's reading is refused
- **WHEN** Jussi, a co-owner of `Kuusikuja 3 B 12`, sends a document there with a reading sealed for Annika, and Annika sends one sealed for `Koivupolku 7 A 4`
- **THEN** both documents are saved without a reading

#### Scenario: A reading over a day old is refused
- **WHEN** a paper was read at 08:00 on 2026-12-28 and its document is saved at 08:01 on 2026-12-29
- **THEN** the document is saved without a reading

#### Scenario: A lease never gets a reading
- **WHEN** Annika sends a new lease with the sealed reading of its own file
- **THEN** the lease is saved without a reading

#### Scenario: A member without recording rights can't attach a reading
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, sends a sealed reading for one of its documents
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

#### Scenario: The first stored reading stays
- **WHEN** a document already has a reading and another sealed reading of its file is sent for it
- **THEN** the stored reading stays as it is

## MODIFIED Requirements

### Requirement: Reading a charge invoice
A document of the kind *Taloyhtiön paperi* (`housing_company`, "Adding a document"), whatever its category, SHALL be read with AI:
- when its file is chosen on the add document form, before it is saved ("Filling in a document from its paper"); the reading is stored with the document on saving ("A reading is stored with the file it was made from")
- from the button *Lue tekoälyllä* on the card ("The charge invoice card") of a document that has no reading, such as one added earlier, added with the switch off, or one whose reading failed

Opening the details page SHALL NOT start a reading by itself.

A document of another kind SHALL NOT be read, and the server SHALL refuse it with the reason `document_not_found`, also a file sent for reading before it is saved with another kind chosen, because a lease or a document of the kind *Muu* may hold personal identity codes. Changing a read document to another kind SHALL keep its reading but not show the card.

While the file is read, the card SHALL say that the document is being read, with a progress circle, and the rest of the page SHALL stay usable. A document SHALL be read once, except as "Reading a housing company paper again" allows: when it has a reading, *Lue tekoälyllä* SHALL NOT be shown, and a request to read it SHALL return the stored reading without sending anything or counting the allowance.

At most the file's first 12 pages SHALL be read, or fewer when the user's allowance has fewer left ("The daily AI allowance"), and they SHALL be counted against the allowance as a receipt's are, also when the document is never saved. The pages asked for SHALL be stored with the reading. A reading from the card SHALL read the document's stored file.

#### Scenario: Adding a charge invoice reads it
- **WHEN** Annika, who has Plus and owns `Koivupolku 7 A 4`, chooses *Taloyhtiön paperi* and the PDF `vastikelasku_7_2026.pdf` with *Lue tekoälyllä* on, and saves when the form has been filled in
- **THEN** the document's details page opens with the card listing the suggested changes, and one reading is counted

#### Scenario: Reading a document added earlier
- **WHEN** `Koivupolku 7 A 4` has the charge invoice `Vastikkeet 2026` added before Annika had Plus, and she opens it and selects *Lue tekoälyllä*
- **THEN** the file is read, and the card lists the suggested changes

#### Scenario: Reading a financial statement
- **WHEN** Annika adds the annual report `Tilinpäätös 2025` as *Taloyhtiön paperi* with the switch on, and its reading states the treatment income-recognised, decided
- **THEN** the card shows the part *Rahoitusvastikkeen käsittely* with *Tuloutettu*, and no charges

#### Scenario: A long paper is read from its first 12 pages
- **WHEN** Annika has read nothing today and reads the 36-page invitation `Yhtiökokouskutsu 2025`
- **THEN** the provider is asked for the pages `0` to `11`, the reading counts 12 pages, and the reading stores 12 pages asked

#### Scenario: A document is read once
- **WHEN** `Vastikkeet 2026` has been read, and Annika sends a reading of it to the server again
- **THEN** the stored reading is returned, nothing is sent to the provider, and her allowance is not counted

#### Scenario: A lease is never read
- **WHEN** Annika sends a reading of the lease `Vuokrasopimus Aino Koski` to the server
- **THEN** it is refused with the reason `document_not_found`, and nothing is sent to the provider

#### Scenario: A lease's file is not read before saving
- **WHEN** a file is sent for reading to the server with the kind `lease`
- **THEN** it is refused with the reason `document_not_found`, nothing is sent to the provider, and the allowance is not counted

#### Scenario: A form left unsaved stores nothing
- **WHEN** Annika's paper of three pages has been read on the add form and she closes the form
- **THEN** no document, file or reading is stored, and her allowance has counted 3 pages

#### Scenario: A document of the kind Muu has no card
- **WHEN** Annika opens the details page of the document `Valokuvat 2026` of the kind *Muu*
- **THEN** the page has no reading card and no *Lue tekoälyllä*, and a reading of it sent to the server is refused with the reason `document_not_found`

### Requirement: Choosing whether charge invoices are read
The switch that decides whether receipts are read ("Choosing whether receipts are read") SHALL decide housing company papers too: one choice, stored on the user's account. It SHALL be shown on the add document form, labelled *Lue tekoälyllä*, above the file, while the kind is *Taloyhtiön paperi* and the flat can be read ("Charge invoice reading comes with Kotivalo Plus"), with the information button of the receipt card and a line saying that at most the first 12 pages of the file are read. On the card of a document without a reading, with the switch off, the card SHALL show the switch instead of *Lue tekoälyllä*.

On the add document form, turning the switch on with a file chosen that hasn't been read SHALL read it once the choice is stored. Turning it off SHALL drop the reading: one that comes later fills in nothing, one that has come leaves its values and marks, and neither is stored with the document. Turning it on again with the same file SHALL use the reading that was made, without a new one.

The information dialog, on the receipt card and on documents alike, SHALL also say that a housing company paper is read when its file is chosen, to fill in the document's name, date and type and to suggest changes to the flat's charges and its financing charge treatment, which are accepted or set on the document, and that the choice covers receipts and housing company papers.

The server SHALL refuse the reading of a user who has turned it off with the reason `reading_not_available`, send nothing and count nothing.

#### Scenario: The switch is on the add form for a charge invoice
- **WHEN** Annika, who has Plus, opens the add document page of `Koivupolku 7 A 4` and chooses *Taloyhtiön paperi*
- **THEN** the form shows *Lue tekoälyllä*, on, above the file, with the information button and the line about 12 pages, and choosing *Muu* hides them

#### Scenario: Turning reading off on the add form
- **WHEN** Annika turns *Lue tekoälyllä* off, chooses a housing company paper's file and saves
- **THEN** nothing is sent for reading, the document is saved with the file's name, the card shows the switch, off, and a new expense's receipt card shows *Täytä tiedot tekoälyllä* off

#### Scenario: Turning reading on reads the chosen paper
- **WHEN** Annika's switch is off, she has chosen *Taloyhtiön paperi* and a file, and she turns the switch on
- **THEN** the file is read and the form is filled in from it

#### Scenario: Turning reading off drops the paper's reading
- **WHEN** a paper's reading has filled in the form, and Annika turns the switch off and saves
- **THEN** the document has the name, the date and the category from the form, and no reading is stored

#### Scenario: The dialog names charge invoices
- **WHEN** Annika selects the information button on the add document form
- **THEN** the dialog says that a housing company paper is read when its file is chosen, to fill in the document's name, date and type and to suggest changes to the flat's charges and its financing charge treatment, and that the choice covers receipts and housing company papers

#### Scenario: The server refuses a charge invoice reading that was turned off
- **WHEN** Annika has turned reading off and sends a reading of a housing company paper to the server
- **THEN** it is refused with the reason `reading_not_available`, nothing is sent to the provider, and her allowance is not counted

### Requirement: When a charge invoice can't be read
When a reading isn't made, the card SHALL say so in one line and keep *Lue tekoälyllä*, except where it says otherwise:
- the reading failed or the cap of all users is used up (`reading_unavailable`), or the connection was lost: the document couldn't be read right now
- the user's allowance is used up (`reading_limit_reached`): the day's readings are used up and when they come back, as today or tomorrow with the time in Finland, without the button
- the file is over 2 MB (2 097 152 bytes) (`reading_file_too_large`): the file is too large to be read, and the charges are set by hand on the *Vastikkeet* and *Käyttömaksut* pages, without the button; the card SHALL say this as soon as it is opened

On the add document form ("Filling in a document from its paper") the same SHALL be said in one line by the file, together with the fact that the details are filled in by hand, and nothing SHALL stop saving. *Lue tekoälyllä* SHALL be shown there after a failed reading, but not when the allowance is used up or the file is too large. When the reading gives no name, date or category, the form SHALL say that none were found and that they are filled in by hand; the reading SHALL be stored on saving all the same.

A failed reading SHALL store nothing. A lost connection SHALL be logged in the browser at `warn` with `network: true`.

#### Scenario: The provider fails on a charge invoice
- **WHEN** Annika selects *Lue tekoälyllä* and the reading fails with `reading_unavailable`
- **THEN** the card says that the document couldn't be read right now, *Lue tekoälyllä* is still shown, and no reading is stored

#### Scenario: The day's readings are used up on a charge invoice
- **WHEN** Annika has used her 20 pages today and selects *Lue tekoälyllä*
- **THEN** the card says that the day's readings are used up and when they come back, without *Lue tekoälyllä*

#### Scenario: A charge invoice too large to read
- **WHEN** Annika chooses a scanned PDF of 3 MB as *Taloyhtiön paperi* with the switch on, and saves
- **THEN** the form says that the file is too large to be read and that the details are filled in by hand, the document's card says that it is too large and that the charges are set by hand, without *Lue tekoälyllä*, nothing is sent to the provider, and her allowance is not counted

#### Scenario: A reading that fails on the form
- **WHEN** Annika chooses a paper's file and its reading fails with `reading_unavailable`
- **THEN** the form says that the document couldn't be read right now and that the details are filled in by hand, shows *Lue tekoälyllä*, keeps the file's name as the name, and saves the document without a reading

#### Scenario: Nothing to fill in was found
- **WHEN** a paper's reading gives no name, no date and no category
- **THEN** the form says that they were not found and are filled in by hand, and the reading is stored when the document is saved

### Requirement: The charge invoice card
The details page of a document of the kind *Taloyhtiön paperi* SHALL have a card below the document's details, for those offered the reading ("Charge invoice reading comes with Kotivalo Plus"). Its title SHALL be *Luettu tekoälyllä* when the document has a reading and *Tekoälyluku* when it has none, also while it is read. With a reading, it SHALL show:
- for a charge invoice with changes: each change with the charge's name, the old and the new monthly amount, the month it starts from, or that it is a correction, a new charge or a one-off month; then the mentions, the warnings and the reasons there is no one-step accept; then *Hyväksy muutokset* when there is a one-step accept, and *Korjaa* ("Correcting a charge invoice's reading")
- for a charge invoice without changes: that the flat's charges are up to date with the invoice, or that the invoice is older than them, with the mentions, and *Korjaa*; when a line or a period couldn't be compared, only the mentions and the reasons there is no one-step accept, not that the charges are up to date
- for a charge notice: that charges are suggested from the charge invoice, not from a notice's unit prices
- for a charge proposal, something else, or a charge invoice on which no charges were found, of the category *Vastikeilmoitus tai -lasku*: that the document doesn't give the flat's charges; of another category or none, nothing about charges
- whatever the kind, when the reading states a financing charge treatment: the part *Rahoitusvastikkeen käsittely* ("The financing charge treatment from a document"), below the charges
- when it shows neither charges nor a treatment: that no charges or financing charge treatment were found on the pages read
- when the reading asked for 12 pages and got 12: that the file's first 12 pages were read, and that a longer file's later pages are checked by hand
- when the allowance cut the pages asked for below 12 and the reading got them all: that the file's first pages were read, how many, because the day's readings were running out, with *Lue tekoälyllä uudelleen* ("Reading a housing company paper again")
- for a reading stored before the pages asked for were stored, of four pages: that the file's first four pages were read

The card SHALL say that changes are set as new amounts from the month shown, and that an accepted change is undone on the *Vastikkeet* or *Käyttömaksut* page, when it shows changes.

#### Scenario: The card lists the changes
- **WHEN** Annika opens the charge invoice of "A new year's charges"
- **THEN** the card shows *Hoitovastike* `214,00 €` → `228,00 €`, *Putkiremontti* `86,00 €` → `93,10 €`, *Vesimaksu* `22,00 €` → `24,00 €` per occupant, each from `1.7.2026`, and a new usage charge `Tietoliikenne` `7,00 €/kk` from `1.7.2026`, with *Hyväksy muutokset* and *Korjaa*

#### Scenario: The card says the charges are up to date
- **WHEN** Annika opens a charge invoice whose amounts are the flat's charges
- **THEN** the card says that the charges are up to date with the invoice, without *Hyväksy muutokset*

#### Scenario: A notice points to the invoice
- **WHEN** the reading of `Yhtiökokoustiedote 2026` is a charge notice
- **THEN** the card says that charges are suggested from the charge invoice, and lists no changes

#### Scenario: A document without charges
- **WHEN** the reading of `Kuntotarkastus 2026`, of the category *Tiedote*, is something else and states no treatment
- **THEN** the card says that no charges or financing charge treatment were found on the pages read, and nothing about the flat's charges

#### Scenario: A charge paper without charges
- **WHEN** the reading of `Vastikkeet 2027`, of the category *Vastikeilmoitus tai -lasku*, is something else
- **THEN** the card says that the document doesn't give the flat's charges

#### Scenario: A statement shows only the treatment
- **WHEN** the reading of `Tilinpäätös 2025` is something else and states the treatment income-recognised, decided
- **THEN** the card shows the part *Rahoitusvastikkeen käsittely* and nothing about charges

#### Scenario: Twelve pages were read
- **WHEN** the reading of the 36-page `Yhtiökokouskutsu 2025` asked for 12 pages and counted 12
- **THEN** the card says that the file's first 12 pages were read and that the later pages are checked by hand, without *Lue tekoälyllä uudelleen*

#### Scenario: Only four pages were read
- **WHEN** a reading stored before the pages asked for were stored counted four pages
- **THEN** the card says that the file's first four pages were read

#### Scenario: A short file says nothing about pages
- **WHEN** the reading of a PDF of three pages asked for 12 pages and counted 3
- **THEN** the card says nothing about pages

#### Scenario: A notice with a treatment shows both parts
- **WHEN** the reading of `Yhtiökokoustiedote 2026` is a charge notice that states the treatment income-recognised, decided
- **THEN** the card says that charges are suggested from the charge invoice, and below it shows the part *Rahoitusvastikkeen käsittely*

#### Scenario: A paper not read yet
- **WHEN** Annika opens the housing company paper `Vastikkeet 2026`, which has no reading, and selects *Lue tekoälyllä*
- **THEN** the card is titled *Tekoälyluku* before and during the reading, and *Luettu tekoälyllä* when it shows the reading
