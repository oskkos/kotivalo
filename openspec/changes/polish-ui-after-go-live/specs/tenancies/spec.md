## MODIFIED Requirements

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the tenant's name, its status, call and email links for the phone and email given, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first, when there are more than one (one period is the rent and start date already shown); when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel; members SHALL NOT. For owners, each of the other tenancies SHALL open its correction form, and the page SHALL offer to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

#### Scenario: Opening the tenancy page from the details page
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12`, where `Aino Koski` lives, and selects its tenancy card
- **THEN** the Tenancy page of `Kuusikuja 3 B 12` opens and shows `Aino Koski`

#### Scenario: The rent card with its changes
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s rent is 85000 cents from `2025-03-01` and 89000 cents from `2026-03-01`
- **THEN** the rent card shows `890,00 €/kk`, "1.3.2026 alkaen", the changes "1.3.2026 alkaen 890,00 €" above "1.3.2025 alkaen 850,00 €", and to Annika *Muuta* and *Peru viimeisin muutos*

#### Scenario: The rent card with a one-off month
- **WHEN** today is `2026-12-03`, `Aino Koski`'s rent is 89000 cents from `2026-03-01`, December 2026 has the one-off rent 60000 cents with the note `Remontti`, and Annika opens the Tenancy page
- **THEN** the rent card shows `890,00 €/kk`, this month's rent `600,00 €` with `Remontti`, and under the one-off months "Joulukuu 2026" `600,00 €` with "tavallisesti 890,00 €", which opens its form

#### Scenario: Adding a one-off month from the rent card
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2026-03-01`, and Annika selects *Poikkeava kuukausi* on the rent card, chooses January 2027 and enters `600`
- **THEN** the form shows "tavallisesti 890,00 €" and "−290,00 €", and after saving the Tenancy page lists "Tammikuu 2027" under the one-off months

#### Scenario: The occupants and the fees with the month's total
- **WHEN** today is `2026-11-24`, `Aino Koski`'s rent is 89000 cents, she has one occupant from `2025-03-01` and two from `2026-09-01`, a water fee of 2200 cents per occupant and a parking fee of 1500 cents from `2026-02-01`
- **THEN** the page shows the occupants `2` with "1.9.2026 alkaen", the fees card lists `Vesimaksu` `44,00 €` with "22,00 €/asukas/kk × 2" and `Autopaikka` `15,00 €`, and the month's total `949,00 €`

#### Scenario: A tenancy without fees
- **WHEN** `Aino Koski`'s tenancy has no fees
- **THEN** the fees card says that no fees are paid on top of the rent, and shows *Lisää maksu* to Annika

#### Scenario: Other tenancies show their latest rent
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy, whose rent was 82000 cents
- **THEN** his row shows `820,00 €/kk`

#### Scenario: A vacant flat offers to add a tenant
- **WHEN** today is `2027-01-10`, the flat's only tenancy ended on `2026-12-31`, and Annika opens the Tenancy page
- **THEN** the page says the flat is vacant since the tenancy ended on `31.12.2026`, lists that tenancy under the other tenancies, and shows "Lisää vuokralainen"

#### Scenario: Adding an earlier tenancy from the tenancy page
- **WHEN** `Aino Koski`'s open-ended tenancy runs, and Annika selects "Lisää aiempi vuokrasuhde" on the Tenancy page
- **THEN** the new tenant form opens

#### Scenario: Correcting an earlier tenancy from the list
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy under the other tenancies, and Annika selects it
- **THEN** the correction form of `Pekka Virtanen`'s tenancy opens

#### Scenario: A tenancy that hasn't started can't be ended
- **WHEN** today is `2026-11-22`, and the flat's current tenancy, `Mikko Lehtinen`'s, starts on `2027-01-01`
- **THEN** the Tenancy page offers no "Päätä vuokrasuhde" for it

#### Scenario: A member sees the tenancy but can't change it
- **WHEN** Jussi, a member of the flat, opens its Tenancy page
- **THEN** he sees the tenant's name, contact links, the occupants, the rent card and the fees card, no button to add, edit, end or cancel, to change or undo the rent or the occupants, to add a one-off month, or to add or change a fee, and the other tenancies and the one-off months don't open a form

#### Scenario: The rent card with one rent
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s only rent is 89000 cents from `2025-03-01`
- **THEN** the rent card shows `890,00 €/kk` and "1.3.2025 alkaen" once, no list of rent changes, and to Annika *Muuta* but no *Peru viimeisin muutos*
