## MODIFIED Requirements

### Requirement: Choosing whose figures
The year summary SHALL have a *Kenen luvut* selector under the year when the year has at least one owner other than the user. Without one, every flat in the summary is the user's alone and the whole flats equal the own share, so the selector SHALL NOT be shown, unless another person or the whole flats are chosen: then it SHALL be shown, so the user can return to their own share. The selector SHALL open a sheet with:
- *Oma osuutesi*, the default, with the number of flats in the own summary
- every other person who had a share above 0 on at least one day of the year, up to today in the current year, in a flat the user has access to, archived flats included, with the number of such flats. A person whose share ended during the year is listed too. A chosen person without a share in the year SHALL be listed with 0 flats, so the choice stays marked.
- *Kaikkien osuudet (100 %)*, with the number of flats in the whole flats ("The whole flats")

Names SHALL be shown in their stored form, never inflected. The choice SHALL be in the URL, `?person=<user id>` or `?person=whole`, and SHALL be kept when moving to another year, to a flat's form 7H page and back. Choosing *Oma osuutesi* SHALL remove `person` from the URL. A person in the URL who has no share that year in the user's flats SHALL show that they had no ownership share in the flats the user sees that year. A `person` that is no owner of any of the user's flats in any year SHALL open the own share.

#### Scenario: The sheet lists the year's owners
- **WHEN** Annika and Mikko own 5000 basis points each of `Kuusikuja 3 B 12` in 2025, Jussi owned 5000 basis points of `Koivupolku 7 A 4` until `2025-06-30`, and Annika opens the selector on 2025
- **THEN** the sheet lists *Oma osuutesi*, Mikko with 1 flat, Jussi with 1 flat and *Kaikkien osuudet (100 %)*, with *Oma osuutesi* chosen

#### Scenario: No selector for a sole owner
- **WHEN** Annika alone owns all her flats in 2025
- **THEN** the year summary of 2025 shows no selector

#### Scenario: The choice follows the year and the flat
- **WHEN** Annika has chosen Mikko on 2025, moves to 2024, opens `Kuusikuja 3 B 12` and selects Back
- **THEN** the URLs are `/year-summary?year=2024&person=<Mikko's id>`, `/year-summary/<its id>?year=2024&person=<Mikko's id>` and again the first

#### Scenario: A person without a share that year
- **WHEN** Annika has chosen Jussi, whose 5000 basis points of `Koivupolku 7 A 4` ended on `2025-06-30`, and moves to 2026
- **THEN** the page says that Jussi had no ownership share in the flats she sees in 2026, shows no cards, and offers the selector with Jussi chosen

#### Scenario: An unknown person in the URL
- **WHEN** Annika opens `/year-summary?year=2025&person=someone-else`, and that id owns none of her flats
- **THEN** the page shows her own share

### Requirement: The whole flats
With *Kaikkien osuudet (100 %)* chosen, the year summary SHALL show a card for each flat the user has access to, archived flats included, that had an owner with a share above 0 on at least one day of the year, up to today in the current year. Flats in which the user's own share is 0 % are included too. The figures SHALL be computed as the own share's, with the sum of all owners' shares on each date in place of the user's, which is 100 % whenever the flat is owned. Each card SHALL show the owners with their shares at the end of the year, or at the end of their period, instead of the user's share. The page SHALL say that the figures are not reported as such, because each owner reports their own share on form 7H. The share changed check SHALL NOT be shown for the whole flat.

#### Scenario: The whole flats include a flat without the own share
- **WHEN** Annika and Mikko own 5000 basis points each of `Kuusikuja 3 B 12` in 2025, Annika has a 0 % share of `Hallilantie 12 B 8`, which Mikko owns alone, and Annika chooses *Kaikkien osuudet (100 %)* on 2025
- **THEN** the page shows cards for both flats, `Kuusikuja 3 B 12` with "Annika 50 % · Mikko Virtanen 50 %", and the note that the figures are not reported as such

#### Scenario: The whole flat counts every owner's share
- **WHEN** `Kuusikuja 3 B 12` is owned by Annika and Mikko at 5000 basis points each, and the rent of 89000 cents is paid on `2025-02-03`
- **THEN** its whole flat row 2.1 counts `890,00 €` for that payment

#### Scenario: An owner change in the middle of the year
- **WHEN** Jussi owned 5000 basis points of `Koivupolku 7 A 4` until `2025-06-30`, Annika the other 5000 and all of it from `2025-07-01`
- **THEN** the whole flat card shows "Annika 100 % · Jussi Laine 50 %", and no share changed chip

### Requirement: The whole flat's page
The form 7H page of a flat with `person=whole` SHALL show the flat as a whole for checking, not for filing. It SHALL show:
- the flat's address, the year and that it is the whole flat at 100 %
- a note that the figures are not reported as such
- the checks of the flat, without the share changed check
- an *Omistajat* card with each owner who had a share in the year: their name, their share at the end of the year or of their period, and their row 2.1, each opening that owner's form 7H page (`person=<their id>`, or no `person` for the user)
- rows 2.1–2.5 at 100 %, with their parts, without copy buttons
- the Not on form 7H card

It SHALL NOT show the flat details card or any copy button. Back SHALL return to the whole flats of the same year.

#### Scenario: The whole flat's rows and owners
- **WHEN** Annika and Mikko own 5000 basis points each of `Kuusikuja 3 B 12` in 2025, the rent of 89000 cents is paid on `2025-02-03`, and Annika opens it with *Kaikkien osuudet (100 %)* chosen
- **THEN** the page shows the owners Annika and Mikko Virtanen at 50 % each, row 2.1 at 100 %, and no copy button

#### Scenario: Opening an owner from the whole flat
- **WHEN** Annika selects Mikko Virtanen in the *Omistajat* card
- **THEN** his form 7H page of the flat opens with `person=<Mikko's id>` and the same year

### Requirement: Downloading the year summary as a PDF
The year summary page SHALL have a *Lataa PDF* button under the intro card, or in the column on the right in a window 1200 px or wider ("The year summary as a table on wide screens"), whenever the year has at least one flat in the summary. Selecting it SHALL build one PDF of the shown year for the chosen holder, the own share, another owner or the whole flats ("Choosing whose figures"), in the browser, and download it. While the PDF is being built, the button SHALL say so and be disabled. Once the file is downloaded, the page SHALL show a notice with the file name. When building it fails, the page SHALL say that the PDF could not be made and the button SHALL work again.

The file name SHALL be `<app>-<year summary>-<year>` in the user's language, followed by the holder for another owner (their name in lower case, letters and digits only, words joined by hyphens) or for the whole flats, and `.pdf`. In Finnish: `kotivalo-vuosiyhteenveto-2025.pdf`, `kotivalo-vuosiyhteenveto-2025-mikko-virtanen.pdf` and `kotivalo-vuosiyhteenveto-2025-kaikkien-osuudet.pdf`.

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

### Requirement: The whole flats' PDF
With the whole flats chosen, the PDF SHALL show the whole flats at 100 % for checking ("The whole flats"):
- every page SHALL carry a band saying that the figures are for checking and are not reported as such, because each owner reports their own share on form 7H
- the cover's table SHALL show each flat's owners with their shares at the end of the year or of their period, in place of a share
- each flat's page SHALL show the owners with their shares and row 2.1, rows 2.1–2.5 at 100 % with their parts, the checks without the share change, and the Not on form 7H card
- the flat details form 7H asks for SHALL NOT be shown

**No Playwright test:** a browser test can only see that a PDF was downloaded; the pages' content is checked from the PDF's document model in Vitest.

#### Scenario: The whole flats' cover
- **WHEN** Annika and Mikko Virtanen own 5000 basis points each of `Kuusikuja 3 B 12` in 2025, and Annika makes the whole flats' PDF of 2025
- **THEN** the cover says "Kaikkien osuudet (100 %)", lists `Kuusikuja 3 B 12` with `Annika Kotivalo 50 % · Mikko Virtanen 50 %`, and every page has the band

#### Scenario: The whole flat's page
- **WHEN** the rent payments of `Kuusikuja 3 B 12` are 979000 cents in 2025
- **THEN** its page shows row 2.1 `9 790,00 €`, the owners with `4 895,00 €` each, and no flat details
