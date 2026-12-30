## MODIFIED Requirements

### Requirement: A tenancy's cards in two columns on wide screens
In a window 1200 px or wider, the Tenancy page ("The tenancy page") and the page of another tenancy ("The page of another tenancy") SHALL show the tenancy's cards in two columns: the tenant's details, the occupants and the leases on the left, and the rent, the rent increase terms ("The rent increase card on the tenancy page"), the fees, the rent invoice and the deposit on the right. The actions of the details card SHALL be at the top right of the page instead of in the card, and SHALL NOT cover the page's title. What the cards show, and to whom, SHALL be as in a narrower window, where the cards SHALL be under each other with the actions in the details card. The Tenancy page of a vacant flat SHALL stay one column.

#### Scenario: The tenancy page in a laptop window
- **WHEN** Annika opens the Tenancy page of `Kuusikuja 3 B 12`, where `Aino Koski` lives, in a window of 1280 × 800 px
- **THEN** the rent card is on the right of the tenant's details with their tops on one line, *Muokkaa* and *Päätä vuokrasuhde* are at the top of the page and not in the details card, and the page does not scroll sideways

#### Scenario: A member sees the two columns without actions
- **WHEN** Jussi, a member of the flat, opens the same page
- **THEN** the cards are in two columns, and there is no *Muokkaa* or *Päätä vuokrasuhde*

#### Scenario: The page of an ended tenancy in a laptop window
- **WHEN** Annika opens the page of an ended tenancy in a window of 1280 × 800 px
- **THEN** its cards are in two columns, with *Muokkaa* at the top of the page

#### Scenario: Notice given in a 1200 px window
- **WHEN** Annika, who uses the app in Swedish, opens the Tenancy page of a tenancy with notice given in a window of 1200 × 800 px
- **THEN** its four actions are at the top of the page, and none of them is over the title

#### Scenario: A vacant flat in a laptop window
- **WHEN** Annika opens the Tenancy page of a flat without tenancies in a window of 1280 × 800 px
- **THEN** the page is one column at most 720 px wide

#### Scenario: The tenancy page on a phone
- **WHEN** Annika opens the Tenancy page in a window of 390 × 844 px
- **THEN** the rent card is below the tenant's details, and *Muokkaa* is in the details card

#### Scenario: The rent increase card under the rent card on a laptop
- **WHEN** Annika opens the Tenancy page of `Kuusikuja 3 B 12`, whose tenancy has rent increase terms, in a window of 1280 × 800 px
- **THEN** the card *Vuokrankorotus* is in the right column, directly below the rent card
