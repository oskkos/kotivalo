## MODIFIED Requirements

### Requirement: A housing charge invoice on the entry form
When the reading tells a housing charge invoice, the form SHALL fill in nothing. The card SHALL say that the charges are computed from the flat's charge amounts and are not recorded as expenses, and that the invoice can be added to the flat's documents, where Kotivalo Plus reads its charges ("Reading a charge invoice"). It SHALL have the link *Lisää asunnon dokumentteihin*, which opens the flat's new document page with the kind *Taloyhtiön paperi*, the category *Vastikeilmoitus tai -lasku* and the chosen file ("Adding a document"), so the file isn't chosen again. The file SHALL be read there when the page opens, if the switch is on ("Filling in a document from its paper"). The file SHALL stay attached, so the user may still save an entry of their own with it. When the new document page is reloaded, the file SHALL be chosen again there.

#### Scenario: A housing charge invoice is pointed to the documents
- **WHEN** Annika has Plus and attaches to a new expense on `Koivupolku 7 A 4` a photo of As Oy Koivupolku 7's invoice of the maintenance charge `228,00 €`, a water fee of `48,00 €` and the financing charge `93,10 €`
- **THEN** no field is filled in, the card says that charges are computed from the flat's charge amounts and are not recorded as expenses, and the photo stays attached

#### Scenario: The link opens a new document of the right kind
- **WHEN** the card shows a housing charge invoice of `Koivupolku 7 A 4` and Annika selects *Lisää asunnon dokumentteihin*
- **THEN** the new document page of `Koivupolku 7 A 4` opens with the kind *Taloyhtiön paperi* and the category *Vastikeilmoitus tai -lasku*

#### Scenario: The link brings the file along
- **WHEN** Annika chose the photo `vastikelasku.jpg` on a new expense, the card shows a housing charge invoice, and she selects *Lisää asunnon dokumentteihin*
- **THEN** the new document page shows `vastikelasku.jpg` as the file and reads it, the name and the date are filled in from it, and the saved document's card shows its charges
