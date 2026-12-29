## MODIFIED Requirements

### Requirement: Listing flats
The page `/` SHALL list the flats the user has access to and hasn't archived ("Archiving a flat"), sorted by street address in the user's language's alphabetical order, with the number of flats, after this month's rent summary ("The rent summary on the flats list"), which is beside the cards in a window 1200 px or wider ("The flats list on wide screens"). Each card SHALL show the street address, the city, the room count, the floor area, the current owners with their shares, the user themselves as "You", owners with larger shares first, the flat's tenancy status ("Tenancy statuses"): *Let* with the tenants' first names ("How a tenancy's tenants are named"), *Notice given* with the last rent day and the tenants' first names, or *Vacant*; *Sopimus tekemättä* beside it when the tenancy the card is about, the running one or, for a vacant flat, the next one to start, has its contract not made ("Marking a tenancy's contract made"); and this month's rent status ("The rent status on a flat's card"). A member's card SHALL add that the flat is shared with them. Selecting a card SHALL open that flat's details page ("The flat details page"). The user's archived flats SHALL be left out of the list and the number of flats, and shown after them ("Archived flats on the flats list").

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
- **THEN** the card of `Kuusikuja 3 B 12` shows "Irtisanottu · päättyy 31.12." and `Aino`, and the card of `Koivupolku 7 A 4` shows "Vapaa"

#### Scenario: The card shows a contract not made
- **WHEN** today is `2026-12-29`, `Koivupolku 7 A 4` has no running tenancy, and `Sara Niemi`'s tenancy of it from `2027-02-01` has its contract not made
- **THEN** the card of `Koivupolku 7 A 4` shows "Vapaa · uusi vuokralainen 1.2. alkaen" and *Sopimus tekemättä*

#### Scenario: A next tenancy's contract not made isn't on a let flat's card
- **WHEN** today is `2026-12-29`, `Aino Koski`'s tenancy of `Kuusikuja 3 B 12` runs with its contract made, and `Sara Niemi`'s tenancy from `2027-02-01` after it has its contract not made
- **THEN** the card of `Kuusikuja 3 B 12` shows `Aino` without *Sopimus tekemättä*

#### Scenario: An archived flat is left out of the list
- **WHEN** Annika has `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and has archived `Koivupolku 7 A 4`
- **THEN** `/` shows "1 flat" and lists `Kuusikuja 3 B 12` and not `Koivupolku 7 A 4` among the flats
