## ADDED Requirements

### Requirement: A one-off rent for a month
An owner of a flat SHALL be able to set a one-off rent for one month of a tenancy, with an optional note, from the rent card on the Tenancy page ("The tenancy page") and from the month's payments page ("The month's rent payments page"). The one-off rent SHALL be the tenancy's rent in that month ("The rent of a tenancy"), in full: it SHALL NOT be prorated by days in a partial month ("Expected rent of a month"). The rent periods SHALL NOT change.
- **The month** SHALL be one the tenancy runs in on at least one day and has a rent in, or it SHALL be refused with the reason `month_exception_no_amount`. It MAY be any such month, past or future, also before the latest rent period's start.
- **The amount** SHALL follow the rules of a rent (`amount_invalid`), and SHALL differ from the rent periods' amount in that month (`month_exception_same_amount`).
- **The note** SHALL follow the rules of a one-off charge's note ("A one-off charge for a month").
- **Setting it again:** setting a one-off rent for a month that already has one SHALL replace its amount and note.
- **The form** SHALL show the rent periods' amount in the chosen month and the difference, and say not to write health or other sensitive details in the note. After saving it SHALL return to the page it was opened from.

A tenancy that isn't the flat's SHALL be refused with the reason `tenancy_not_found`. A member SHALL NOT be able to set a one-off rent.

#### Scenario: A discount for one month
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2026-03-01`, and Annika sets `600` for December 2026 with the note `Remontti`
- **THEN** the rent of `2026-12` is 60000 cents, of `2027-01` 89000 cents, and the rent still has one period from `2026-03-01` with no end

#### Scenario: A one-off rent before the latest rent change
- **WHEN** the rent is 85000 cents from `2025-03-01` and 89000 cents from `2026-03-01`, and Annika sets `0` for July 2025
- **THEN** the rent of `2025-07` is 0 cents, and the rent periods are unchanged

#### Scenario: Setting a month's rent again replaces it
- **WHEN** December 2026 has the one-off rent 60000 cents with the note `Remontti`, and Annika sets `700` for December 2026 without a note
- **THEN** December 2026 has one one-off rent, 70000 cents with no note

#### Scenario: A month outside the tenancy is refused
- **WHEN** a tenancy starts on `2025-03-01`, and an owner sends a one-off rent for February 2025 to the server
- **THEN** it is refused with the reason `month_exception_no_amount`, and nothing is stored

#### Scenario: A month without a rent is refused
- **WHEN** a tenancy runs from `2025-03-01` and its only rent period starts on `2026-01-01`, and an owner sends a one-off rent for June 2025 to the server
- **THEN** it is refused with the reason `month_exception_no_amount`, and nothing is stored

#### Scenario: The rent periods' own amount is refused
- **WHEN** the rent is 89000 cents from `2026-03-01`, and an owner sets `890` for December 2026
- **THEN** it is refused with the reason `month_exception_same_amount`, and nothing is stored

#### Scenario: Another flat's tenancy is not found for a one-off rent
- **WHEN** an owner sends a one-off rent for a tenancy of another flat to the server
- **THEN** it is refused with the reason `tenancy_not_found`, and nothing is stored

#### Scenario: A member can't set a one-off rent
- **WHEN** Jussi, a member, sends a one-off rent to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Removing a one-off rent
An owner SHALL be able to remove a one-off rent from its form, after a confirmation naming the rent that applies to the month again. The month's rent SHALL then be the rent periods' again. A one-off rent that isn't of the flat's tenancy SHALL be refused with the reason `month_exception_not_found`. A member SHALL NOT be able to remove one.

#### Scenario: Removing a discount
- **WHEN** the rent is 89000 cents from `2026-03-01`, December 2026 has the one-off rent 60000 cents, and Annika removes it and confirms
- **THEN** the rent of `2026-12` is 89000 cents, and the rent card lists no one-off months

#### Scenario: Another flat's one-off rent is not found
- **WHEN** an owner sends removing a one-off rent of another flat's tenancy to the server
- **THEN** it is refused with the reason `month_exception_not_found`, and nothing changes

#### Scenario: A member can't remove a one-off rent
- **WHEN** Jussi, a member, sends removing a one-off rent to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

## MODIFIED Requirements

### Requirement: The rent of a tenancy
Each tenancy SHALL have its own rent as a sequence of periods; a flat without a tenancy has no rent. The first period SHALL start on the tenancy's start day, and every later period on the first of a month after it. Periods SHALL follow each other without gaps or overlaps: a new period SHALL end the previous one on the day before it starts, and the latest period SHALL have no end, because the tenancy's own end bounds it. A month's rent SHALL be its one-off rent when one is set ("A one-off rent for a month"), and otherwise that of the period containing the month's first day, or the tenancy's start day in the month it starts (the rent periods' amount). A tenancy moved from the flat's earlier rent ("Existing rents move to their tenancies") MAY have no rent for its first months, which then have no rent until an owner fills them ("Changing a tenancy's rent"). A rent SHALL be from 0 to 99 999,99 € with at most two decimals (`amount_invalid`).

**No Playwright test:** these are rules for stored periods and pure calculations; Vitest covers them with the functions and the repository, and the browser tests of "Changing a tenancy's rent" and "The tenancy page" use them.

#### Scenario: The first rent starts on the tenancy's start day
- **WHEN** a tenancy starts on `2026-11-15` with the rent 90000 cents
- **THEN** its only rent period starts on `2026-11-15` with no end, the rent of `2026-11` is 90000 cents, and `2026-10` has no rent

#### Scenario: A change ends the previous rent period the day before
- **WHEN** a tenancy's rent is 89000 cents from `2025-03-01` and 92000 cents from `2027-03-01`
- **THEN** the first period ends on `2027-02-28`, and the second starts on `2027-03-01` with no end

#### Scenario: Each tenancy has its own rent
- **WHEN** `Pekka Virtanen`'s tenancy ends on `2026-11-14` with the rent 80000 cents, and `Aino Koski`'s starts on `2026-11-15` with the rent 90000 cents
- **THEN** the rent of `2026-11` is 80000 cents for `Pekka Virtanen`'s tenancy and 90000 cents for `Aino Koski`'s

#### Scenario: A one-off rent replaces the rent periods' amount for its month
- **WHEN** a tenancy's rent is 89000 cents from `2025-03-01`, and December 2026 has the one-off rent 60000 cents
- **THEN** the rent of `2026-12` is 60000 cents, and of `2026-11` and `2027-01` 89000 cents

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the tenant's name, its status, call and email links for the phone and email given, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first; when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel; members SHALL NOT. For owners, each of the other tenancies SHALL open its correction form, and the page SHALL offer to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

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

### Requirement: Rent changes stay inside their tenancy
A tenancy's rent periods and one-off rents ("A one-off rent for a month") SHALL stay within the tenancy. Ending it ("Ending a tenancy", "Ending a fixed-term tenancy early") or correcting its fixed term's end ("Correcting a tenancy") so that its last day is before the latest rent period's start SHALL be refused with the reason `tenancy_has_rent_after_end`; the owner undoes that change first. Correcting the start SHALL move the first rent period's start to the new start when the first period started on the old start or the new start is after it; a new start on or after the second rent period's start SHALL be refused with the reason `tenancy_start_after_rent_change`. Ending or correcting a tenancy so that it runs on no day of a month with a one-off rent SHALL be refused with the reason `tenancy_rent_exception_outside`; the owner removes that one-off rent first. Nothing else SHALL change. Removing a tenancy that hasn't started SHALL remove its rent periods and one-off rents with it ("Removing a tenancy that hasn't started").

**No Playwright test:** server-side checks with the same forms and reason display as the tenancy forms' browser tests; Vitest covers them.

#### Scenario: Ending before a rent change is refused
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2026-03-01` and 92000 cents from `2027-03-01`, and an owner ends the tenancy with the last rent day `2027-01-31`
- **THEN** it is refused with the reason `tenancy_has_rent_after_end`, and the tenancy and its rent are unchanged

#### Scenario: Ending after the latest rent change is allowed
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2025-03-01` and 92000 cents from `2026-03-01`, and an owner ends the tenancy with the last rent day `2026-12-31`
- **THEN** the tenancy is ended, and its rent periods are unchanged

#### Scenario: Moving the start moves the first rent
- **WHEN** a tenancy and its first rent period start on `2025-03-01`, and an owner corrects the start to `2025-03-15`
- **THEN** the first rent period starts on `2025-03-15`

#### Scenario: Moving the start earlier moves the first rent
- **WHEN** a tenancy and its first rent period start on `2025-03-15`, and an owner corrects the start to `2025-02-15`
- **THEN** the first rent period starts on `2025-02-15`

#### Scenario: A start after a rent change is refused
- **WHEN** a tenancy starts on `2025-03-01` with a rent change from `2026-03-01`, and an owner corrects the start to `2026-04-01`
- **THEN** it is refused with the reason `tenancy_start_after_rent_change`, and the tenancy and its rent are unchanged

#### Scenario: Ending before a one-off month is refused
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2025-03-01`, February 2027 has a one-off rent, and an owner ends the tenancy with the last rent day `2027-01-31`
- **THEN** it is refused with the reason `tenancy_rent_exception_outside`, and the tenancy and its one-off rent are unchanged

#### Scenario: A last rent day inside a one-off month is allowed
- **WHEN** January 2027 has a one-off rent, and an owner ends the tenancy with the last rent day `2027-01-14`
- **THEN** the tenancy is ended, and the one-off rent of January 2027 is kept

#### Scenario: A start after a one-off month is refused
- **WHEN** a tenancy starts on `2025-03-01` with its only rent period from `2025-03-01`, March 2025 has a one-off rent, and an owner corrects the start to `2025-04-01`
- **THEN** it is refused with the reason `tenancy_rent_exception_outside`, and the tenancy is unchanged
