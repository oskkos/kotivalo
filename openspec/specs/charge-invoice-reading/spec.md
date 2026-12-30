# charge-invoice-reading Specification

## Purpose
Reading a housing company's charge invoice with AI on Kotivalo Plus: the reading is stored with its document and compared with the flat's charges, and the changes it suggests can be corrected and accepted in one step.
## Requirements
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

### Requirement: Charge invoice reading comes with Kotivalo Plus
The card and the reading SHALL be offered only to those who may record on the flat ("What a read-only flat allows", "What a member with recording rights may do"), on a flat someone's Plus covers ("Flats covered by Plus"). Others SHALL see the document's details without the card.

On a flat no Plus covers, the card of a *Taloyhtiön paperi* SHALL be a line with the Plus mark saying that Kotivalo Plus summarises the housing company's papers, reads their charges and financing charge treatment and suggests them for the flat, for those who may record. Where `AI_PROVIDER` is `off`, there SHALL be no card.

The server SHALL refuse a reading for a flat no Plus covers with the reason `reading_not_available`, and one by a user who may not record on the flat as it refuses adding a document there. Neither SHALL send anything or count against the allowance.

#### Scenario: A free user sees the Plus line
- **WHEN** Pekka, without Plus, owns `Rantatie 15 C 21`, which no one's Plus covers, and opens its charge invoice `Vastikkeet 2026`
- **THEN** the page has a line with the Plus mark saying that Kotivalo Plus summarises the housing company's papers and reads their charges and financing charge treatment, and no *Lue tekoälyllä*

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
The switch that decides whether receipts are read ("Choosing whether receipts are read") SHALL decide housing company papers too: one choice, stored on the user's account. It SHALL be shown on the add document form, labelled *Lue tekoälyllä*, above the file, while the kind is *Taloyhtiön paperi* and the flat can be read ("Charge invoice reading comes with Kotivalo Plus"), with the information button of the receipt card and a line saying that at most the first 12 pages of the file are read. On the card of a document without a reading, with the switch off, the card SHALL show the switch instead of *Lue tekoälyllä*.

On the add document form, turning the switch on with a file chosen that hasn't been read SHALL read it once the choice is stored. Turning it off SHALL drop the reading: one that comes later fills in nothing, one that has come leaves its values and marks, and neither is stored with the document. Turning it on again with the same file SHALL use the reading that was made, without a new one.

The information dialog, on the receipt card and on documents alike, SHALL also say that a housing company paper is read when its file is chosen, to fill in the document's name, date and type, to summarise it and to suggest changes to the flat's charges and its financing charge treatment, which are accepted or set on the document, and that the choice covers receipts and housing company papers.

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
- **THEN** the dialog says that a housing company paper is read when its file is chosen, to fill in the document's name, date and type, to summarise it and to suggest changes to the flat's charges and its financing charge treatment, and that the choice covers receipts and housing company papers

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

It SHALL hold the housing company's name and the unit as printed, and for each period on the document its first and last day, its monthly total and its lines, each with its type (*maintenance*, *extra maintenance*, *financing*, *water*, *telecom*, *sauna*, *parking*, *project*, *other*), its printed name, its unit price, what that price is for (such as a person or a cubic metre), its quantity and its monthly amount. Its charges SHALL NOT hold names of people, addresses, reference numbers or account numbers.

It SHALL also hold the financing charge treatment that the document states for the monthly financing charges, not for the one-off loan share payments (*lainaosuussuoritukset*):
- the treatment: income-recognised (*tuloutetaan*), capitalised (*rahastoidaan*) or not stated
- whether the general meeting decided it, only proposed it, or the document doesn't say
- the date it starts from, only when the document prints one
- the sentence it is stated in, word for word

It SHALL also hold the paper's summary and the dates it names ("A housing company paper's summary").

The category, the treatment and the summary SHALL be read in the same request as the charges, from the same pages, at no extra cost to the allowance.

Every value SHALL be checked before it is stored, and one that fails SHALL be stored as unknown:
- an amount or a unit price that is not whole cents, below 0 or above 99 999,99 €
- a date that is not a valid date
- a name or a unit over 100 characters after trimming
- a price basis or a category that is not one the reading knows
- a treatment's sentence that is missing or over 500 characters after trimming, or that names no financing charge (a word beginning *rahoitusvastik*, *pääomavastik*, *finansieringsvederlag* or *kapitalvederlag*, ignoring case), which makes the treatment not stated

A line whose monthly amount is 0 SHALL be left out. An answer the app can't parse SHALL be stored as a document with no charges, no treatment and no category, and `charge_invoice.answer_invalid` logged at `warn`.

A reading stored before the treatment, the category or the summary was read SHALL have no treatment, no category or no summary, and its document SHALL NOT be read again.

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

### Requirement: Matching an invoice's lines to the flat's charges
Each line of a period SHALL be matched to the flat's charges in effect in the period's first month ("Charges are recorded as monthly periods", "Usage charges are recorded as monthly periods"), by its type, its amounts and its name, not by the price basis the model gives:
- **maintenance**: the maintenance charge
- **financing**: in order, the charge chosen for the line ("Correcting a charge invoice's reading"); the charge remembered for the line's name; a financing charge with the same name; the flat's only financing charge, when the period also has only one financing line; the only financing charge with the same amount. Otherwise the line needs a choice.
- **water**: the water usage charge. A per-occupant one is compared by the unit price (the line's, or its amount divided by its quantity when that is whole cents; an amount the user corrected is divided by the quantity, or by the occupants in that month when the line has none), a fixed one by the monthly amount.
- **parking** and **sauna**: the sum of the flat's usage charges of that kind. With one such charge, it is that one; with several whose sum differs, the line needs a choice.
- **telecom** and **other**: a usage charge of the kind *other*, matched as a financing charge, by its description as the name
- **extra maintenance** and **project**: no charge ("What a charge invoice suggests")

A line without a counterpart in effect in that month, while a charge of its kind starts later, SHALL be matched to that charge, because the invoice is older than it; with several such charges the line SHALL need a choice.

A line SHALL make a new charge only by the rules of adding it by hand: a financing charge's name is given and not taken, by the flat's charges or by another line, and an *other* usage charge has a description; otherwise it needs a choice. A line set to a new charge in a later period SHALL be matched to the charge that an earlier period of the invoice creates from the same name.

Two lines of a period matched to the same charge, by a choice or without one, SHALL both need a choice.

Before names are compared, they SHALL be compared ignoring case, the flat's apartment number and the invoice's unit, groups of three or more digits (accounting codes), punctuation, and the words *rahoitusvastike*, *pääomavastike*, *finansieringsvederlag* and *kapitalvederlag*. A number of one or two digits SHALL count, so `Pääomavastike 4` and `Pääomavastike 5` differ.

When a suggestion is accepted, each line's name SHALL be remembered for the charge it was matched to by a choice, or for the charge it created, so the next invoice of the flat matches it without asking. Remembering a name again SHALL replace the charge it was remembered for.

**No Playwright test:** a pure function over the reading and the flat's charges; Vitest covers it, and the browser tests of the card and the correction page use it.

#### Scenario: The only financing charge matches the only financing line
- **WHEN** the flat's only financing charge is `Putkiremontti`, 8600 cents, and the period has one financing line `Pääomavastike 1` of 9310 cents
- **THEN** the line is matched to `Putkiremontti`

#### Scenario: A financing charge matches by its name
- **WHEN** the flat has `Julkisivu` 4200 cents and `Hissi` 2400 cents, and the period has the financing lines `Rahoitusvastike Julkisivu 1100` of 4500 cents and `Rahoitusvastike Hissi` of 2400 cents
- **THEN** the first line is matched to `Julkisivu` and the second to `Hissi`

#### Scenario: Two financing lines that don't match need a choice
- **WHEN** the flat has `Julkisivu` 4200 cents and `Hissi` 2400 cents, and the period has `Pääomavastike 4` of 4500 cents and `Pääomavastike 5` of 2600 cents
- **THEN** both lines need a choice

#### Scenario: A remembered name matches the next invoice
- **WHEN** Annika chose `Julkisivu` for `Pääomavastike 4` and accepted, and the next invoice has `Pääomavastike 4` of 4700 cents
- **THEN** the line is matched to `Julkisivu`

#### Scenario: The water charge is compared by its unit price
- **WHEN** the water usage charge is 2200 cents per occupant, and the line `Vesimaksu` is `24` × `2` = `48,00`
- **THEN** the line is matched to the water usage charge with the unit price 2400 cents

#### Scenario: Two parking spaces are compared as their sum
- **WHEN** the flat has two parking usage charges, 1500 and 2500 cents, and the period has the line `Autohallipaikka` of 4000 cents
- **THEN** the line matches both, with no change and no choice

#### Scenario: The unit and the accounting code are left out of a name
- **WHEN** the flat's apartment number is `A 4`, it has the usage charge `Tietoliikenne` of the kind *other*, and the line is `2150 Tietoliikennemaksu A 4`
- **THEN** the line's name is compared as `tietoliikennemaksu`, so it doesn't match `Tietoliikenne` by name

### Requirement: What a charge invoice suggests
Each matched line SHALL be compared in the first month of its period with its charge's periods' amount, not a one-off amount, and suggest:
- nothing, when the amounts are the same
- a new amount from the period's first month, when they differ and the charge's latest period starts earlier ("Setting a charge", "Changing a usage charge")
- a correction of the latest period, showing the old and the new amount, when they differ and that period starts in the same month
- nothing, when the latest period starts later, because the invoice is older than the stored charges
- a new financing charge or usage charge from the period's first month, when the line has no counterpart: water per occupant only when the invoice gives the unit price per person and that price times the line's quantity is its amount, otherwise fixed at the line's monthly amount; telecom and other lines as *other* with the printed name, without the unit and accounting codes, as the description
- a one-off maintenance month of the sum of both lines ("A one-off charge for a month"), for an extra maintenance charge in a period of one month that also has a maintenance line

A change SHALL start from the first month of the flat's first ownership period when the period starts before it and continues into it, and a period that ends before it SHALL suggest nothing. Several periods SHALL be compared in order, each against the charges as the earlier periods' changes leave them.

These SHALL be mentioned and suggest nothing:
- a project fee, an extra maintenance charge in a longer period, or one without a maintenance line in its period or whose maintenance line is set to *Ei kirjata*, or one for a month before the maintenance charge's first period, which are left for the user to record
- a charge of the flat in effect in the period's first month that is on no line, as it may be billed separately; it SHALL NOT be ended
- a per-occupant water line whose quantity differs from the occupants in the period's first month ("Usage charges of a month")
- a period that ends before the ownership

The suggestion SHALL have no one-step accept ("Accepting a charge invoice's changes") when a period has no start date or a line needs a choice, and, until the reading has been corrected and saved, when a period's lines don't add up to its total, or the invoice's unit or housing company isn't the flat's apartment number or housing company (compared ignoring case, spaces and *Asunto Oy*, *As Oy*, *Bostads Ab*, and not when either is missing). After such a save, the last two SHALL stay as warnings.

**No Playwright test:** a pure calculation from the reading and the flat's periods; Vitest covers it, and the browser tests of "The charge invoice card" show it.

#### Scenario: A new year's charges
- **WHEN** `Koivupolku 7 A 4` has the maintenance charge 21400 cents from `2026-01-01`, `Putkiremontti` 8600 cents from `2025-03-01`, water 2200 cents per occupant from `2026-01-01` with two occupants, and no other usage charge, and its invoice's period from `2026-07-01` has `Hoitovastike` 22800, `Pääomavastike 1` 9310, `Vesimaksu` 2400 per person × 2 and `Tietoliikenne` 700 cents with the total 37610 cents
- **THEN** the suggestion is the maintenance charge 22800 cents, `Putkiremontti` 9310 cents and water 2400 cents per occupant from `2026-07-01`, and a new usage charge *other* `Tietoliikenne` of 700 cents from `2026-07-01`, with a one-step accept

#### Scenario: Water billed by the cubic metre is a fixed charge
- **WHEN** the flat has no water usage charge, and the period from `2026-07-01` has the line `Vesimaksu` of 550 cents per cubic metre × 8 = 4400 cents
- **THEN** the suggestion is a new fixed water usage charge of 4400 cents from `2026-07-01`, not one per occupant

#### Scenario: The same amounts suggest nothing
- **WHEN** the flat's charges in July 2026 are those of the invoice
- **THEN** the suggestion has no changes, and says that the charges are up to date

#### Scenario: An amount set from the same month is corrected
- **WHEN** the maintenance charge's latest period is 22600 cents from `2026-07-01`, and the invoice's period from `2026-07-01` has `Hoitovastike` 22800 cents
- **THEN** the suggestion is a correction of the period from `2026-07-01` from 22600 to 22800 cents

#### Scenario: An older invoice suggests nothing
- **WHEN** the maintenance charge's latest period is 22800 cents from `2026-07-01`, and the invoice's period from `2026-01-01` has `Hoitovastike` 21000 cents
- **THEN** the maintenance charge has no change, and the suggestion says that the invoice is older than the flat's charges

#### Scenario: An invoice from before the ownership starts at the ownership
- **WHEN** Annika's first ownership period starts on `2026-03-15`, and the invoice's period from `2026-01-01` to `2026-06-30` has `Hoitovastike` 21000 cents and the flat has no maintenance charge
- **THEN** the suggestion is the maintenance charge 21000 cents from `2026-03-01`

#### Scenario: An extra maintenance charge is a one-off month
- **WHEN** the maintenance charge is 22800 cents from `2026-01-01`, and the invoice's period from `2026-01-01` to `2026-01-31` has `Hoitovastike` 22800 and `Ylimääräinen hoitovastike` 22800 cents
- **THEN** the suggestion is a one-off maintenance charge of 45600 cents for January 2026, and the periods don't change

#### Scenario: Two periods on one invoice
- **WHEN** the maintenance charge is 2880 cents from `2026-01-01`, and the invoice has a period from `2026-06-01` to `2026-06-30` with `Hoitovastike` 2880 and `Hankeosuusmaksu` 20000 cents, and a period from `2026-07-01` to `2027-06-30` with `Hoitovastike` 20160 cents
- **THEN** the suggestion is the maintenance charge 20160 cents from `2026-07-01`, and it mentions the project fee of 20000 cents in June 2026 as left for the user to record

#### Scenario: A charge missing from the invoice is only mentioned
- **WHEN** the flat has the parking usage charge 1500 cents, and the invoice has no parking line
- **THEN** the suggestion mentions the parking usage charge and doesn't end it

#### Scenario: A different number of occupants is only mentioned
- **WHEN** the water usage charge is 2400 cents per occupant with two occupants in July 2026, and the line `Vesimaksu` is 2400 × 3
- **THEN** the water usage charge has no change, and the suggestion mentions that the invoice counts 3 occupants and the tenancy 2

#### Scenario: Lines that don't add up stop the one-step accept
- **WHEN** the period's total is 37610 cents and its lines add up to 36910 cents
- **THEN** the suggestion says that the lines don't add up to the monthly total and has no one-step accept

#### Scenario: Another flat's invoice stops the one-step accept
- **WHEN** the flat's apartment number is `A 4` and the invoice's unit is `B 12`
- **THEN** the suggestion says that the invoice is for `B 12` and has no one-step accept

#### Scenario: A missing start stops the one-step accept
- **WHEN** the invoice's period has no start date
- **THEN** the suggestion says that the start month is missing and has no one-step accept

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

### Requirement: Accepting a charge invoice's changes
*Hyväksy muutokset* SHALL store every change of the suggestion at once, each with the rules and checks of setting it by hand ("Setting a charge", "Adding a financing charge", "A one-off charge for a month", "Adding a usage charge", "Changing a usage charge", "A one-off usage charge for a month"). A line that a new charge was created from, in every period of the invoice, SHALL stay matched to that charge, so the reading doesn't suggest it again. Afterwards the card SHALL show the reading again, computed from the flat's new charges, and say that the changes were saved.

The server SHALL compute the suggestion again and refuse:
- with the reason `charge_invoice_changed`, storing nothing, when it differs from the one the user saw
- with the reason `charge_invoice_blocked`, storing nothing, when it has no one-step accept
- as setting a charge refuses, when the user may not record on the flat

When another user changes one of the charges at the same moment, the changes that still apply SHALL be stored, the card SHALL say that the charges changed meanwhile (`amount_changed`), and it SHALL show what is left to accept.

A new charge SHALL be stored only while the reading is the one the suggestion was computed from, so two accepts at the same moment create it once.

An accept that stored a change SHALL be one change of the flat (`charge_invoice.accepted`, "Recording a flat's changes") with the document as its record, however many charges it changed, and SHALL therefore send the others one change notification ("Who gets a change notification"). It SHALL be logged with the flat's and the document's ids and the number of changes, never the amounts.

#### Scenario: Accepting a new year's charges
- **WHEN** Annika selects *Hyväksy muutokset* on the card of "The card lists the changes"
- **THEN** the *Vastikkeet* page shows the maintenance charge with "1.7.2026 alkaen 228,00 €/kk" and *Putkiremontti* with "1.7.2026 alkaen 93,10 €/kk", the *Käyttömaksut* page shows *Vesimaksu* with "1.7.2026 alkaen 24,00 €/asukas/kk" and `Tietoliikenne` `7,00 €/kk`, and the card says that the charges are up to date

#### Scenario: Accepting is one change in the history
- **WHEN** Annika, with Plus, accepts four changes on `Koivupolku 7 A 4`, which she owns with Jussi
- **THEN** the change history has one change *Vastikkeet päivitetty laskulta* with the document's name, opening the document, and Jussi's devices get one change notification

#### Scenario: A changed suggestion is refused
- **WHEN** Jussi sets the maintenance charge to `228` from `1.7.2026` while Annika's card still suggests it, and Annika then selects *Hyväksy muutokset*
- **THEN** it is refused with the reason `charge_invoice_changed`, nothing is stored, and the card shows the suggestion without the maintenance charge

#### Scenario: An accepted new charge stays matched to its line
- **WHEN** the flat has a parking usage charge of 1000 cents, Annika sets the line `Autopaikka` of 1500 cents to *Uusi* and accepts
- **THEN** the flat has the two parking usage charges, and the card suggests no changes and needs no choice

#### Scenario: A new charge is created once when two accept at the same moment
- **WHEN** Annika and Jussi accept the same suggestion with a new usage charge `Tietoliikenne` at the same moment
- **THEN** the flat has one usage charge `Tietoliikenne`, and one of the accepts is refused with the reason `amount_changed`

#### Scenario: A blocked suggestion is refused by the server
- **WHEN** the suggestion has a line that needs a choice, and an accept of it is sent to the server
- **THEN** it is refused with the reason `charge_invoice_blocked`, and nothing is stored

#### Scenario: A member without recording rights can't accept
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, sends an accept of its charge invoice to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Correcting a charge invoice's reading
*Korjaa* on the card SHALL open the page *Korjaa vastikkeet* of the document, for those who may record. For each period it SHALL show the period's dates, its total and the sum of its lines, a start month to choose (required to save), and each line with its printed name, its monthly amount to edit (`amount_invalid`, as a charge amount), and a choice of what it is:
- the flat's charges that fit its type ("Matching an invoice's lines to the flat's charges"), the matched one chosen
- *Uusi* (a new financing charge or usage charge)
- *Ei kirjata* (nothing suggested from the line)

A project fee and an extra maintenance charge SHALL have no choice. Saving SHALL store the corrections with the reading and return to the document's details page, where the card is computed from them. A save from a page opened before the reading was corrected or a new charge was accepted from it SHALL be refused with the reason `amount_changed` and store nothing. Corrections SHALL NOT change the flat's charges until the suggestion is accepted.

#### Scenario: A correction from a page opened before an accept is refused
- **WHEN** Annika opens *Korjaa vastikkeet* with a line set to *Uusi*, Jussi accepts the suggestion, and Annika saves her page
- **THEN** it is refused with the reason `amount_changed`, and the line stays matched to the charge that the accept created

#### Scenario: Choosing the charge of a line
- **WHEN** both lines of "Two financing lines that don't match need a choice" need a choice, and Annika opens *Korjaa*, chooses `Julkisivu` for `Pääomavastike 4` and `Hissi` for `Pääomavastike 5`, and saves
- **THEN** the card suggests `Julkisivu` `42,00 €` → `45,00 €` and `Hissi` `24,00 €` → `26,00 €` and has *Hyväksy muutokset*

#### Scenario: Setting a missing start
- **WHEN** the invoice's period has no start date, and Annika chooses July 2026 on *Korjaa vastikkeet* and saves
- **THEN** the card suggests the changes from `1.7.2026`

#### Scenario: A checked sum allows accepting
- **WHEN** the lines don't add up to the period's total, and Annika corrects nothing on *Korjaa vastikkeet* and saves
- **THEN** the card still says that the lines don't add up, and has *Hyväksy muutokset*

#### Scenario: Leaving a line out
- **WHEN** Annika chooses *Ei kirjata* for `Tietoliikenne` and saves
- **THEN** the card suggests no usage charge `Tietoliikenne`

#### Scenario: A correction changes no charge
- **WHEN** Annika changes the amount of `Hoitovastike` to `230,00` and saves, without accepting
- **THEN** the *Vastikkeet* page still shows the maintenance charge `214,00 €/kk`, and the card suggests `230,00 €`

### Requirement: The financing charge treatment from a document
When a document's reading states a treatment ("What a charge invoice reading holds"), the card SHALL show the part *Rahoitusvastikkeen käsittely* with the sentence in quotation marks and the treatment the document gives (*Tuloutettu* or *Rahastoitu*), and compare it with one of the flat's treatment periods ("The financing charge treatment"):
- when the reading gives a start date: the period in effect on the first day of the month the treatment form would open with ("Setting the treatment a document suggests"), or none when that day is before the flat's first period
- when it gives none: the flat's latest period, whether in effect or starting later

The part SHALL show the compared period's treatment with its start date, or that the flat has no treatment set: on that month, when the reading gives a start date and the flat has a treatment from a later date, otherwise without a month. When the compared period is not the flat's latest one, the part SHALL also show the latest period's treatment with its start date.

It SHALL say:
- decided, and no period is compared: *Aseta käsittely* ("Setting the treatment a document suggests")
- decided, the compared period's treatment differs, and it is the latest period: *Muuta käsittely*
- decided, the compared period's treatment differs, and it is not the latest period: that the flat's treatment on that month differs from the document, and that the treatment history can be changed only before its first period's start date or from its latest period's start date onwards, naming both dates, with no button, because the treatment form refuses a date between them with the reason `treatment_date_between_changes`
- decided, and the compared period's treatment is the same: that the flat's treatment matches the document, with no button
- only proposed: that the document only proposes the treatment, and that it is set once the general meeting has decided it, with no button
- the document doesn't say whether it was decided: that, with no button

The treatment SHALL be suggested on its own, never with the charges: *Hyväksy muutokset* SHALL NOT set it, and the charges' one-step accept SHALL NOT depend on it. When the reading states no treatment, the card SHALL have no such part.

#### Scenario: A decided treatment differs from the flat's
- **WHEN** `Koivupolku 7 A 4` has the treatment capitalised from `2025-01-01`, and the reading of `Yhtiökokoustiedote 2026` states income-recognised, decided, with its sentence and no start date
- **THEN** the part shows the sentence, *Tuloutettu*, the flat's *Rahastoitu* from `1.1.2025`, and *Muuta käsittely*

#### Scenario: A decided treatment on a flat without one
- **WHEN** `Koivupolku 7 A 4` has the financing charge `Putkiremontti` 8600 cents from `2025-03-01` and no treatment, and the reading states income-recognised, decided
- **THEN** the part says that the flat has no treatment set, and shows *Aseta käsittely*

#### Scenario: The flat's treatment matches the document
- **WHEN** the flat's treatment is income-recognised from `2026-01-01`, and the reading states income-recognised, decided
- **THEN** the part says that the flat's treatment matches the document, with no button

#### Scenario: Without a start date the latest period is compared
- **WHEN** today is `2026-12-25`, the flat's treatment is income-recognised from `2025-01-01` and capitalised from `2027-01-01`, and the reading states income-recognised, decided, with no start date
- **THEN** the part shows the flat's *Rahastoitu* from `1.1.2027`, and *Muuta käsittely*

#### Scenario: A start date in the latest period is compared with it
- **WHEN** the flat's treatment is capitalised from `2025-01-01`, Annika's first ownership period starts on `2025-01-01`, and the reading states income-recognised, decided, from `2026-07-15`
- **THEN** the part shows the flat's *Rahastoitu* from `1.1.2025`, and *Muuta käsittely*

#### Scenario: A start date matching an earlier period
- **WHEN** the flat's treatment is income-recognised from `2026-01-01` and capitalised from `2026-07-01`, Annika's first ownership period starts on `2025-01-01`, and the reading states income-recognised, decided, from `2026-01-01`
- **THEN** the part shows the flat's *Tuloutettu* from `1.1.2026` and its latest *Rahastoitu* from `1.7.2026`, and says that the flat's treatment matches the document, with no button

#### Scenario: A start date before the first period
- **WHEN** the flat's treatment is income-recognised from `2027-07-01`, Annika's first ownership period starts on `2025-01-01`, and the reading states capitalised, decided, from `2027-01-01`
- **THEN** the part says that the flat has no treatment set on `1.1.2027`, shows its latest *Tuloutettu* from `1.7.2027`, and shows *Aseta käsittely*

#### Scenario: A start date between two periods is not offered
- **WHEN** the flat's treatment is income-recognised from `2026-01-01` and capitalised from `2028-01-01`, Annika's first ownership period starts on `2025-01-01`, and the reading states capitalised, decided, from `2027-01-01`
- **THEN** the part shows the flat's *Tuloutettu* from `1.1.2026` and its latest *Rahastoitu* from `1.1.2028`, says that the flat's treatment on `1.1.2027` differs from the document and that the history can be changed only before `1.1.2026` or from `1.1.2028` onwards, with no button

#### Scenario: A start date between two periods that matches
- **WHEN** the flat's treatment is capitalised from `2026-01-01` and income-recognised from `2028-01-01`, Annika's first ownership period starts on `2025-01-01`, and the reading states capitalised, decided, from `2027-01-01`
- **THEN** the part shows the flat's *Rahastoitu* from `1.1.2026` and its latest *Tuloutettu* from `1.1.2028`, and says that the flat's treatment matches the document, with no button

#### Scenario: A capitalised treatment is suggested
- **WHEN** the flat has no treatment, and the reading states capitalised, decided
- **THEN** the part shows *Rahastoitu* and *Aseta käsittely*

#### Scenario: A proposed treatment is not suggested
- **WHEN** the reading of the invitation `Syysyhtiökokous 2025` states income-recognised, only proposed, with the sentence "Hallitus esittää, että osakkaiden lainaosuussuoritukset rahastoidaan ja rahoitusvastikkeet tuloutetaan yhtiön kirjanpidossa."
- **THEN** the part shows the sentence and says that the document only proposes the treatment, with no button

#### Scenario: A treatment not known to be decided is not suggested
- **WHEN** the reading states income-recognised, with no word on whether it was decided
- **THEN** the part says that the document doesn't say whether the treatment was decided, with no button

#### Scenario: No part without a treatment
- **WHEN** the reading of `Vastikkeet 2026` states no treatment
- **THEN** the card has no part *Rahoitusvastikkeen käsittely*

#### Scenario: Accepting the charges leaves the treatment
- **WHEN** the reading of an invoice suggests a new maintenance charge and states income-recognised, decided, on a flat with no treatment, and Annika selects *Hyväksy muutokset*
- **THEN** the maintenance charge is saved, the flat still has no treatment, and the part still shows *Aseta käsittely*

### Requirement: Setting the treatment a document suggests
*Aseta käsittely* and *Muuta käsittely* SHALL open the treatment form ("The financing charge treatment") of the flat with the document's treatment chosen, and with the month:
- the first of the month of the reading's start date, or the first month of the flat's first ownership period when that is later
- empty when the reading has no start date

The form SHALL say that the values were filled in from the document and that the user checks them against it before saving. Saving SHALL be setting the treatment by hand: its date rules, its history, its change ("Recording a flat's changes") and its notifications. Afterwards, and when the form is closed without saving, the user SHALL return to the document's details page.

The values SHALL come in the form's address. A treatment or month the form doesn't accept SHALL be ignored, leaving that field empty. Opened without them, the form SHALL be as before and return to the charge amounts page. Who may open the form and save SHALL NOT change.

#### Scenario: The form opens filled in
- **WHEN** Annika selects *Muuta käsittely* on the card of "A decided treatment differs from the flat's"
- **THEN** the treatment form opens with *Tuloutettu* chosen, the month empty, and a note that the values come from the document and are to be checked

#### Scenario: Saving returns to the document
- **WHEN** Annika chooses `1.1.2026` on that form and selects *Tallenna käsittely*
- **THEN** the document's details page opens, the part says that the flat's treatment matches the document, and the change history has *Rahoitusvastikkeen käsittely muutettu*

#### Scenario: Saving a date before the first period leaves nothing to offer
- **WHEN** the flat's treatment is income-recognised from `2027-07-01`, the reading states capitalised, decided, from `2027-01-01`, and Annika selects *Aseta käsittely* and *Tallenna käsittely* without changing the form
- **THEN** the document's details page opens, and the part shows the flat's *Rahastoitu* from `1.1.2027` and its latest *Tuloutettu* from `1.7.2027`, says that the flat's treatment matches the document, and has no button

#### Scenario: A start date from the document fills in the month
- **WHEN** the reading states income-recognised, decided, from `2026-07-15`, and Annika's first ownership period starts on `2025-03-01`
- **THEN** the form opens with *Tuloutettu* and `1.7.2026`

#### Scenario: A start before the ownership fills in the ownership's month
- **WHEN** the reading states income-recognised, decided, from `2025-01-01`, and Annika's first ownership period starts on `2025-03-15`
- **THEN** the form opens with `1.3.2025`

#### Scenario: Closing returns to the document
- **WHEN** Annika opens the form from the card and closes it without saving
- **THEN** the document's details page opens, and the flat's treatment hasn't changed

#### Scenario: A value the form doesn't accept is ignored
- **WHEN** the treatment form is opened with the treatment `tuloutettu` and the month `2026-13-01` in its address
- **THEN** the form opens with no treatment chosen and the month empty

### Requirement: Reading a housing company paper again
When the user's allowance cut a reading's pages below 12 and the provider read every page asked for ("The charge invoice card"), the card SHALL offer *Lue tekoälyllä uudelleen*, because the file may have more pages. It SHALL read the file again as "Reading a charge invoice" does, counting the allowance again, and SHALL replace the stored reading with the new one. The document's category SHALL be kept.

It SHALL be offered, and the server SHALL accept it, only while the reading is as it was read: no correction has been saved ("Correcting a charge invoice's reading", "Correcting a paper's summary") and no new charge has been created from it ("Accepting a charge invoice's changes"). Otherwise the card SHALL NOT show it, and the server SHALL refuse it with the reason `charge_invoice_changed`, sending nothing and counting nothing. A reading the allowance didn't cut SHALL NOT be read again, and a request to do so SHALL return the stored reading as "Reading a charge invoice" says.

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

#### Scenario: A paper with a corrected summary is not read again
- **WHEN** the allowance cut the reading of `Syysyhtiökokous 2025` short, and Annika saved a correction on *Korjaa tiivistelmä*
- **THEN** the card has no *Lue tekoälyllä uudelleen*, and a reading again sent to the server is refused with the reason `charge_invoice_changed`, and nothing is sent to the provider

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

### Requirement: A housing company paper's summary
The reading of a *Taloyhtiön paperi* ("Reading a charge invoice") SHALL also give, in the same request and from the same pages:
- **the summary**: at most 8 points of what a landlord who owns a flat in the building and rents it out needs to know and doesn't see in the charges or the treatment, the most important first. Each SHALL be a short sentence in the paper's own language, with whether it is decided, proposed or planned (also what is on a coming meeting's agenda), or for information, and the page it is on.
- **the dates**: each day the paper names on which something happens or must be done, still ahead when the paper was written, with the time when the paper gives one, what happens, in the paper's language, and the page. Not the paper's own date, a due date of the charges or the first day of a charge.

The summary SHALL be asked for renovations and repairs, planned, decided or done, and what they cost; permissions to collect extra charges; what the landlord or the tenant must do, and by when; visits to the flats; changes to keys, access or the property manager; and a coming general meeting. It SHALL be asked to leave out the monthly charges and their prices, how the financing charges or the loan share payments are booked, the year's result, dividends and the formalities of a meeting, contact details and reference numbers, general and seasonal advice, and people's names, and to be empty for a charge invoice with nothing else in it and for a paper with nothing that matters to a landlord. It SHALL be asked to keep the paper's own verb, so that what was decided is not told as done and what is proposed is not told as decided.

Every point and date SHALL be checked before it is stored, and one that fails SHALL be left out:
- a point whose text is empty or over 300 characters after trimming, or whose status is not decided, proposed or for information
- a date that is not a valid date, or whose description is empty or over 200 characters after trimming
- the points after the 8th and the dates after the 10th

A time that is not a valid `HH:MM` SHALL be stored as no time, and a page that is not between 1 and the pages the provider counted as no page. A summary or dates that don't have the shape asked SHALL be stored as none, and the rest of the reading as read.

A reading stored before the summary was read SHALL have none, and its document SHALL NOT be read again for one. Reading a paper again ("Reading a housing company paper again") SHALL replace its summary with the new reading's. A correction ("Correcting a charge invoice's reading") SHALL NOT change the summary; the summary has a correction of its own ("Correcting a paper's summary"). The summary SHALL NOT change the flat's data or the document's name, date or category.

**No Playwright test:** what is asked is the prompt and the checks are a pure function; Vitest covers them, and the browser tests of "The summary on the card" read stored summaries.

#### Scenario: A notice's summary is stored
- **WHEN** the reading of `Yhtiökokoustiedote 2026` gives the points "Lukitus uusitaan Abloy Easy -avaimilla; urakan kustannus on enintään 27 000 euroa." decided, page 1, and "Hallitukselle myönnettiin valtuudet tilata kameravalvonta piha-alueille." decided, page 1, and no dates
- **THEN** the stored reading holds the two points in that order, each decided and on page 1, and no dates

#### Scenario: The dates are stored with their times
- **WHEN** the reading of `Hallituksen tiedote 21.8.2026` gives the date `2026-09-08` at `17:00`, "Uusien kulkutunnisteiden jako kerhotilassa", page 1
- **THEN** the stored reading holds that date with the time `17:00`, its description and page 1

#### Scenario: A point too long is left out
- **WHEN** a reading gives a point of 301 characters and one of 40 characters
- **THEN** the stored summary holds only the point of 40 characters

#### Scenario: A ninth point is left out
- **WHEN** a reading gives nine points
- **THEN** the stored summary holds the first eight

#### Scenario: A date that isn't a day is left out
- **WHEN** a reading gives the dates `2026-09-31` and `2026-09-03` at `25:00`
- **THEN** the stored reading holds only `2026-09-03`, with no time

#### Scenario: A page beyond the pages read is no page
- **WHEN** the reading of a paper whose provider counted 12 pages gives a point on page 14
- **THEN** the point is stored with no page

#### Scenario: A summary of the wrong shape spoils nothing else
- **WHEN** the reading of `Vastikkeet 2026` gives its charges, and a summary that is a string instead of a list of points
- **THEN** the charges are stored as read, and the reading has no summary

#### Scenario: A reading from before the summary has none
- **WHEN** `Vastikkeet 2026` was read before the summary was read, and Annika opens it
- **THEN** the card shows no part *Tiivistelmä* and no *Lue tekoälyllä*, and nothing is sent to the provider

### Requirement: The summary on the card
The card ("The charge invoice card") of a paper whose reading has a summary or dates SHALL show them above the charges:
- the part *Tiivistelmä*: the points in the reading's order, each with its status as *Päätetty*, *Ehdotettu* or *Tiedoksi*, and its page as *s. 4* when it has one
- the part *Päivämäärät*: the dates by day and then by time, those without a time first, each with the day formatted for the reader's language, the time when it has one, what happens and its page; also days that have passed since
- below them, a line saying that the summary was made by AI from the pages read, may be wrong, and is to be checked from the paper; when it has been corrected, also that
- *Korjaa tiivistelmä* ("Correcting a paper's summary")

The points and the dates SHALL be shown as read or corrected, not translated, the same for everyone who sees the card, and as plain text. A part with nothing in it SHALL NOT be shown, and a reading with neither SHALL show the card as it is without a summary. The summary SHALL be seen by those who see the card ("Charge invoice reading comes with Kotivalo Plus"), and by no one else.

#### Scenario: The card shows a notice's summary
- **WHEN** Annika opens `Yhtiökokoustiedote 2026`, whose reading has two points, both decided and on page 1, and no dates
- **THEN** the card shows the part *Tiivistelmä* with the two points in order, each with *Päätetty* and *s. 1*, above what it says of the charges, the line that the summary was made by AI and is to be checked from the paper, and no part *Päivämäärät*

#### Scenario: The dates are in order
- **WHEN** the reading of `Hallituksen tiedote 21.8.2026` has the dates `2026-09-08` at `17:00` "Uusien kulkutunnisteiden jako" and `2026-09-03` "Huoneisto-ovien kuntotarkastus"
- **THEN** the part *Päivämäärät* shows `3.9.2026` with "Huoneisto-ovien kuntotarkastus" first, and then `8.9.2026` `klo 17.00` with "Uusien kulkutunnisteiden jako"

#### Scenario: An invoice without a summary shows none
- **WHEN** Annika opens a charge invoice whose reading has no points and no dates
- **THEN** the card has no part *Tiivistelmä*, no part *Päivämäärät* and no line about the summary

#### Scenario: A co-owner sees the same summary
- **WHEN** Jussi, a co-owner of `Kuusikuja 3 B 12` who uses the app in English, opens its `Yhtiökokoustiedote 2026`, whose reading has a point in Finnish, decided, on page 1
- **THEN** the card shows the point in Finnish as read, with *Decided* and *p. 1*

#### Scenario: A member without recording rights sees no summary
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, opens its `Yhtiökokoustiedote 2026`
- **THEN** the page shows the document's details without the card or the summary

#### Scenario: A point is shown as plain text
- **WHEN** a reading has the point `<b>Huom</b> pihatalkoot`
- **THEN** the card shows the text `<b>Huom</b> pihatalkoot` as it is, with no bold text

### Requirement: Correcting a paper's summary
*Korjaa tiivistelmä* below the summary ("The summary on the card") SHALL open the page *Korjaa tiivistelmä* of the document, for those who may record on the flat. It SHALL show:
- each point with its text and its status (*Päätetty*, *Ehdotettu*, *Tiedoksi*) to change, and *Poista*
- each date with its day, its time, which may be left empty, and its description to change, and *Poista*

The page number SHALL be shown and kept as it was read. The page SHALL NOT offer adding a point or a date, and the server SHALL refuse one that the stored summary doesn't have. The same limits hold as for a reading: a point's text is required and at most 300 characters, a description required and at most 200, a day a valid date and a time a valid `HH:MM`. A value that fails SHALL be told under its field, and nothing SHALL be stored.

*Tallenna tiivistelmä* SHALL store the changes and the removals at once and return to the document's details page; leaving the page without saving SHALL change nothing. The corrected summary SHALL be shown to everyone who sees the card. When every point and date has been removed, the card SHALL be as it is without a summary.

A save SHALL be refused, storing nothing:
- with the reason `paper_changed`, when the document's reading has changed since the page was opened, by a correction, an accept or a new reading
- as setting a charge refuses, when the user may not record on the flat
- with the reason `document_not_found`, when the document is no longer a *Taloyhtiön paperi* with a summary

Correcting the summary SHALL NOT change what was read of the charges or the treatment, count as checking the charges ("A checked sum allows accepting"), change the flat's data or be a change of the flat ("Recording a flat's changes"). It SHALL send nothing to the provider and log `charge_invoice.summary_corrected` at `info` with the flat's and the document's ids and no text.

#### Scenario: Correcting a wrong year
- **WHEN** the summary of `Yhtiökokouksen pöytäkirja 21.4.2026` has the point "Julkisivun kuntotutkimus tehdään vuonna 2025.", for information, on page 1, and Annika changes `2025` to `2027` on *Korjaa tiivistelmä* and saves
- **THEN** the card shows "Julkisivun kuntotutkimus tehdään vuonna 2027." with *Tiedoksi* and *s. 1*, and says that the summary has been corrected

#### Scenario: Changing a point's status
- **WHEN** Annika changes a point from *Päätetty* to *Ehdotettu* and saves
- **THEN** the card shows the point with *Ehdotettu*

#### Scenario: Removing a point
- **WHEN** the summary has two points, and Annika removes the first and saves
- **THEN** the card shows only the second

#### Scenario: Correcting a date
- **WHEN** the date `2026-09-08` at `17:00` is changed to `2026-09-09` with no time, and saved
- **THEN** the card shows `9.9.2026` with the description and no time

#### Scenario: Removing everything
- **WHEN** Annika removes every point and date and saves
- **THEN** the card has no part *Tiivistelmä*, no part *Päivämäärät* and no line about the summary, and still shows what was read of the charges

#### Scenario: An empty point is not saved
- **WHEN** Annika empties a point's text and selects *Tallenna tiivistelmä*
- **THEN** the page says under the field that the text is required, and the stored summary is as it was

#### Scenario: A co-owner's correction is not overwritten
- **WHEN** Annika opens *Korjaa tiivistelmä*, Jussi saves his correction of the same summary, and Annika saves hers
- **THEN** hers is refused with the reason `paper_changed`, and the summary is as Jussi saved it

#### Scenario: A point can't be added
- **WHEN** a save with a third point is sent to the server for a summary of two points
- **THEN** it is refused, and the stored summary is as it was

#### Scenario: Correcting the summary doesn't check the charges
- **WHEN** a charge invoice's lines don't add up to its total, and Annika corrects its summary
- **THEN** the card still has no *Hyväksy muutokset*

#### Scenario: A member without recording rights can't correct a summary
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, sends a correction of its paper's summary to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: The invoice's charges compared on wide screens
In a window 1200 px or wider, the card of a read charge invoice SHALL show, for each of its periods that is compared with the flat's charges, a table with a row for each line: the charge, the flat's monthly amount in Kotivalo, the amount on the invoice and the difference. The flat's amount SHALL be that of the month the period is compared in, for a per-occupant charge times the occupants of that month. A line without a charge in Kotivalo SHALL have no amount in Kotivalo and no difference. A row with the sums SHALL be shown when every line has an amount and is one of the flat's monthly charges or a new one: not when a line needs a choice, is left out by the user or is not a monthly charge, such as an extra maintenance charge. The table SHALL only show: what is suggested and accepted SHALL be as without it. A paper that is not a charge invoice SHALL have no table, and neither SHALL a narrower window.

#### Scenario: The changes of a charge invoice in a table
- **GIVEN** a flat with a maintenance charge of 214 €, a financing charge *Putkiremontti* of 86 € and a water charge of 22 € per occupant with two occupants
- **WHEN** Annika opens in a window of 1280 × 800 px a read charge invoice with a maintenance charge of 228 €, a financing charge of 86 € and a water charge of 48 €
- **THEN** the table shows `214,00 €`, `228,00 €` and `+14,00 €` for the maintenance charge, *Ei muutosta* for *Putkiremontti*, `44,00 €`, `48,00 €` and `+4,00 €` for the water charge, and the sums `344,00 €`, `362,00 €` and `+18,00 €`

#### Scenario: A line without a charge in Kotivalo
- **WHEN** the invoice also has a line for a telecom charge of 7 € that the flat doesn't have
- **THEN** its row shows `7,00 €` on the invoice and no amount in Kotivalo and no difference

#### Scenario: A line that needs a choice leaves the sums out
- **WHEN** a line of the invoice could be either of the flat's two financing charges
- **THEN** its row shows only the invoice's amount, and the table has no row with the sums

#### Scenario: A line that is not a monthly charge leaves the sums out
- **WHEN** the invoice also has an extra maintenance charge of 228 €
- **THEN** its row shows only the invoice's amount, and the table has no row with the sums

#### Scenario: Accepting changes nothing else than without the table
- **WHEN** Annika accepts the changes of that invoice
- **THEN** the same changes are saved as before, and the table shows no change for them

