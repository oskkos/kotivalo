## MODIFIED Requirements

### Requirement: The charges page
Everyone with access to a flat SHALL be able to open its charges page from the flat details page ("The flat details page"). It SHALL show one year at a time, the current year first, with a choice of the years in "Charges of a month". For the chosen year it SHALL show the year's charges: the total, the maintenance charge's sum, and each financing charge's sum with its name and treatment, one line per treatment when the year has several; for the current year before December, which months are counted and the estimate for the whole year. It SHALL list the year's months newest first, each with its maintenance charge and each financing charge above 0 or with a one-off amount, its total, the previous amount of a charge that changed, the financing charges that started or ended, and for a one-off amount the words *Poikkeava kuukausi*, the usual amount (the periods') and the note. A vacant month, a whole calendar month in which no tenancy of the flat ran on any day, SHALL be marked *Tyhjillään*, and the page SHALL say what the mark means; a month in which a tenancy ran on some day SHALL NOT be marked. It SHALL say that the amounts come from the amounts set on the charge amounts page, not from actual payments, with a link to that page. The amounts SHALL be the whole flat's. When the flat has no charges, the page SHALL say that no charges are set, and show owners a button to the charge amounts page. Back SHALL return to the flat details page. A user without access SHALL see that the flat was not found.

#### Scenario: The current year's charges by month
- **WHEN** today is `2026-11-23`, the maintenance charge is 20500 cents from `2025-03-01` and 21400 cents from `2026-01-01`, the financing charge 8600 cents from `2025-03-01` capitalised from `2025-03-01`, and Annika opens the charges page
- **THEN** the page shows 2026 with `3 300,00 €`, the maintenance charge `2 354,00 €`, the financing charge `946,00 €` with "Rahastoitu", the estimate `3 600,00 €`, and November to January each `300,00 €`, January with "oli 205,00 €"

#### Scenario: Choosing an earlier year
- **WHEN** Annika chooses 2025 on the same flat
- **THEN** the page shows `2 910,00 €` and December to March, each `291,00 €`, with no estimate

#### Scenario: A line for each financing charge
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, `Putkiremontti` 8600 cents from `2025-03-01` and `Julkisivu` 4200 cents from `2026-01-01`, capitalised from `2025-03-01`, and Annika opens the charges page
- **THEN** the page shows 2026 with `3 762,00 €`, `Putkiremontti` `946,00 €` and `Julkisivu` `462,00 €` each with "Rahastoitu", each month `342,00 €`, and January with "Julkisivu alkoi"

#### Scenario: A one-off month on the charges page
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, March 2026 has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`, and Annika opens the charges page
- **THEN** the page shows 2026 with `2 140,00 €`, and March with `0,00 €`, "Poikkeava kuukausi", "tavallisesti 214,00 €" and `Vastikevapaa kuukausi`

#### Scenario: Vacant months on the charges page
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, a tenancy ended on `2026-06-15` and the next started on `2026-09-01`, and Annika opens the charges page
- **THEN** July and August 2026 are marked "Tyhjillään" with `214,00 €` each, and June and September are not marked

#### Scenario: A member sees the charges
- **WHEN** Jussi, a member of the flat, opens its charges page
- **THEN** he sees the same years, totals and months as Annika

#### Scenario: A flat without charges
- **WHEN** an owner opens the charges page of a flat with no charges set
- **THEN** the page says that no charges are set and shows "Aseta vastikkeet", which opens the *Vastikkeet* page

#### Scenario: A member of a flat without charges
- **WHEN** Jussi, a member, opens the charges page of a flat with no charges set
- **THEN** the page says that no charges are set and shows no button

#### Scenario: Another user can't open the charges page
- **WHEN** a user without access opens `/properties/<id of Annika's flat>/charges`
- **THEN** they see that the flat was not found
