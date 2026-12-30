## MODIFIED Requirements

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
