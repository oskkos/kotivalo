## MODIFIED Requirements

### Requirement: What a charge invoice reading holds
The reading SHALL tell the document's kind:
- a charge invoice: an invoice of one flat's or space's monthly charges, for one month or many, also when the file holds a notice behind it
- a charge notice: tells the charges decided, usually after a general meeting, without an invoice
- a charge proposal: an invitation to a general meeting or a budget, where the charges are only proposed
- something else

It SHALL hold the housing company's name and the unit as printed, and for each period on the document its first and last day, its monthly total and its lines, each with its type (*maintenance*, *extra maintenance*, *financing*, *water*, *telecom*, *sauna*, *parking*, *project*, *other*), its printed name, its unit price, what that price is for (such as a person or a cubic metre), its quantity and its monthly amount. It SHALL NOT hold names of people, addresses, reference numbers or account numbers.

It SHALL also hold the financing charge treatment that the document states for the monthly financing charges, not for the one-off loan share payments (*lainaosuussuoritukset*):
- the treatment: income-recognised (*tuloutetaan*), capitalised (*rahastoidaan*) or not stated
- whether the general meeting decided it, only proposed it, or the document doesn't say
- the date it starts from, only when the document prints one
- the sentence it is stated in, word for word

The treatment SHALL be read in the same request as the charges, from the same pages, at no extra cost to the allowance.

Every value SHALL be checked before it is stored, and one that fails SHALL be stored as unknown:
- an amount or a unit price that is not whole cents, below 0 or above 99 999,99 €
- a date that is not a valid date
- a name or a unit over 100 characters after trimming
- a price basis that is not one the reading knows
- a treatment's sentence that is missing or over 500 characters after trimming, which makes the treatment not stated

A line whose monthly amount is 0 SHALL be left out. An answer the app can't parse SHALL be stored as a document with no charges and no treatment, and `charge_invoice.answer_invalid` logged at `warn`.

A reading stored before the treatment was read SHALL have no treatment, and its document SHALL NOT be read again.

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
- **THEN** the reading is stored as a document with no charges and no treatment, and `charge_invoice.answer_invalid` is logged at `warn` with the flat's and the document's ids

#### Scenario: The reading goes with its document
- **WHEN** Annika deletes `Vastikkeet 2026`, which has a reading
- **THEN** no reading of it is stored

#### Scenario: A notice's treatment is stored with its sentence
- **WHEN** the reading of `Yhtiökokoustiedote 2026` gives the treatment `income`, decided, no start date, and the sentence "Päätettiin hallituksen esityksen mukaan, että vuonna 2026 vastaanotettavat lainaosuussuoritukset rahastoidaan ja kuukausittain maksettavat pääomavastikkeet tuloutetaan."
- **THEN** the stored reading holds the treatment income-recognised, decided, with no start date, and that sentence

#### Scenario: A treatment without its sentence is not stated
- **WHEN** the reading gives the treatment `fund`, decided, and no sentence
- **THEN** the stored reading's treatment is not stated

#### Scenario: A treatment's start date is checked
- **WHEN** the reading gives the treatment `income`, decided, from `2026-02-30`, with its sentence
- **THEN** the stored treatment is income-recognised with no start date

#### Scenario: A reading from before the treatment has none
- **WHEN** `Vastikkeet 2026` was read before the treatment was read, and Annika opens it
- **THEN** the card shows no part *Rahoitusvastikkeen käsittely* and no *Lue vastikkeet*, and nothing is sent to the provider

### Requirement: The charge invoice card
The details page of a document of the kind *Vastikeilmoitus tai -lasku* SHALL have a card *Vastikkeet laskulta* below the document's details, for those offered the reading ("Charge invoice reading comes with Kotivalo Plus"). With a reading, it SHALL show:
- for a charge invoice with changes: each change with the charge's name, the old and the new monthly amount, the month it starts from, or that it is a correction, a new charge or a one-off month; then the mentions, the warnings and the reasons there is no one-step accept; then *Hyväksy muutokset* when there is a one-step accept, and *Korjaa* ("Correcting a charge invoice's reading")
- for a charge invoice without changes: that the flat's charges are up to date with the invoice, or that the invoice is older than them, with the mentions, and *Korjaa*; when a line or a period couldn't be compared, only the mentions and the reasons there is no one-step accept, not that the charges are up to date
- for a charge notice: that charges are suggested from the charge invoice, not from a notice's unit prices
- for a charge proposal, something else, or a charge invoice on which no charges were found: that the document doesn't give the flat's charges
- whatever the kind, when the reading states a financing charge treatment: the part *Rahoitusvastikkeen käsittely* ("The financing charge treatment from a document"), below the charges
- when four pages were read: that only the first four pages of the file were read

The card SHALL say that changes are set as new amounts from the month shown, and that an accepted change is undone on the *Vastikkeet* or *Käyttömaksut* page.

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
- **WHEN** the reading of `Kuntotarkastus 2026` is something else
- **THEN** the card says that the document doesn't give the flat's charges

#### Scenario: Only four pages were read
- **WHEN** the reading of a PDF of six pages counted four pages
- **THEN** the card says that only the first four pages of the file were read

#### Scenario: A notice with a treatment shows both parts
- **WHEN** the reading of `Yhtiökokoustiedote 2026` is a charge notice that states the treatment income-recognised, decided
- **THEN** the card says that charges are suggested from the charge invoice, and below it shows the part *Rahoitusvastikkeen käsittely*

## ADDED Requirements

### Requirement: The financing charge treatment from a document
When a document's reading states a treatment ("What a charge invoice reading holds"), the card SHALL show the part *Rahoitusvastikkeen käsittely* with the sentence in quotation marks, the treatment the document gives (*Tuloutettu* or *Rahastoitu*), and the flat's latest treatment period ("The financing charge treatment") with its start date, or that none is set. It SHALL say, with the latest period as the flat's treatment:
- decided, and the flat has no treatment or a different one: *Aseta käsittely* when none is set, *Muuta käsittely* otherwise ("Setting the treatment a document suggests")
- decided, and the flat's treatment is the same: that the flat's treatment matches the document, with no button
- only proposed: that the document only proposes the treatment, and that it is set once the general meeting has decided it, with no button
- the document doesn't say whether it was decided: that, with no button

The treatment SHALL be suggested on its own, never with the charges: *Hyväksy muutokset* SHALL NOT set it, and the charges' one-step accept SHALL NOT depend on it. When the reading states no treatment, the card SHALL have no such part.

#### Scenario: A decided treatment differs from the flat's
- **WHEN** `Koivupolku 7 A 4` has the treatment capitalised from `2025-01-01`, and the reading of `Yhtiökokoustiedote 2026` states income-recognised, decided, with its sentence
- **THEN** the part shows the sentence, *Tuloutettu*, the flat's *Rahastoitu* from `1.1.2025`, and *Muuta käsittely*

#### Scenario: A decided treatment on a flat without one
- **WHEN** `Koivupolku 7 A 4` has the financing charge `Putkiremontti` 8600 cents from `2025-03-01` and no treatment, and the reading states income-recognised, decided
- **THEN** the part says that the flat has no treatment set, and shows *Aseta käsittely*

#### Scenario: The flat's treatment matches the document
- **WHEN** the flat's treatment is income-recognised from `2026-01-01`, and the reading states income-recognised, decided
- **THEN** the part says that the flat's treatment matches the document, with no button

#### Scenario: The latest period is the one compared
- **WHEN** today is `2026-12-25`, the flat's treatment is income-recognised from `2025-01-01` and capitalised from `2027-01-01`, and the reading states income-recognised, decided
- **THEN** the part shows the flat's *Rahastoitu* from `1.1.2027`, and *Muuta käsittely*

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
