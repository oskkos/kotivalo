## ADDED Requirements

### Requirement: The flat details page in two columns on wide screens
In a window 1200 px or wider, the flat details page ("The flat details page") SHALL show the flat's card with its address and owners across the page, and below it two columns: on the left this month's rent or the note that the flat is vacant, the warning about earlier months, the tenancy, the charges and the usage charges, and on the right the latest entries, the documents, *Talon tiedot* and the latest changes. The sections SHALL keep their content, and in a narrower window their order in one column.

#### Scenario: The rent and the latest entries side by side
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12`, where `Aino Koski` is the tenant, in a window of 1280 × 800 px
- **THEN** the flat's card is across the page, this month's rent is under it on the left and the latest entries on the right at the same height, and the documents are below the entries

#### Scenario: A phone has the sections in one column
- **WHEN** Annika opens the same page in a window of 390 × 844 px
- **THEN** the latest entries are below the usage charges, in the same column as this month's rent

## MODIFIED Requirements

### Requirement: Listing flats
The page `/` SHALL list the flats the user has access to and hasn't archived ("Archiving a flat"), sorted by street address in the user's language's alphabetical order, with the number of flats, after this month's rent summary ("The rent summary on the flats list"), which is beside the cards in a window 1200 px or wider ("The flats list on wide screens"). Each card SHALL show the street address, the city, the room count, the floor area, the current owners with their shares, the user themselves as "You", owners with larger shares first, the flat's tenancy status ("Tenancy statuses"): *Let* with the tenant's name, *Notice given* with the last rent day and the tenant's name, or *Vacant*, and this month's rent status ("The rent status on a flat's card"). A member's card SHALL add that the flat is shared with them. Selecting a card SHALL open that flat's details page ("The flat details page"). The user's archived flats SHALL be left out of the list and the number of flats, and shown after them ("Archived flats on the flats list").

#### Scenario: Flats are listed by street address
- **WHEN** a user has added `Rantatie 15 C 21` and then `Koivupolku 7 A 4`
- **THEN** `/` shows "2 flats" and lists `Koivupolku 7 A 4` before `Rantatie 15 C 21`

#### Scenario: The card shows the owners and their shares
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, and Annika opens `/`
- **THEN** the card shows "You 50 % · Jussi 50 %"

#### Scenario: A member's card says the flat is shared with them
- **WHEN** Annika owns 100 % of `Kuusikuja 3 B 12` and Jussi, a member, opens `/`
- **THEN** the card shows "Annika 100 % · shared with you"

#### Scenario: The card shows the tenancy status
- **WHEN** today is `2026-11-25`, `Kuusikuja 3 B 12` has a tenancy of `Aino Koski` with notice given and the last rent day `2026-12-31`, and `Koivupolku 7 A 4` has no tenancy
- **THEN** the card of `Kuusikuja 3 B 12` shows "Irtisanottu · päättyy 31.12." and `Aino Koski`, and the card of `Koivupolku 7 A 4` shows "Vapaa"

#### Scenario: An archived flat is left out of the list
- **WHEN** Annika has `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and has archived `Koivupolku 7 A 4`
- **THEN** `/` shows "1 flat" and lists `Kuusikuja 3 B 12` and not `Koivupolku 7 A 4` among the flats

### Requirement: The flat's actions beside its details on wide screens
In a window 900 px or wider, the flat details page SHALL show the items of its menu ("The flat details page") in a panel beside the page instead of behind the menu button, which SHALL NOT be shown. The panel SHALL have two groups: *Asunnon sivut* with Charges, Rent payments, Entries, Documents and Ownership and sharing, and *Toiminnot* with Edit flat, End tenancy and Add tenant, and below them, apart from the others, *Arkistoi asunto* or *Palauta listalle* and *Poista asunto*. In a window 1200 px or wider only *Toiminnot* SHALL be shown, under the menu of the flat's pages on the left of the page ("A flat's pages in a menu on wide screens"). The panel SHALL follow the menu's rules on who sees which item, and each item SHALL do what it does in the menu. In a narrower window the menu SHALL stay as it is. When the window is narrower than the page column and the panel side by side, the panel SHALL move below the page.

#### Scenario: An owner sees the actions beside the page
- **WHEN** Annika, an owner of `Kuusikuja 3 B 12` with `Aino Koski`'s tenancy running from `2025-03-01` without an ending, opens its details page in a window of 1190 × 800 px
- **THEN** the panel shows *Asunnon sivut* with Charges, Rent payments, Entries, Documents and Ownership and sharing, and *Toiminnot* with Edit flat, End tenancy, Add tenant, *Arkistoi asunto* and *Poista asunto*, and the page has no menu button

#### Scenario: A member's panel
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, opens its details page in a window of 1280 × 800 px
- **THEN** the panel shows Edit flat and *Arkistoi asunto*, and no End tenancy, Add tenant or *Poista asunto*

#### Scenario: Archiving from the panel
- **WHEN** Annika selects *Arkistoi asunto* in the panel and confirms
- **THEN** she lands on `/` with a notice naming `Kuusikuja 3 B 12`, as when archiving from the menu

#### Scenario: A tablet window keeps the menu
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12` in a window of 820 × 1180 px
- **THEN** the page shows the menu button and no actions panel

#### Scenario: The actions beside the page and the menu
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12` in a window of 1280 × 800 px
- **THEN** the menu *Asunnon sivut* is on the left of the page with *Asunnon tiedot* marked as current, *Toiminnot* is under the menu, and the page does not scroll sideways

#### Scenario: Another page of the flat has no actions
- **WHEN** Annika selects *Kirjaukset* in the menu *Asunnon sivut* in a window of 1280 × 800 px
- **THEN** the entries page has the menu in the same place, and no *Toiminnot*
