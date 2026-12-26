## MODIFIED Requirements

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

## ADDED Requirements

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
