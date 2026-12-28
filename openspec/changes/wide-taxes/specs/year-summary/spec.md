## ADDED Requirements

### Requirement: The year summary as a table on wide screens
In a window 1200 px or wider, the year summary page SHALL show its flats in a table instead of cards, in address order, for every choice of person. Each flat's row SHALL show:
- the address, and under it what its card shows: the housing company and its Business ID, the share (for the whole flats, the owners with their shares) and the checks
- the amounts of rows 2.1, 2.2, 2.3, 2.4 and 2.5, each in a column with the row's number and name
- the result, row 2.1 minus rows 2.2–2.5, in a column that says it is not on form 7H ("Rental income after costs")

The last row SHALL show each column's total. Selecting a flat's row or its address SHALL open its form 7H page for the same year and the same choice of person. A table wider than its place SHALL scroll in its own box, not the page.

*Lataa PDF*, the rental income after costs card and *Muista veroilmoituksessa* SHALL be in a column on the right of the table. In a narrower window the page SHALL have the cards and no table.

#### Scenario: The flats in a table beside the result
- **WHEN** a signed-in user with the flats `Hallilantie 12 B 8`, `Koivupolku 7 A 4`, `Kuusikuja 3 B 12` and `Rantatie 15 C 21` opens the year summary in a window of 1280 × 800 px
- **THEN** a table lists the four flats in that order and their total, *Vuokratulot kulujen jälkeen* and *Lataa PDF* are on the right of it, and the page does not scroll sideways

#### Scenario: The rows and the result of a flat
- **WHEN** the owner of 10000 basis points of `Kuusikuja 3 B 12` all of 2025, whose maintenance charge is 20000 cents a month and who has no other entries, opens 2025 in a window of 1280 × 800 px
- **THEN** the flat's row shows `2 400,00 €` for row 2.2, `0,00 €` for the other rows and the result `−2 400,00 €`

#### Scenario: Opening a flat from its row
- **WHEN** the owner of `Kuusikuja 3 B 12` selects its row in the table of 2025
- **THEN** `/year-summary/<its id>?year=2025` opens

#### Scenario: A narrower window has the cards
- **WHEN** the owner of `Kuusikuja 3 B 12` opens the year summary in a window of 1100 × 800 px
- **THEN** the page shows the flat's card and no table

## MODIFIED Requirements

### Requirement: The year summary page
A signed-in user SHALL be able to open the year summary page `/year-summary` from Taxes in the bottom bar. It SHALL show one year at a time, chosen with previous and next year buttons ("The year the summary opens on"), with the year in the URL (`?year=2025`). It SHALL show the user's own share unless another person or the whole flats are chosen ("Choosing whose figures"). For the own share, the page SHALL show a card for each flat in the summary ("Flats in the year summary"), in address order. Each card SHALL show the address, the housing company's name and Business ID, or the one of them that is given (with neither, the card SHALL leave the line out, because the chip *Taloyhtiön tiedot puuttuvat* says so), the user's share, row 2.1 and the sum of rows 2.2–2.5 ("Form 7H rows of the own share"), and a chip for each check ("Checks in the year summary"). Selecting a card SHALL open the flat's form 7H page for the same year. In a window 1200 px or wider the flats SHALL be a table instead of cards ("The year summary as a table on wide screens"). Flats the user can see but which are not in the summary SHALL be named in a "Not included" note, with the reason that the user had no share in them that year. The note SHALL also say that loan interest is not on form 7H. For the current year the heading SHALL name the months counted so far, e.g. "tammi–marras". When no flat is in the summary, the page SHALL say that the user had no ownership share in any flat that year, and still offer the selector when the year has owners to choose. When the user sees no flat at all, the empty page SHALL also offer *Lisää asunto*, opening the add flat form ("Adding a flat").

#### Scenario: The cards of the flats owned in the year
- **WHEN** Annika owns 5000 basis points of `Kuusikuja 3 B 12` and `Rantatie 15 C 21`, and opens Taxes and the year 2025
- **THEN** the page shows a card for each flat with its row 2.1 and the sum of rows 2.2–2.5 of her share, and selecting `Kuusikuja 3 B 12` opens `/year-summary/<its id>?year=2025`

#### Scenario: A flat without a share is named, not summarised
- **WHEN** Annika also sees `Hallilantie 12 B 8` with a share of 0 basis points all of 2025
- **THEN** the page has no card for `Hallilantie 12 B 8`, and the "Not included" note names it

#### Scenario: No share in any flat
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` without a share, opens Taxes for 2025, and Annika owned all of it that year
- **THEN** the page says he had no ownership share in any flat that year, shows no cards, offers the selector with Annika and the whole flats, and offers no *Lisää asunto*

#### Scenario: Moving to the previous year
- **WHEN** Annika has owned `Kuusikuja 3 B 12` since `2024-05-01`, and selects the previous year on 2025
- **THEN** the page shows 2024 with the card of `Kuusikuja 3 B 12`, and the URL has `?year=2024`

#### Scenario: A card without housing company details
- **WHEN** Annika owns 5000 basis points of `Rantatie 15 C 21`, which has no housing company name, Business ID or apartment number, and opens Taxes for 2025
- **THEN** its card shows the chip *Taloyhtiön tiedot puuttuvat* and no line that the housing company and its Business ID are missing

#### Scenario: A card with only the housing company's name
- **WHEN** `Rantatie 15 C 21` has the housing company `As Oy Rantatie 15` and no Business ID
- **THEN** its card shows "As Oy Rantatie 15 · Y-tunnus puuttuu" and the chip *Taloyhtiön tiedot puuttuvat*

#### Scenario: A user without flats is offered to add one
- **WHEN** a user who sees no flat and never owned one opens Taxes
- **THEN** the page says they had no ownership share in any flat that year, and *Lisää asunto* opens the add flat form

### Requirement: Rental income after costs
The rental income after costs SHALL be row 2.1 minus rows 2.2–2.5 of the holder's share, computed from the year summary's figures and never stored. CONCEPT.md §4.5 notes that form 7H itself asks for no profit or loss, so wherever it is shown it SHALL be marked as not a form 7H value and SHALL have no copy button.
- **The year summary page:** whenever the summary has at least one flat card, a card under the flat cards, or beside their table ("The year summary as a table on wide screens"), SHALL show the cards' row 2.1 summed, rows 2.2–2.5 summed, and the rental income after costs. This applies for every holder: the own share, another owner and the whole flats. The card also carries the estimate ("The capital income tax estimate").
- **A flat's form 7H page:** for the own share and another owner, a line under row 2.5 SHALL show the flat's rental income after costs.

#### Scenario: The rental income after costs of the year
- **WHEN** Annika owns 5000 basis points of `Kuusikuja 3 B 12` and `Rantatie 15 C 21` in 2025, row 2.1 of her share is 489500 and 381600 cents, and rows 2.2–2.5 sum to 225500 and 224800 cents
- **THEN** the card under the cards of 2025 shows `8 711,00 €`, `4 503,00 €` and the rental income after costs `4 208,00 €`

#### Scenario: The rental income after costs of a flat
- **WHEN** Annika opens the form 7H page of `Kuusikuja 3 B 12` of 2025, with row 2.1 of 489500 cents and rows 2.2–2.5 summing to 225500 cents
- **THEN** the line under row 2.5 shows `2 640,00 €` with no copy button, and says that it is not on form 7H

#### Scenario: No card without flats
- **WHEN** Jussi, a member without a share, opens the summary of 2025
- **THEN** the page has no rental income after costs card

### Requirement: Downloading the year summary as a PDF
The year summary page SHALL have a *Lataa PDF* button under the intro card, or in the column on the right in a window 1200 px or wider ("The year summary as a table on wide screens"), whenever the year has at least one flat in the summary. Selecting it SHALL build one PDF of the shown year for the chosen holder, the own share, another owner or the whole flats ("Choosing whose figures"), in the browser, and download it. While the PDF is being built, the button SHALL say so and be disabled. Once the file is downloaded, the page SHALL show a notice with the file name. When building it fails, the page SHALL say that the PDF could not be made and the button SHALL work again.

The file name SHALL be `<app>-<year summary>-<year>` in the user's language, followed by the holder for another owner (their name in lower case, letters and digits only, words joined by hyphens) or for the whole flats, and `.pdf`. In Finnish: `kotivalo-vuosiyhteenveto-2025.pdf`, `kotivalo-vuosiyhteenveto-2025-mikko-virtanen.pdf` and `kotivalo-vuosiyhteenveto-2025-koko-asunnot.pdf`.

The PDF's figures SHALL be the same as the year summary's and the form 7H pages' for that year and holder. The PDF SHALL be made in the user's language with the app's formats ("Formatting" in CLAUDE.md).

#### Scenario: Downloading the own share's PDF
- **WHEN** Annika owns 10000 basis points of `Kuusikuja 3 B 12` all of 2025, her language is Finnish, and she selects *Lataa PDF* on the 2025 summary
- **THEN** a file `kotivalo-vuosiyhteenveto-2025.pdf` is downloaded, it is a PDF, and the page shows that it was downloaded

#### Scenario: The PDF follows the chosen holder
- **WHEN** Annika has chosen Mikko Virtanen on 2025 and selects *Lataa PDF*
- **THEN** the file is `kotivalo-vuosiyhteenveto-2025-mikko-virtanen.pdf`, and its figures are Mikko's

#### Scenario: No PDF without flats in the summary
- **WHEN** Jussi, a member without a share, opens the summary of 2025 for his own share
- **THEN** the page has no *Lataa PDF* button

#### Scenario: Building the PDF fails
- **WHEN** the PDF library can't be loaded
- **THEN** the page says that the PDF could not be made, and *Lataa PDF* can be selected again
