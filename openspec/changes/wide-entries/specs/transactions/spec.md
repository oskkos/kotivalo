## ADDED Requirements

### Requirement: The entries as a table on wide screens
In a window 1200 px or wider, the entries page ("The entries page") SHALL show the chosen year's entries in one table instead of the lists by month, newest first, with the date, the category, the note, who logged the entry ("You" for oneself), whether it has a receipt and the signed amount, and a last row with their sum. *Uusi kirjaus* SHALL be at the top beside the years, for those who can record on the flat, and not at the bottom of the page.

When the year has entries of more than one category, buttons above the table SHALL show the entries of one category: *Kaikki* and each category that has entries, each with their number. The sum in the last row SHALL be that of the entries shown; the year's income and expenses SHALL stay those of the whole year. The choice SHALL be in the URL, `?category=insurance`; a category without entries in the year SHALL show them all. In a narrower window the buttons SHALL NOT be shown and every entry SHALL be listed.

#### Scenario: The entries in a table
- **WHEN** Annika, owner of `Kuusikuja 3 B 12` with, in the chosen year, an annual repair of 14550 cents with the note `Putkimies` and a receipt and an insurance expense of 9800 cents without one, opens its entries page in a window of 1280 × 800 px
- **THEN** the table has a row for each with its date, category, note, "You", whether it has a receipt, `−145,50 €` and `−98,00 €`, the last row says `−243,50 €`, and the page does not scroll sideways

#### Scenario: Showing one category
- **WHEN** Annika selects *Vakuutus* above that table
- **THEN** the URL has `category=insurance`, the table has only the insurance expense, the last row says `−98,00 €`, and the year's expenses still say `−243,50 €`

#### Scenario: A phone lists every entry
- **WHEN** Annika opens the entries page with `category=insurance` in the URL in a window of 390 × 844 px
- **THEN** both entries are listed by month, and there are no category buttons and no table

### Requirement: An entry's details beside the entries on wide screens
In a window 1200 px or wider, an entry's details ("Entry details") SHALL open beside the table of its year's entries ("The entries as a table on wide screens"), at the entry's own address, with the entry's row marked as current and the chosen category kept. Selecting another row SHALL open that entry in the same place. Choosing a category the open entry is not in SHALL show the entries page of the same year with that category and no details; any other choice SHALL keep the entry open. An entry saved into another category than the chosen one SHALL open beside all the entries. The details SHALL have a close button, which returns to the entries page of the entry's year. In a narrower window the details SHALL be a page of their own, with a back button and without the table.

#### Scenario: Going through the entries one by one
- **WHEN** Annika opens the entries page of "The entries in a table" in a window of 1280 × 800 px, selects the annual repair and then the insurance expense
- **THEN** the details of the annual repair open on the right of the table with its row marked as current, then those of the insurance expense in the same place, the URL is that of the entry, and the browser's back button returns to the annual repair

#### Scenario: Choosing a category the open entry is not in
- **WHEN** Annika opens the insurance expense and selects *Vuosikorjaus* above the table
- **THEN** the entries page of the same year lists the annual repair and no details are open

#### Scenario: Closing the details
- **WHEN** Annika closes the details of the insurance expense
- **THEN** the entries page of the same year is shown with no details beside the table

#### Scenario: An entry's details on a phone
- **WHEN** Annika opens the address of the annual repair in a window of 390 × 844 px
- **THEN** the page shows its details and a back button, and no table
