## MODIFIED Requirements

### Requirement: Reading a charge invoice
A document of the kind *Taloyhtiön paperi* (`housing_company`, "Adding a document"), whatever its category, SHALL be read with AI:
- right after it is added, when the add form's switch *Lue tekoälyllä* is on ("Choosing whether charge invoices are read"): saving opens the document's details page, which starts the reading
- from the button *Lue tekoälyllä* on the card ("The charge invoice card") of a document that has no reading, such as one added earlier, added with the switch off, or one whose reading failed

A document of another kind SHALL NOT be read, and the server SHALL refuse it with the reason `document_not_found`, because a lease or a document of the kind *Muu* may hold personal identity codes. Changing a read document to another kind SHALL keep its reading but not show the card.

While the file is read, the card SHALL say that the document is being read, with a progress circle, and the rest of the page SHALL stay usable. A document SHALL be read once, except as "Reading a housing company paper again" allows: when it has a reading, *Lue tekoälyllä* SHALL NOT be shown, and a request to read it SHALL return the stored reading without sending anything or counting the allowance.

The file SHALL be read from the document's stored file, at most its first 12 pages, or fewer when the user's allowance has fewer left ("The daily AI allowance"), and counted against the allowance as a receipt is. The pages asked for SHALL be stored with the reading.

#### Scenario: Adding a charge invoice reads it
- **WHEN** Annika, who has Plus and owns `Koivupolku 7 A 4`, adds the PDF `vastikelasku_7_2026.pdf` as *Taloyhtiön paperi* with *Lue tekoälyllä* on
- **THEN** the document's details page opens, the card says that the document is being read, and then it lists the suggested changes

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

#### Scenario: A document of the kind Muu has no card
- **WHEN** Annika opens the details page of the document `Valokuvat 2026` of the kind *Muu*
- **THEN** the page has no reading card and no *Lue tekoälyllä*, and a reading of it sent to the server is refused with the reason `document_not_found`

### Requirement: Charge invoice reading comes with Kotivalo Plus
The card and the reading SHALL be offered only to those who may record on the flat ("What a read-only flat allows", "What a member with recording rights may do"), on a flat someone's Plus covers ("Flats covered by Plus"). Others SHALL see the document's details without the card.

On a flat no Plus covers, the card of a *Taloyhtiön paperi* SHALL be a line with the Plus mark saying that Kotivalo Plus reads the charges and the financing charge treatment from the housing company's papers and suggests them for the flat, for those who may record. Where `AI_PROVIDER` is `off`, there SHALL be no card.

The server SHALL refuse a reading for a flat no Plus covers with the reason `reading_not_available`, and one by a user who may not record on the flat as it refuses adding a document there. Neither SHALL send anything or count against the allowance.

#### Scenario: A free user sees the Plus line
- **WHEN** Pekka, without Plus, owns `Rantatie 15 C 21`, which no one's Plus covers, and opens its charge invoice `Vastikkeet 2026`
- **THEN** the page has a line with the Plus mark saying that Kotivalo Plus reads the charges and the financing charge treatment from the housing company's papers, and no *Lue tekoälyllä*

#### Scenario: The server refuses a charge invoice on a flat no Plus covers
- **WHEN** Pekka sends a reading of `Vastikkeet 2026` of `Rantatie 15 C 21` to the server
- **THEN** it is refused with the reason `reading_not_available`, nothing is sent to the provider, and his allowance is not counted

#### Scenario: A member with recording rights reads a charge invoice
- **WHEN** Jussi, without Plus, is a member with recording rights of `Kuusikuja 3 B 12`, which Annika's Plus covers, and selects *Lue tekoälyllä* on its charge invoice
- **THEN** the file is read, and the card lists the suggested changes

#### Scenario: A member without recording rights sees no card
- **WHEN** Liisa is a member of `Kuusikuja 3 B 12` without recording rights and opens its charge invoice
- **THEN** the page shows the document's details without the reading card

#### Scenario: A member without recording rights is refused a reading
- **WHEN** Liisa sends a reading of the charge invoice of `Kuusikuja 3 B 12` to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is sent to the provider

#### Scenario: No card when AI is off
- **WHEN** `AI_PROVIDER` is `off` and Annika, who has Plus, opens the charge invoice of `Koivupolku 7 A 4`
- **THEN** the page has no reading card

### Requirement: Choosing whether charge invoices are read
The switch that decides whether receipts are read ("Choosing whether receipts are read") SHALL decide housing company papers too: one choice, stored on the user's account. It SHALL be shown on the add document form, labelled *Lue tekoälyllä*, below the file, while the kind is *Taloyhtiön paperi* and the flat can be read ("Charge invoice reading comes with Kotivalo Plus"), with the information button of the receipt card and a line saying that at most the first 12 pages of the file are read. On the card of a document without a reading, with the switch off, the card SHALL show the switch instead of *Lue tekoälyllä*.

The information dialog, on the receipt card and on documents alike, SHALL also say that a housing company paper is read to suggest changes to the flat's charges and its financing charge treatment, which are accepted or set on the document, and that the choice covers receipts and housing company papers.

The server SHALL refuse the reading of a user who has turned it off with the reason `reading_not_available`, send nothing and count nothing.

#### Scenario: The switch is on the add form for a charge invoice
- **WHEN** Annika, who has Plus, opens the add document page of `Koivupolku 7 A 4` and chooses *Taloyhtiön paperi*
- **THEN** the form shows *Lue tekoälyllä*, on, with the information button and the line about 12 pages, and choosing *Muu* hides them

#### Scenario: Turning reading off on the add form
- **WHEN** Annika turns *Lue tekoälyllä* off and adds a housing company paper
- **THEN** the document is saved and not read, the card shows the switch, off, and a new expense's receipt card shows *Täytä tiedot tekoälyllä* off

#### Scenario: The dialog names charge invoices
- **WHEN** Annika selects the information button on the add document form
- **THEN** the dialog says that a housing company paper is read to suggest changes to the flat's charges and its financing charge treatment, and that the choice covers receipts and housing company papers

#### Scenario: The server refuses a charge invoice reading that was turned off
- **WHEN** Annika has turned reading off and sends a reading of a housing company paper to the server
- **THEN** it is refused with the reason `reading_not_available`, nothing is sent to the provider, and her allowance is not counted

### Requirement: What a charge invoice reading holds
The reading SHALL tell the document's kind:
- a charge invoice: an invoice of one flat's or space's monthly charges, for one month or many, also when the file holds a notice behind it
- a charge notice: tells the charges decided, usually after a general meeting, without an invoice
- a charge proposal: an invitation to a general meeting or a budget, where the charges are only proposed
- something else

It SHALL tell the paper's category ("A housing company paper's category"), from what the document as a whole is by its own title and purpose, a file with attachments being what its first document is, or no category when none fits or the model isn't sure.

It SHALL hold the housing company's name and the unit as printed, and for each period on the document its first and last day, its monthly total and its lines, each with its type (*maintenance*, *extra maintenance*, *financing*, *water*, *telecom*, *sauna*, *parking*, *project*, *other*), its printed name, its unit price, what that price is for (such as a person or a cubic metre), its quantity and its monthly amount. It SHALL NOT hold names of people, addresses, reference numbers or account numbers.

It SHALL also hold the financing charge treatment that the document states for the monthly financing charges, not for the one-off loan share payments (*lainaosuussuoritukset*):
- the treatment: income-recognised (*tuloutetaan*), capitalised (*rahastoidaan*) or not stated
- whether the general meeting decided it, only proposed it, or the document doesn't say
- the date it starts from, only when the document prints one
- the sentence it is stated in, word for word

The category and the treatment SHALL be read in the same request as the charges, from the same pages, at no extra cost to the allowance.

Every value SHALL be checked before it is stored, and one that fails SHALL be stored as unknown:
- an amount or a unit price that is not whole cents, below 0 or above 99 999,99 €
- a date that is not a valid date
- a name or a unit over 100 characters after trimming
- a price basis or a category that is not one the reading knows
- a treatment's sentence that is missing or over 500 characters after trimming, or that names no financing charge (a word beginning *rahoitusvastik*, *pääomavastik*, *finansieringsvederlag* or *kapitalvederlag*, ignoring case), which makes the treatment not stated

A line whose monthly amount is 0 SHALL be left out. An answer the app can't parse SHALL be stored as a document with no charges, no treatment and no category, and `charge_invoice.answer_invalid` logged at `warn`.

A reading stored before the treatment or the category was read SHALL have no treatment or no category, and its document SHALL NOT be read again.

The reading SHALL be stored with the document, together with the user's corrections ("Correcting a charge invoice's reading"), and deleted when the document or the flat is deleted. Storing and correcting it SHALL NOT be changes of the flat ("Recording a flat's changes"): nothing of the flat changes until a suggestion is accepted.

**No Playwright test:** the checks are a pure function and the storage a repository; Vitest and Workers tests cover them, and the browser tests of the card read a stored reading.

#### Scenario: An invoice's reading is stored in cents
- **WHEN** the reading of `vastikelasku_7_2026.pdf` gives `As Oy Koivupolku 7`, `A 4`, one period from `2026-07-01` to `2027-06-30` with the total `376.10`, and the lines `Hoitovastike` `228`, `Pääomavastike 1` `93.1`, `Vesimaksu` `24` × `2` = `48` and `Tietoliikenne` `7`
- **THEN** the stored reading is a charge invoice with the total 37610 cents and the lines 22800, 9310, 4800 with the unit price 2400 and the quantity 2, and 700 cents

#### Scenario: An amount with fractions of a cent is unknown
- **WHEN** a line's monthly amount is read as `93.105`
- **THEN** the line is stored with no amount

#### Scenario: A zero line is left out
- **WHEN** a period has the line `Saunamaksu` `0`
- **THEN** the stored period has no sauna line

#### Scenario: An unreadable answer stores nothing found
- **WHEN** the provider's answer is not valid against the schema
- **THEN** the reading is stored as a document with no charges, no treatment and no category, and `charge_invoice.answer_invalid` is logged at `warn` with the flat's and the document's ids

#### Scenario: The reading goes with its document
- **WHEN** Annika deletes `Vastikkeet 2026`, which has a reading
- **THEN** no reading of it is stored

#### Scenario: The reading's category is stored
- **WHEN** the reading of `Tilinpäätös 2025` gives the category `financial_statement`
- **THEN** the stored reading holds the category financial statement

#### Scenario: A category the reading doesn't know is none
- **WHEN** the reading gives the category `budget`
- **THEN** the stored reading has no category, and the rest of it is stored

#### Scenario: A notice's treatment is stored with its sentence
- **WHEN** the reading of `Yhtiökokoustiedote 2026` gives the treatment `income`, decided, no start date, and the sentence "Päätettiin hallituksen esityksen mukaan, että vuonna 2026 vastaanotettavat lainaosuussuoritukset rahastoidaan ja kuukausittain maksettavat pääomavastikkeet tuloutetaan."
- **THEN** the stored reading holds the treatment income-recognised, decided, with no start date, and that sentence

#### Scenario: A treatment without its sentence is not stated
- **WHEN** the reading gives the treatment `fund`, decided, and no sentence
- **THEN** the stored reading's treatment is not stated

#### Scenario: A sentence about the loan share payments gives no treatment
- **WHEN** the reading of `Tilinpäätös 2024` gives the treatment `fund`, decided, with the sentence "Yhtiökokouksessa 29.5.2024 päätetty osakkaiden lainaosuuksien rahastoinnista lainanlyhennysrahastoon."
- **THEN** the stored reading's treatment is not stated

#### Scenario: A treatment's start date is checked
- **WHEN** the reading gives the treatment `income`, decided, from `2026-02-30`, with its sentence "Rahoitusvastikkeet tuloutetaan."
- **THEN** the stored treatment is income-recognised with no start date

#### Scenario: A reading from before the treatment has none
- **WHEN** `Vastikkeet 2026` was read before the treatment and the category were read, and Annika opens it
- **THEN** the card shows no part *Rahoitusvastikkeen käsittely* and no *Lue tekoälyllä*, the document has no category, and nothing is sent to the provider

### Requirement: When a charge invoice can't be read
When a reading isn't made, the card SHALL say so in one line and keep *Lue tekoälyllä*, except where it says otherwise:
- the reading failed or the cap of all users is used up (`reading_unavailable`), or the connection was lost: the document couldn't be read right now
- the user's allowance is used up (`reading_limit_reached`): the day's readings are used up and when they come back, as today or tomorrow with the time in Finland, without the button
- the file is over 2 MB (2 097 152 bytes) (`reading_file_too_large`): the file is too large to be read, and the charges are set by hand on the *Vastikkeet* and *Käyttömaksut* pages, without the button

A failed reading SHALL store nothing. A lost connection SHALL be logged in the browser at `warn` with `network: true`.

#### Scenario: The provider fails on a charge invoice
- **WHEN** Annika selects *Lue tekoälyllä* and the reading fails with `reading_unavailable`
- **THEN** the card says that the document couldn't be read right now, *Lue tekoälyllä* is still shown, and no reading is stored

#### Scenario: The day's readings are used up on a charge invoice
- **WHEN** Annika has used her 20 pages today and selects *Lue tekoälyllä*
- **THEN** the card says that the day's readings are used up and when they come back, without *Lue tekoälyllä*

#### Scenario: A charge invoice too large to read
- **WHEN** Annika adds a scanned PDF of 3 MB as *Taloyhtiön paperi* with the switch on
- **THEN** the card says that the file is too large to be read and that the charges are set by hand, nothing is sent to the provider, and her allowance is not counted

### Requirement: The charge invoice card
The details page of a document of the kind *Taloyhtiön paperi* SHALL have a card *Luettu tekoälyllä* below the document's details, for those offered the reading ("Charge invoice reading comes with Kotivalo Plus"). With a reading, it SHALL show:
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

## ADDED Requirements

### Requirement: Reading a housing company paper again
When the user's allowance cut a reading's pages below 12 and the provider read every page asked for ("The charge invoice card"), the card SHALL offer *Lue tekoälyllä uudelleen*, because the file may have more pages. It SHALL read the file again as "Reading a charge invoice" does, counting the allowance again, and SHALL replace the stored reading with the new one. The document's category SHALL be kept.

It SHALL be offered, and the server SHALL accept it, only while the reading is as it was read: no correction has been saved ("Correcting a charge invoice's reading") and no new charge has been created from it ("Accepting a charge invoice's changes"). Otherwise the card SHALL NOT show it, and the server SHALL refuse it with the reason `charge_invoice_changed`, sending nothing and counting nothing. A reading the allowance didn't cut SHALL NOT be read again, and a request to do so SHALL return the stored reading as "Reading a charge invoice" says.

#### Scenario: The allowance cuts a reading short
- **WHEN** Annika has used 17 of her 20 pages today and reads the 11-page invitation `Syysyhtiökokous 2025`
- **THEN** the provider is asked for the pages `0`, `1` and `2`, the card says that the file's first 3 pages were read because the day's readings were running out, and shows *Lue tekoälyllä uudelleen*

#### Scenario: Reading again the next day
- **WHEN** the next day Annika selects *Lue tekoälyllä uudelleen* on `Syysyhtiökokous 2025`
- **THEN** the provider is asked for the pages `0` to `11`, the stored reading is replaced, it counts 11 pages, and the card says nothing about pages

#### Scenario: A corrected reading is not read again
- **WHEN** the allowance cut the reading of `Vastikkeet 2026` short, and Annika saved a correction on *Korjaa vastikkeet*
- **THEN** the card has no *Lue tekoälyllä uudelleen*, and a reading again sent to the server is refused with the reason `charge_invoice_changed`, and nothing is sent to the provider

#### Scenario: A full reading is not read again
- **WHEN** the reading of `Yhtiökokouskutsu 2025` asked for 12 pages, and a reading again of it is sent to the server
- **THEN** the stored reading is returned, nothing is sent to the provider, and the allowance is not counted
