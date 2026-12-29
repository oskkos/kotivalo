## MODIFIED Requirements

### Requirement: How a change reads
Each change SHALL show:
- what changed, by its kind, e.g. *Kirjaus lisätty* for an added entry and *Vuokranmaksu poistettu* for a deleted rent payment
- for an entry, a rent payment, a document, a tenancy and a usage charge that still exists, its current details: an entry's category and amount, a rent payment's month and amount, the year of a year's rent marked as paid, a document's title, a tenancy's tenants' first names ("How a tenancy's tenants are named"), and a usage charge's name
- the person who made it by display name, *Sinä* for the viewer, and *Poistettu käyttäjä* for a deleted account ("A deleted user appears as Poistettu käyttäjä")
- the day and the time in Finland

A change SHALL open the page of what it changed while that still exists: the entry's details, the month's payments, the rent payments page of the year for a year's rent marked as paid, the document's details, the tenancy's page ("The page of another tenancy"), the deposit return, the usage charge, the charge amounts page, or the Ownership and sharing page. A change of the flat's own details or of its building info SHALL NOT open a page, as both are shown on the details page. A change whose record was deleted since SHALL show only its kind, the person and the time, and SHALL NOT open anything. The record of a year's rent marked as paid SHALL be the payment of its oldest month: the change shows the year while that payment exists.

The details SHALL be read from the data when the change is shown, so a change shows the record as it is now, not as it was.

#### Scenario: An added entry reads with its current details
- **WHEN** Jussi added an entry *Vesimaksu* of 4500 cents to `Kuusikuja 3 B 12` on `2027-01-15T12:30:00Z`, and Annika opens its details page
- **THEN** the change reads *Kirjaus lisätty*, *Vesimaksu*, `45,00 €`, Jussi and `15.1.2027 klo 14.30`, and selecting it opens the entry's details

#### Scenario: A deleted entry shows only its kind
- **WHEN** Jussi added an entry to `Kuusikuja 3 B 12` and Annika deleted it later
- **THEN** the change of the addition reads *Kirjaus lisätty* with Jussi and the time, without the entry's details, and doesn't open anything, and the deletion reads *Kirjaus poistettu* with *Sinä*

#### Scenario: A corrected entry shows its current amount
- **WHEN** Jussi added an entry of 4500 cents and corrected it later to 5400 cents
- **THEN** both changes show `54,00 €`

#### Scenario: A deleted account's change
- **WHEN** Jussi recorded a rent payment on `Kuusikuja 3 B 12` and deleted his account later
- **THEN** the change shows *Poistettu käyttäjä* as the person

#### Scenario: A rent payment opens its month
- **WHEN** Jussi recorded a payment for November 2026 in `Aino Koski`'s tenancy
- **THEN** the change reads *Vuokranmaksu merkitty* with *Marraskuu 2026*, and selecting it opens November 2026's payments page of `Aino Koski`'s tenancy

#### Scenario: A set rent account reads with the tenant
- **WHEN** Annika set the rent account of `Aino Koski`'s tenancy, and Jussi opens the details page of `Kuusikuja 3 B 12`
- **THEN** the change reads *Saajan tili tallennettu* with `Aino` and Annika, and selecting it opens the Tenancy page

#### Scenario: A change of an ended tenancy opens its page
- **WHEN** Annika added a water fee to `Aino Koski`'s ended tenancy, and Jussi opens the details page of `Kuusikuja 3 B 12`
- **THEN** selecting the change opens `Aino Koski`'s own page

#### Scenario: A year's rent marked as paid opens the year
- **WHEN** Jussi marked the rent of 2014 as paid, and Annika opens the details page of `Kuusikuja 3 B 12`
- **THEN** the change reads *Vuokrat merkitty maksetuiksi* with `2014`, Jussi and the time, and no amount, and selecting it opens the rent payments page on 2014

#### Scenario: A change of the building info opens nothing
- **WHEN** Jussi added a contact to `Kuusikuja 3 B 12`, and Annika opens its details page
- **THEN** the change reads *Talon yhteystieto lisätty* with Jussi and the time, without the contact's name, and doesn't open anything

#### Scenario: A change of a tenancy with two tenants
- **WHEN** Annika corrected the tenancy of `Aino Koski` and `Mikko Lehtinen`, and Jussi, whose language is Finnish, opens the change history
- **THEN** the change is listed once, with `Aino ja Mikko`
