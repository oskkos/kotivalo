## MODIFIED Requirements

### Requirement: The year summary page
A signed-in user SHALL be able to open the year summary page `/year-summary` from Taxes in the bottom bar. It SHALL show one year at a time, chosen with previous and next year buttons ("The year the summary opens on"), with the year in the URL (`?year=2025`). It SHALL show the user's own share unless another person or the whole flats are chosen ("Choosing whose figures"). For the own share, the page SHALL show a card for each flat in the summary ("Flats in the year summary"), in address order. Each card SHALL show the address, the housing company's name and Business ID, or the one of them that is given (with neither, the card SHALL leave the line out, because the chip *Taloyhtiön tiedot puuttuvat* says so), the user's share, row 2.1 and the sum of rows 2.2–2.5 ("Form 7H rows of the own share"), and a chip for each check ("Checks in the year summary"). Selecting a card SHALL open the flat's form 7H page for the same year. Flats the user can see but which are not in the summary SHALL be named in a "Not included" note, with the reason that the user had no share in them that year. The note SHALL also say that loan interest is not on form 7H. For the current year the heading SHALL name the months counted so far, e.g. "tammi–marras". When no flat is in the summary, the page SHALL say that the user had no ownership share in any flat that year, and still offer the selector when the year has owners to choose. When the user sees no flat at all, the empty page SHALL also offer *Lisää asunto*, opening the add flat form ("Adding a flat").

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
