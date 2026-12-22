## MODIFIED Requirements

### Requirement: The charge amounts page
Everyone with access to a flat SHALL be able to open its charge amounts page, titled *Vastikkeet*, from the charges on the flat's details page ("The flat details page") and from its menu. The page SHALL show, for the maintenance charge, the amount in effect today with its start date, or that it is not set, and the next upcoming change if there is one. It SHALL show the flat's financing charges in one card: each charge that is not ended ("Ending a financing charge") with its name, its amount in effect today with its start date, or its first amount and start date when it starts later, and its next upcoming change; the sum per month of those in effect today when there are several; that there are none when the flat has none; and the treatment once, applying to all of them, or that it is not set. Ended charges SHALL be listed below the card. A card titled *Poikkeavat kuukaudet* SHALL list the flat's one-off charges ("A one-off charge for a month"), newest month first, each with the charge's name, the month, the one-off amount, the usual amount (the periods') and the note, or say that there are none. The page SHALL say that the rent is changed on the Tenancy page. Only owners SHALL see the buttons to set or change the amounts and the treatment, to add a financing charge and to add a one-off month (*Lisää poikkeava kuukausi*), and only for owners SHALL a one-off month open its form. The page SHALL NOT show or set a rent.

#### Scenario: Opening the charge amounts page from the details page
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, which has a maintenance charge, opens its details page and chooses "Muuta" next to its charges
- **THEN** the *Vastikkeet* page of `Kuusikuja 3 B 12` opens, with no rent

#### Scenario: A flat without amounts
- **WHEN** an owner opens the page of a flat with no amounts, financing charges or treatment set
- **THEN** the maintenance charge and the treatment each show "Ei asetettu" with an "Aseta" button, and the financing charges say there are none, with "Lisää rahoitusvastike"

#### Scenario: The current amount and an upcoming change
- **WHEN** today is `2026-11-21` and the maintenance charge is 21400 cents from `2026-01-01` and 22600 cents from `2027-01-01`
- **THEN** the maintenance charge shows `214,00 €/kk`, "1.1.2026 alkaen", and the upcoming change "1.1.2027 alkaen 226,00 €/kk"

#### Scenario: Several financing charges with their sum
- **WHEN** today is `2026-11-23`, `Putkiremontti` is 8600 cents from `2025-03-01`, and `Julkisivu` 4200 cents from `2026-01-01`
- **THEN** the card shows `Putkiremontti` `86,00 €/kk`, `Julkisivu` `42,00 €/kk`, the sum `128,00 €/kk`, and the treatment once

#### Scenario: A member sees the amounts but can't change them
- **WHEN** Jussi, a member of the flat, opens its *Vastikkeet* page
- **THEN** he sees the amounts, the financing charges, the treatment and the one-off months, no button to set, change or add them, and the one-off months don't open a form

#### Scenario: The one-off months card
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, `Julkisivu` 4200 cents from `2026-01-01`, March 2026's maintenance charge has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`, and May 2026's `Julkisivu` the one-off amount 0 cents
- **THEN** the card *Poikkeavat kuukaudet* lists `Julkisivu`, "Toukokuu 2026", `0,00 €` with "tavallisesti 42,00 €", above the maintenance charge, "Maaliskuu 2026", `0,00 €` with "tavallisesti 214,00 €" and `Vastikevapaa kuukausi`

#### Scenario: Adding a one-off month from the charge amounts page
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, and Annika selects *Lisää poikkeava kuukausi*, chooses the maintenance charge and March 2026, and enters `0`
- **THEN** the form shows "tavallisesti 214,00 €" and "−214,00 €", and after saving the card *Poikkeavat kuukaudet* lists March 2026
