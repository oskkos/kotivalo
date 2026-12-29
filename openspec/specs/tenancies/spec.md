# tenancies Specification

## Purpose
A flat's tenancies as periods: adding a tenant with the contract date that decides the landlord's notice period and the tenancy's first rent, each tenancy's own rent as periods (changed, corrected and undone by owners, kept inside the tenancy) and a one-off rent for a single month, its occupants and its tenant fees (*maksut vuokran lisäksi*: water, parking, sauna or other, fixed or per occupant) as periods inside the tenancy, the new tenant form asking for the occupants and offering the previous tenancy's fees, a note on what to store of the tenant's contact details, the Tenancy page opened from the flat details page with the occupants, the rent card and the fees card, statuses, ending an open-ended tenancy by notice, agreement or another legal ground with the notice periods of the Act on Residential Leases (CONCEPT.md §4.2), ending a fixed term early, cancelling an ending, correcting a tenancy and removing one that hasn't started (owners only). The deposit and its return are in deposits, the lease card on the Tenancy page in documents, rent payments in rent-payments, and tenancy ending email reminders in reminders.
## Requirements
### Requirement: Adding a tenant
An owner of a flat SHALL be able to add a tenant to it from the Tenancy page: its tenant or tenants ("The tenants of a tenancy"), the contract type (open-ended or fixed-term), whether the contract is made, the start date, the end date for a fixed-term contract, the monthly rent and the due day. The form SHALL ask *Onko sopimus tehty?* with the choices *Ei vielä* and *On tehty*. *Ei vielä* SHALL ask for no date, and the tenancy SHALL be stored with its contract not made ("Marking a tenancy's contract made"). *On tehty* SHALL ask for *Sopimus tehty*, the date the contract was made, which SHALL default to the start date. Until the owner chooses, the choice SHALL be *Ei vielä* while the start entered is after today and *On tehty* otherwise, also before a start is entered. Changing *Sopimus tehty* or choosing a file for the lease SHALL count as choosing *On tehty*. When the start is before today, the owner SHALL be able to record the tenancy's ending in the same form: who gave notice, the notice date and the last rent day, under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", with the same reasons. The tenancy SHALL record the user who added it. The owner SHALL be able to attach the signed lease in the same form ("Attaching the lease on the new tenant form"). After saving, the owner SHALL land on the Tenancy page, which shows the new tenancy. A member SHALL NOT be able to add a tenant.

#### Scenario: Adding an open-ended tenancy
- **WHEN** today is `2026-11-22`, and Annika, owner of `Kuusikuja 3 B 12` since `2025-03-01` with no tenancy, adds `Aino Koski`, open-ended, contract made `12.2.2025`, starting `1.3.2025`, rent `890`, due day `5`
- **THEN** the Tenancy page shows `Aino Koski`, "Voimassa", "Toistaiseksi voimassa", contract made `12.2.2025`, start `1.3.2025`, rent `890,00 €/kk` and due day "kuun 5. päivä"

#### Scenario: Adding a fixed-term tenancy
- **WHEN** Annika adds `Mikko Lehtinen`, fixed-term from `1.1.2027` to `31.12.2027`, to a vacant flat
- **THEN** the Tenancy page shows `Mikko Lehtinen` with "Alkaa 1.1.2027" and the term `1.1.2027–31.12.2027`

#### Scenario: Contract made defaults to the start date
- **WHEN** today is `2026-12-29`, and an owner enters the start date `1.12.2026` in the new tenant form and leaves the choice and *Sopimus tehty* untouched
- **THEN** the choice is *On tehty*, and *Sopimus tehty* shows `1.12.2026`

#### Scenario: A coming tenancy defaults to a contract not made
- **WHEN** today is `2026-12-29`, and an owner enters the start date `1.2.2027` in the new tenant form and leaves the choice untouched
- **THEN** the choice is *Ei vielä*, and the form shows no *Sopimus tehty*

#### Scenario: Today's start defaults to a contract made
- **WHEN** today is `2026-12-29`, and an owner enters the start date `29.12.2026` and leaves the choice untouched
- **THEN** the choice is *On tehty*, and *Sopimus tehty* shows `29.12.2026`

#### Scenario: The owner's choice stays when the start changes
- **WHEN** today is `2026-12-29`, and an owner chooses *On tehty*, enters `20.12.2026` as *Sopimus tehty* and then the start date `1.2.2027`
- **THEN** the choice is still *On tehty*, and *Sopimus tehty* shows `20.12.2026`

#### Scenario: A typed contract date or a lease keeps the contract made
- **WHEN** today is `2026-11-22`, and an owner enters the start date `1.11.2026`, changes *Sopimus tehty* to `20.10.2026` or chooses a file for the lease without touching the choice, and then changes the start to `1.2.2027`
- **THEN** the choice is still *On tehty*, and the date or the file is still in the form

#### Scenario: Adding a tenant before the contract is made
- **WHEN** today is `2026-12-29`, `Koivupolku 7 A 4` has no tenancy, and Annika adds `Sara Niemi`, open-ended from `1.2.2027`, with *Ei vielä*, rent `780` and due day `1`
- **THEN** the Tenancy page shows `Sara Niemi` with "Alkaa 1.2.2027" and *Sopimus tekemättä*, and *Sopimus tehty* reads *Ei vielä*

#### Scenario: Adding an earlier tenancy with its ending
- **WHEN** today is `2026-11-22`, the flat's tenancy of `Aino Koski` runs open-ended from `2025-03-01`, and Annika adds `Pekka Virtanen`, open-ended from `1.6.2023`, with the tenant's notice on `20.1.2025` and the last rent day `28.2.2025`
- **THEN** the tenancy is stored with the last rent day `2025-02-28`, and the Tenancy page lists `Pekka Virtanen` as ended under the other tenancies

#### Scenario: The ending of an earlier tenancy follows the notice rules
- **WHEN** today is `2026-11-22`, and an owner adds an open-ended tenancy from `1.6.2023` with the landlord's notice on `10.1.2025`, the contract made on `15.5.2023` and the last rent day `28.2.2025`
- **THEN** it is refused with the reason `tenancy_end_before_notice_period`, because the earliest last rent day is `2025-07-31`, and nothing is stored

#### Scenario: The ending can't be recorded for a tenancy that hasn't started
- **WHEN** today is `2026-11-22`, and an owner sends a new tenancy starting `2027-01-01` with an agreed ending on `20.11.2026` and the last rent day `31.12.2026` to the server
- **THEN** it is refused with the reason `tenancy_notice_before_start`, and nothing is stored

#### Scenario: A member can't add a tenant
- **WHEN** Jussi, a member of the flat, sends a new tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Tenancy dates and details
A tenancy SHALL start and end on any day. The tenancies of a flat SHALL NOT overlap (`tenancy_overlaps`); a tenancy without an end runs indefinitely, so no tenancy can be added after it. An earlier tenancy MAY be added afterwards, before the others, to record the history: a fixed-term one with its term, and an open-ended one with its ending (see "Adding a tenant"), whose last rent day is then its end for the overlap. A tenancy SHALL NOT start before the start of the flat's first ownership period (`tenancy_start_before_ownership`). *Contract made* SHALL NOT be in the future (`tenancy_contract_made_in_future`). A contract not made SHALL have no date, and SHALL NOT limit the start: a tenancy MAY start on any day before or after today with its contract not made. A fixed-term tenancy SHALL have an end date after its start (`tenancy_end_before_start`); an open-ended one SHALL have none until it is ended. Each tenant's first name SHALL NOT be empty (`tenant_name_required`), and their full name SHALL be at most 100 characters (`tenant_name_too_long`); the phone number SHALL be at most 30 characters (`tenant_phone_too_long`); the email address, when given, SHALL be valid (`email_invalid`). The due day SHALL be a whole number from 1 to 31 (`tenancy_due_day_invalid`), and in a month with fewer days it SHALL be the month's last day.

**No Playwright test:** these are server-side rules and pure date calculations; Vitest covers them, and "Adding a tenant" and "Ending a tenancy" show reasons in the browser.

#### Scenario: A tenancy overlapping the previous one is refused
- **WHEN** the flat's previous tenancy ends on `2026-12-31`, and an owner adds a tenancy starting `2026-12-15`
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: A new tenant can be added during the notice period
- **WHEN** the flat's tenancy has notice given with the last rent day `2026-12-31`, and an owner adds a tenancy starting `2027-01-01`
- **THEN** the new tenancy is stored, and the previous one still ends on `2026-12-31`

#### Scenario: A tenancy can't be added while one runs without an end
- **WHEN** the flat has an open-ended tenancy that hasn't been ended, and an owner adds a tenancy starting `2030-01-01`
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: An earlier tenancy can be added afterwards
- **WHEN** the flat's only tenancy starts on `2025-03-01`, and an owner adds a fixed-term tenancy from `1.6.2023` to `28.2.2025`
- **THEN** it is stored and listed under the other tenancies

#### Scenario: An earlier open-ended tenancy without its ending is refused
- **WHEN** the flat's only tenancy starts on `2025-03-01`, and an owner adds an open-ended tenancy from `1.6.2023` without an ending
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: A tenancy before the ownership is refused
- **WHEN** the flat's first ownership period starts on `2025-03-01`, and an owner adds a tenancy starting `2025-02-15`
- **THEN** it is refused with the reason `tenancy_start_before_ownership`

#### Scenario: Contract made in the future is refused
- **WHEN** today is `2026-11-22`, and an owner adds a tenancy with the contract made `30.11.2026`
- **THEN** it is refused with the reason `tenancy_contract_made_in_future`

#### Scenario: A contract not made needs no date
- **WHEN** today is `2026-12-29`, and an owner sends a tenancy starting `2027-02-01` with its contract not made and no date to the server
- **THEN** it is stored with its contract not made and no contract made date

#### Scenario: A started tenancy can have its contract not made
- **WHEN** today is `2026-12-29`, and an owner adds a tenancy starting `2026-12-01` with its contract not made
- **THEN** it is stored with its contract not made

#### Scenario: A fixed term ending before it starts is refused
- **WHEN** an owner adds a fixed-term tenancy from `1.1.2027` to `31.12.2026`
- **THEN** it is refused with the reason `tenancy_end_before_start`

#### Scenario: Invalid tenant details are refused
- **WHEN** an owner adds a tenancy with a tenant without a first name, or the email `aino@`, or the due day `0` or `32`
- **THEN** it is refused with the reason `tenant_name_required`, `email_invalid` or `tenancy_due_day_invalid` respectively

#### Scenario: The due day falls on the last day of a short month
- **WHEN** a tenancy's due day is 31
- **THEN** its due date in February 2027 is `2027-02-28`, and in April 2027 `2027-04-30`

#### Scenario: A second tenant's details are checked
- **WHEN** an owner adds a tenancy with `Aino Koski` and a second tenant with the last name `Lehtinen` and no first name
- **THEN** it is refused with the reason `tenant_name_required` on the second tenant, and nothing is stored

### Requirement: The rent of a new tenancy
The new tenant form SHALL always ask for the rent, also for an earlier tenancy, and the rent SHALL be required (`amount_invalid`). The field SHALL suggest the latest rent of the flat's previous tenancy, the one that starts last before the new start date, or be empty when there is none. The rent SHALL be saved as the new tenancy's first rent period from its start day ("The rent of a tenancy"), together with the tenancy or not at all. Adding a tenancy SHALL NOT change any other tenancy's rent.

#### Scenario: The form suggests the previous tenancy's rent
- **WHEN** `Aino Koski`'s tenancy runs from `2025-03-01` with the rent 85000 cents and 89000 cents from `2026-03-01`, she has given notice to `2026-12-31`, and an owner enters the start date `1.1.2027` for a new tenant
- **THEN** the rent field shows `890,00`

#### Scenario: The first tenancy's rent field is empty
- **WHEN** the flat has no tenancy, and an owner opens the new tenant form
- **THEN** the rent field is empty

#### Scenario: The rent starts on the tenancy's start day
- **WHEN** Annika adds a tenancy starting `15.1.2027` with the rent `910`
- **THEN** the tenancy is stored with one rent period, 91000 cents from `2027-01-15` with no end

#### Scenario: The rent is required
- **WHEN** an owner saves the new tenant form with the rent empty
- **THEN** it is refused with the reason `amount_invalid` under the rent, and nothing is stored

#### Scenario: An earlier tenancy gets its own rent
- **WHEN** `Aino Koski`'s tenancy runs from `2025-03-01` with the rent 89000 cents, and Annika adds `Pekka Virtanen`'s earlier tenancy from `1.6.2023` to `28.2.2025` with the rent `820`
- **THEN** `Pekka Virtanen`'s tenancy has 82000 cents from `2023-06-01`, and `Aino Koski`'s rent is unchanged

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page, or from *Aiemmat vuokrasuhteet* on it when the flat is vacant ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the full name of every tenant, each with call and email links of their own for the phone and email given, its status, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first, when there are more than one (one period is the rent and start date already shown); when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. A tenancy whose contract isn't made ("Marking a tenancy's contract made") SHALL show *Sopimus tekemättä* beside its status, both as the current tenancy and in the list of other tenancies, and its *Sopimus tehty* SHALL read *Ei vielä*; the page of another tenancy ("The page of another tenancy") SHALL show it the same way. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel, and to correct a recorded ending ("Correcting an ending"); members SHALL NOT. For everyone with access, each of the other tenancies SHALL open its own page ("The page of another tenancy"). The page SHALL offer owners to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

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

#### Scenario: A coming tenancy's contract not made is shown in the list
- **WHEN** today is `2026-12-29`, `Aino Koski`'s tenancy has the tenant's notice with the last rent day `2027-01-31`, and `Sara Niemi`'s tenancy from `2027-02-01` has its contract not made
- **THEN** the Tenancy page shows `Aino Koski` without *Sopimus tekemättä*, and `Sara Niemi`'s row under the other tenancies shows *Sopimus tekemättä*

#### Scenario: A contract made shows its date
- **WHEN** `Aino Koski`'s contract was made on `2025-02-12`
- **THEN** the Tenancy page shows *Sopimus tehty* `12.2.2025` and no *Sopimus tekemättä*

#### Scenario: A vacant flat offers to add a tenant
- **WHEN** today is `2027-01-10`, the flat's only tenancy ended on `2026-12-31`, and Annika opens the Tenancy page
- **THEN** the page says the flat is vacant since the tenancy ended on `31.12.2026`, lists that tenancy under the other tenancies, and shows "Lisää vuokralainen"

#### Scenario: Adding an earlier tenancy from the tenancy page
- **WHEN** `Aino Koski`'s open-ended tenancy runs, and Annika selects "Lisää aiempi vuokrasuhde" on the Tenancy page
- **THEN** the new tenant form opens

#### Scenario: Correcting an earlier tenancy from the list
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy under the other tenancies, and Annika selects it and then *Muokkaa* on the page that opens
- **THEN** the correction form of `Pekka Virtanen`'s tenancy opens, and closing it returns to his page

#### Scenario: A tenancy that hasn't started can't be ended
- **WHEN** today is `2026-11-22`, and the flat's current tenancy, `Mikko Lehtinen`'s, starts on `2027-01-01`
- **THEN** the Tenancy page offers no "Päätä vuokrasuhde" for it

#### Scenario: A member sees the tenancy but can't change it
- **WHEN** Jussi, a member of the flat, opens its Tenancy page
- **THEN** he sees the tenants' names, contact links, the occupants, the rent card and the fees card, no button to add, edit, end or cancel, to change or undo the rent or the occupants, to add a one-off month, or to add or change a fee, and the one-off months don't open a form

#### Scenario: The rent card with one rent
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s only rent is 89000 cents from `2025-03-01`
- **THEN** the rent card shows `890,00 €/kk` and "1.3.2025 alkaen" once, no list of rent changes, and to Annika *Muuta* but no *Peru viimeisin muutos*

#### Scenario: Each tenant has their own contact links
- **WHEN** a tenancy has `Aino Koski` with the phone `040 123 4567` and `Mikko Lehtinen` with the phone `050 765 4321` and the email `mikko@example.com`
- **THEN** the page shows a call link for `Aino Koski`, and a call link and an email link for `Mikko Lehtinen`, each link's accessible name naming its tenant

### Requirement: Tenancy statuses
A tenancy's status on a given day SHALL be: *Starts* (with the start date) before its start; *Ends* (with the end date) for a fixed-term tenancy that hasn't been ended early; *Notice given* (with the last rent day) from the notice date until the last rent day for one that has been ended; and *Active* otherwise while it runs. After its last day it SHALL be *Ended*. A flat SHALL be *Let* while a tenancy runs, *Notice given* while it runs with notice given, and *Vacant* when no tenancy runs; a vacant flat with a tenancy to come SHALL show when it starts.

**No Playwright test:** a pure calculation from a tenancy's dates and today; Vitest covers it, and the tenancy page and the flats list show it in the browser tests of "The tenancy page", "Ending a tenancy" and "Listing flats".

#### Scenario: Statuses through an ended tenancy
- **WHEN** an open-ended tenancy starts on `2025-03-01`, notice was given on `2026-11-22` and its last rent day is `2026-12-31`
- **THEN** on `2025-02-28` it is *Starts 1.3.2025*, on `2026-11-21` *Active*, on `2026-12-31` *Notice given* and on `2027-01-01` *Ended*, and the flat is *Vacant* on `2027-01-01`

#### Scenario: A fixed-term tenancy shows when it ends
- **WHEN** a fixed-term tenancy runs from `2027-01-01` to `2027-12-31`
- **THEN** on `2027-06-01` it is *Ends 31.12.2027*, and on `2028-01-01` *Ended*

### Requirement: Notice periods
The earliest last rent day SHALL be calculated from the notice date, who gave notice and the tenancy, by CONCEPT.md §4.2: the notice period runs from the last day of the month in which notice was given, and the last rent day is the last day of the month the period ends in. The tenant's notice period SHALL be 1 month. The landlord's SHALL be, for a contract made before `2026-10-01`, 6 months if the tenancy has lasted at least 1 year on the notice date and otherwise 3; and for a contract made on or after `2026-10-01`, 4 months if it has lasted at least 2 years and otherwise 3. A contract not made ("Marking a tenancy's contract made") SHALL count as made on or after `2026-10-01`: it can only be made from now on. An agreed ending, a court's permission and another legal ground SHALL have no notice period. The landlord's hint in the ending form SHALL give the date the contract was made, or for a contract not made say that the rule for contracts made from `1.10.2026` applies.

**No Playwright test:** a pure calculation; Vitest covers it, and "Ending a tenancy" shows the suggested date in the browser.

#### Scenario: The tenant's notice ends at the end of the next month
- **WHEN** the tenant gives notice on `2026-11-22`
- **THEN** the earliest last rent day is `2026-12-31`

#### Scenario: Landlord's notice under an older contract after a year
- **WHEN** the contract was made on `2025-02-12`, the tenancy started on `2025-03-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 6 months, and the earliest last rent day is `2027-05-31`

#### Scenario: Landlord's notice under an older contract within the first year
- **WHEN** the contract was made on `2026-05-20`, the tenancy started on `2026-06-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 3 months, and the earliest last rent day is `2027-02-28`

#### Scenario: Landlord's notice under a newer contract within two years
- **WHEN** the contract was made on `2026-10-15`, the tenancy started on `2026-11-01`, and the landlord gives notice on `2028-03-10`
- **THEN** the notice period is 3 months, and the earliest last rent day is `2028-06-30`

#### Scenario: Landlord's notice under a newer contract after two years
- **WHEN** the contract was made on `2026-10-01`, the tenancy started on `2026-10-01`, and the landlord gives notice on `2028-11-10`
- **THEN** the notice period is 4 months, and the earliest last rent day is `2029-03-31`

#### Scenario: Landlord's notice under a contract not made
- **WHEN** the contract isn't made, the tenancy started on `2025-03-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 3 months, as for a newer contract within two years, and the earliest last rent day is `2027-02-28`

#### Scenario: The ending form's hint for a contract not made
- **WHEN** the same tenancy's contract isn't made, and Annika chooses the landlord's notice on `22.11.2026` in its ending form
- **THEN** the hint says that the rule for contracts made from `1.10.2026` applies, the notice period is 3 months and the earliest last rent day is `28.2.2027`

### Requirement: Ending a tenancy
An owner SHALL be able to end an open-ended tenancy that hasn't been ended: who gave notice (the tenant, the landlord, by agreement, or another legal ground such as rescission or an estate's notice), the date notice was received and the last rent day. The last rent day SHALL default to the earliest date from "Notice periods", and the form SHALL explain the period. The notice date SHALL NOT be in the future (`tenancy_notice_in_future`) or before the tenancy's start (`tenancy_notice_before_start`), and the last rent day SHALL NOT be before the notice date (`tenancy_end_before_notice`). For the tenant's notice, an agreed ending and another legal ground, any last rent day on or after the notice date SHALL be accepted: the contract may shorten the tenant's period or count it from mid-month, and the app doesn't check the other grounds. For the landlord's notice a last rent day before the earliest date SHALL be refused with the reason `tenancy_end_before_notice_period`. A tenancy already ended SHALL be refused with the reason `tenancy_already_ending`. A member SHALL NOT be able to end a tenancy.

#### Scenario: The tenant gives notice
- **WHEN** today is `2026-11-22`, and Annika ends the tenancy of `Aino Koski`, notice given by the tenant on `22.11.2026`, keeping the suggested last rent day
- **THEN** the form suggested `31.12.2026`, and the Tenancy page shows "Irtisanottu · päättyy 31.12.2026" and that the tenant gave notice on `22.11.2026`

#### Scenario: A mid-month last rent day is accepted for the tenant's notice
- **WHEN** the tenant gives notice on `2026-11-10` and the owner sets the last rent day `15.12.2026`
- **THEN** the tenancy is ended with the last rent day `2026-12-15`

#### Scenario: The landlord's notice can't be shorter than the law allows
- **WHEN** the earliest last rent day for the landlord's notice is `2027-05-31`, and the owner sets `31.3.2027`
- **THEN** it is refused with the reason `tenancy_end_before_notice_period`, and the tenancy is unchanged

#### Scenario: An agreed ending can be on any day after the notice
- **WHEN** the owner ends a tenancy by agreement on `2026-11-22` with the last rent day `30.11.2026`
- **THEN** the tenancy is ended with the last rent day `2026-11-30`

#### Scenario: A notice date in the future is refused
- **WHEN** today is `2026-11-22`, and the owner enters the notice date `1.12.2026`
- **THEN** it is refused with the reason `tenancy_notice_in_future`

#### Scenario: A member can't end a tenancy
- **WHEN** Jussi, a member, sends ending a tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged

### Requirement: Ending a fixed-term tenancy early
A fixed-term tenancy SHALL end by itself on its end date, with no action. It SHALL NOT be ended by the tenant's or the landlord's ordinary notice (`tenancy_fixed_term_notice`). An owner SHALL be able to end it early by agreement, with a court's permission, or on another legal ground such as rescission or an estate's notice: the date it was agreed or permitted, which SHALL NOT be in the future (`tenancy_notice_in_future`), and a last rent day on or after it (`tenancy_end_before_notice`) and before the term's end (`tenancy_end_after_term`). The form SHALL say that the contract usually can't be ended by notice and show no notice period.

#### Scenario: Ending a fixed term by agreement
- **WHEN** a fixed-term tenancy runs from `2027-01-01` to `2027-12-31`, and Annika ends it by agreement on `15.5.2027` with the last rent day `30.6.2027`
- **THEN** the Tenancy page shows "Irtisanottu · päättyy 30.6.2027"

#### Scenario: Another legal ground ends a fixed term early
- **WHEN** a fixed-term tenancy runs from `2027-01-01` to `2027-12-31`, and the owner records another legal ground (rescission) on `3.3.2027` with the last rent day `31.3.2027`
- **THEN** the tenancy is ended with the last rent day `2027-03-31`

#### Scenario: Notice on a fixed term is refused
- **WHEN** an owner sends the tenant's notice for a fixed-term tenancy to the server
- **THEN** it is refused with the reason `tenancy_fixed_term_notice`, and the tenancy is unchanged

### Requirement: Cancelling an ending
An owner SHALL be able to cancel the ending of a tenancy before its last rent day has passed, after a confirmation. An open-ended tenancy SHALL then run with no end again, and a fixed-term tenancy SHALL end on its original term's end again. Cancelling SHALL be refused when a later tenancy of the flat would overlap the tenancy as restored (`tenancy_cancel_later_tenancy`), when the tenancy hasn't been ended (`tenancy_not_ending`) or when its last rent day has passed (`tenancy_already_ended`). A later tenancy that starts after a fixed term's original end SHALL NOT prevent cancelling. A member SHALL NOT be able to cancel.

#### Scenario: Cancelling the tenant's notice
- **WHEN** today is `2026-11-25`, and the tenancy of `Aino Koski` ends on `2026-12-31` after the tenant's notice, and Annika cancels the ending
- **THEN** the Tenancy page shows `Aino Koski` as "Voimassa" with no end and no notice

#### Scenario: Cancelling after the last rent day is refused
- **WHEN** today is `2027-01-02`, and an owner cancels the ending of a tenancy whose last rent day was `2026-12-31`
- **THEN** it is refused with the reason `tenancy_already_ended`

#### Scenario: Cancelling is refused when a new tenancy follows
- **WHEN** a tenancy ends on `2026-12-31` and the next one starts on `2027-01-01`, and an owner cancels the first one's ending
- **THEN** it is refused with the reason `tenancy_cancel_later_tenancy`

#### Scenario: A later tenancy after the original term doesn't prevent cancelling
- **WHEN** a fixed-term tenancy runs from `2027-01-01` to `2027-12-31` and was ended by agreement with the last rent day `2027-06-30`, the next tenancy starts on `2028-02-01`, and today is `2027-06-15`
- **THEN** cancelling the ending succeeds, and the tenancy ends on `2027-12-31` again

### Requirement: Correcting a tenancy
An owner SHALL be able to correct a tenancy's details: the tenants with their names, phones and emails, also adding and removing one ("The tenants of a tenancy"), the contract type, whether the contract is made and the date it was made, start, the fixed term's end and the due day, with the same checks as adding against the flat's other tenancies. When an ending is recorded, the corrected tenancy SHALL still fit it under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the correction SHALL be refused with the reason `tenancy_correction_conflicts_ending`. The recorded ending itself SHALL be corrected separately ("Correcting an ending"). A correction made on details that have changed since the form was opened SHALL be refused with the reason `tenancy_changed`, so that a tenant added meanwhile is not lost. The correction SHALL change the tenancy in place, without a history. The rent SHALL NOT be changed in this form; the form SHALL offer owners *Muuta vuokraa*, which opens the tenancy's rent form ("Changing a tenancy's rent") and returns to the tenancy's page ("The page of another tenancy"), so every tenancy's rent can be changed, not only the current one's. A corrected start moves the first rent period with it ("Rent changes stay inside their tenancy"). The form SHALL have the same choice *Onko sopimus tehty?* as "Adding a tenant", showing the tenancy's own state and not following the start. Choosing *Ei vielä* SHALL store the contract as not made and drop its date, which undoes a contract marked made by mistake ("Marking a tenancy's contract made"); choosing *On tehty* SHALL need the date. A member SHALL NOT be able to correct a tenancy.

#### Scenario: Correcting the tenant's phone number
- **WHEN** Annika corrects the phone number of `Aino Koski` to `040 765 4321`
- **THEN** the Tenancy page shows `040 765 4321`, and no earlier number is kept

#### Scenario: Changing an earlier tenancy's rent from its correction form
- **WHEN** `Pekka Virtanen`'s ended tenancy ran from `2023-06-01` with the rent 82000 cents, and Annika opens its correction form, selects "Muuta vuokraa" and sets `850` from `1.6.2024`
- **THEN** `Pekka Virtanen`'s page opens, and its rent card shows `850,00 €/kk`

#### Scenario: A correction can't make tenancies overlap
- **WHEN** the previous tenancy ended on `2025-02-28`, and an owner corrects the next tenancy's start to `2025-02-15`
- **THEN** it is refused with the reason `tenancy_overlaps`, and the tenancy is unchanged

#### Scenario: A correction must fit a recorded ending
- **WHEN** `Aino Koski`'s open-ended tenancy has the tenant's notice with the last rent day `2026-12-31`, and an owner corrects it to fixed-term ending `30.11.2026`
- **THEN** it is refused with the reason `tenancy_correction_conflicts_ending`, and the tenancy is unchanged

#### Scenario: A tenant added meanwhile is not lost
- **WHEN** Annika opens the correction form of `Aino Koski`'s tenancy, the co-owner Jussi adds `Mikko Lehtinen` to it and saves, and Annika then saves her form with another due day
- **THEN** Annika's correction is refused with the reason `tenancy_changed`, and the tenancy still has both tenants and its earlier due day

#### Scenario: Undoing a contract marked made by mistake
- **WHEN** Annika marked `Sara Niemi`'s contract made on `2027-01-10` by mistake, opens *Muokkaa* on her tenancy, chooses *Ei vielä* and saves
- **THEN** `Sara Niemi`'s page shows *Sopimus tekemättä*, and *Sopimus tehty* reads *Ei vielä*

#### Scenario: The correction form shows the contract not made
- **WHEN** `Sara Niemi`'s contract isn't made, and Annika opens *Muokkaa* on her tenancy
- **THEN** the choice is *Ei vielä*, and the form shows no *Sopimus tehty*

#### Scenario: A member can't correct a tenancy
- **WHEN** Jussi, a member, sends a correction to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged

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

### Requirement: Changing a tenancy's rent
An owner of a flat SHALL be able to change a tenancy's rent from a date, from the rent card on the Tenancy page ("The tenancy page") or from the tenancy's correction form ("Correcting a tenancy"). The date SHALL be the first of a month, or the tenancy's start day (`amount_date_not_month_start`); SHALL NOT be before the tenancy's start (`rent_date_before_tenancy`) or after its last day when it has one (`rent_date_after_tenancy`); and SHALL NOT be before the start of the latest rent period (`amount_date_too_early`), unless it is before the first rent period's start, where no rent is in effect: such a rent SHALL fill those months with a period from the date to the day before the first period's start. It MAY be in the future. A rent dated on the start of any of the tenancy's rent periods SHALL correct that period's amount instead of starting a new period, and the other periods and all dates SHALL stay as they are; so the first rent is corrected by dating it on the tenancy's start, and an earlier period, such as one that filled a migrated tenancy's first months, by dating it on that period's start. A tenancy without a rent SHALL get its first rent the same way. The form SHALL show the current rent and the difference per month and in percent. A tenancy that isn't the flat's SHALL be refused with the reason `tenancy_not_found`. A member SHALL NOT be able to change the rent.

#### Scenario: Raising the rent from March
- **WHEN** today is `2026-11-22`, `Aino Koski`'s rent is 89000 cents from `2026-03-01`, and Annika sets `920` from `1.3.2027` on her Tenancy page
- **THEN** the rent card shows `890,00 €/kk` and the upcoming change "1.3.2027 alkaen 920,00 €/kk", and the changes list "1.3.2027 alkaen 920,00 €" above "1.3.2026 alkaen 890,00 €"

#### Scenario: The form shows the difference
- **WHEN** the rent is 89000 cents, and Annika enters `920`
- **THEN** the form shows "+30,00 €/kk (+3,4 %)"

#### Scenario: Correcting the first rent on the tenancy's start
- **WHEN** a tenancy starts on `2026-11-15` with the rent 90000 cents, and Annika sets `950` from `15.11.2026`
- **THEN** the tenancy's only rent period is 95000 cents from `2026-11-15`

#### Scenario: A mid-month date other than the start is refused
- **WHEN** a tenancy starts on `2025-03-01`, and an owner sets the rent from `15.3.2027`
- **THEN** it is refused with the reason `amount_date_not_month_start`, and nothing changes

#### Scenario: A date before the tenancy is refused
- **WHEN** a tenancy starts on `2025-03-01`, and an owner sets the rent from `1.1.2025`
- **THEN** it is refused with the reason `rent_date_before_tenancy`, and nothing changes

#### Scenario: A date after the tenancy is refused
- **WHEN** a tenancy's last rent day is `2027-01-31`, and an owner sets the rent from `1.2.2027`
- **THEN** it is refused with the reason `rent_date_after_tenancy`, and nothing changes

#### Scenario: A rent date before the latest change is refused
- **WHEN** a tenancy's latest rent period starts on `2026-03-01`, and an owner sets the rent from `1.6.2025`
- **THEN** it is refused with the reason `amount_date_too_early`, and nothing changes

#### Scenario: Filling the first months of a migrated tenancy
- **WHEN** a tenancy runs from `2025-03-01`, its only rent period is 89000 cents from `2026-01-01`, and Annika sets `850` from `1.3.2025`
- **THEN** the tenancy's rent is 85000 cents from `2025-03-01` to `2025-12-31` and 89000 cents from `2026-01-01` with no end, and a rent from `1.6.2025` is then refused with the reason `amount_date_too_early`

#### Scenario: Correcting an earlier rent period
- **WHEN** a tenancy runs from `2025-03-01`, its rent is 85000 cents from `2025-03-01` and 89000 cents from `2026-01-01`, and Annika sets `800` from `1.3.2025`
- **THEN** the tenancy's rent is 80000 cents from `2025-03-01` to `2025-12-31` and 89000 cents from `2026-01-01` with no end

#### Scenario: Another flat's tenancy is not found
- **WHEN** an owner sends a new rent for a tenancy of another flat to the server
- **THEN** it is refused with the reason `tenancy_not_found`, and nothing changes

#### Scenario: A member can't change the rent
- **WHEN** Jussi, a member, sends a new rent for the flat's tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: Undoing a tenancy's rent change
An owner SHALL be able to undo the latest change of a tenancy's rent when it has more than one rent period, after a confirmation naming the rent that stays in force. Undoing SHALL delete the latest period and make the previous one current again, with no end. The first rent SHALL NOT be undone, because a tenancy always has its rent: undoing a tenancy with one rent period or none SHALL be refused with the reason `amount_nothing_to_undo`, and the page SHALL NOT offer it. A member SHALL NOT be able to undo.

#### Scenario: Undoing a rent increase
- **WHEN** a tenancy's rent is 89000 cents from `2026-03-01` and 92000 cents from `2027-03-01`, and Annika undoes the latest change and confirms
- **THEN** the rent is 89000 cents from `2026-03-01` with no end, and no upcoming change is shown

#### Scenario: The first rent can't be undone
- **WHEN** a tenancy has one rent period, and an owner sends undoing its rent to the server
- **THEN** it is refused with the reason `amount_nothing_to_undo`, and nothing changes

#### Scenario: A member can't undo a rent change
- **WHEN** a tenancy's rent has two periods, and Jussi, a member, sends undoing the latest to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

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

### Requirement: Existing rents move to their tenancies
When this change is deployed, the rent periods each flat already has SHALL be copied to the tenancies they overlap, each clipped to the tenancy: a period starting before the tenancy SHALL start on the tenancy's start day, and a period running past the tenancy's last day SHALL have no end. Rent periods outside every tenancy SHALL NOT be copied. The flat-level rent periods SHALL then be deleted.

**No Playwright test:** a one-time database migration; a Workers test applies it to data stored in the previous schema.

#### Scenario: A rent spanning a tenant change is split
- **WHEN** before the migration the flat's rent is 80000 cents from `2025-01-01` to `2026-10-31` and 90000 cents from `2026-11-01`, `Pekka Virtanen`'s tenancy runs from `2025-01-01` to `2026-11-14`, and `Aino Koski`'s from `2026-11-15`
- **THEN** after it `Pekka Virtanen`'s tenancy has 80000 cents from `2025-01-01` to `2026-10-31` and 90000 cents from `2026-11-01` with no end, and `Aino Koski`'s has 90000 cents from `2026-11-15` with no end

#### Scenario: Rent outside every tenancy is left out
- **WHEN** before the migration a flat has the rent 89000 cents from `2025-03-01` and no tenancy
- **THEN** after it no tenancy has a rent, and the flat's rent period is no longer stored

#### Scenario: A tenancy that started before the rent was set
- **WHEN** before the migration a tenancy runs from `2024-06-01`, and the flat's rent is 89000 cents from `2025-01-01`
- **THEN** after it the tenancy has 89000 cents from `2025-01-01`, and its months before `2025-01` have no rent

### Requirement: Occupants of a tenancy
Each tenancy SHALL have its number of occupants, the persons living in the flat, as a sequence of periods, so that per-occupant usage charges and tenant fees follow it. The first period SHALL start on the tenancy's start day, and every later period on the first of a month after it. Periods SHALL follow each other without gaps or overlaps: a new period SHALL end the previous one on the day before it starts, and the latest period SHALL have no end, because the tenancy's own end bounds it. A month's occupants SHALL be those of the period containing the month's first day, or the tenancy's start day in the month it starts. The number SHALL be a whole number from 1 to 20 (`occupants_invalid`).

**No Playwright test:** rules for stored periods and pure calculations; Vitest covers them with the functions and the repository, and the browser tests of "Changing the occupants" and "The tenancy page" use them.

#### Scenario: The first occupants start on the tenancy's start day
- **WHEN** a tenancy starts on `2026-11-15` with two occupants
- **THEN** its only occupants period starts on `2026-11-15` with no end, and `2026-11` has two occupants

#### Scenario: A change of occupants ends the previous period the day before
- **WHEN** a tenancy has one occupant from `2025-03-01` and two from `2026-09-01`
- **THEN** the first period ends on `2026-08-31`, `2026-08` has one occupant and `2026-09` two

#### Scenario: Zero occupants is refused
- **WHEN** an owner sets the occupants to `0` or `21`
- **THEN** it is refused with the reason `occupants_invalid`, and nothing changes

### Requirement: Changing the occupants
An owner SHALL be able to change a tenancy's occupants from a date, from the occupants row on the Tenancy page. The date SHALL be the first of a month, or the tenancy's start day (`amount_date_not_month_start`); SHALL NOT be before the tenancy's start (`rent_date_before_tenancy`), after its last day when it has one (`rent_date_after_tenancy`), or before the latest period's start (`amount_date_too_early`). A number dated on the latest period's start SHALL correct that period instead of starting a new one. The form SHALL say that per-occupant charges and fees change from that month. An owner SHALL be able to undo the latest change when there are two periods or more, after a confirmation naming the number that stays in force; undoing a tenancy with one period SHALL be refused with the reason `occupants_nothing_to_undo`, and the page SHALL NOT offer it. A tenancy that isn't the flat's SHALL be refused with the reason `tenancy_not_found`. A member SHALL NOT be able to change or undo the occupants.

#### Scenario: A second occupant moves in
- **WHEN** today is `2026-11-24`, `Aino Koski`'s tenancy has one occupant from `2025-03-01`, and Annika sets `2` from `1.12.2026` on the Tenancy page
- **THEN** the occupants row shows `1` and the upcoming change "1.12.2026 alkaen 2"

#### Scenario: Correcting the occupants on the tenancy's start
- **WHEN** a tenancy that started on `2025-03-01` has one occupant from `2025-03-01` only, and Annika sets `2` from `1.3.2025`
- **THEN** the tenancy has one occupants period, two from `2025-03-01`

#### Scenario: Undoing an occupants change
- **WHEN** the tenancy has one occupant from `2025-03-01` and two from `2026-12-01`, and Annika undoes the latest change and confirms
- **THEN** the tenancy has one occupant from `2025-03-01` with no end

#### Scenario: The only occupants period can't be undone
- **WHEN** a tenancy has one occupants period, and an owner sends undoing it to the server
- **THEN** it is refused with the reason `occupants_nothing_to_undo`, and nothing changes

#### Scenario: A member can't change the occupants
- **WHEN** Jussi, a member, sends new occupants for the flat's tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: Tenant fees are recorded as periods
A tenancy SHALL have any number of tenant fees: what the tenant pays the landlord on top of the rent. A fee included in the rent is not recorded. Each tenant fee SHALL have a kind, *water*, *parking*, *sauna* or *other*; a description, required for *other* (`description_required`, 1 to 60 characters after trimming) and not stored for the other kinds; and a basis, *fixed* or *per occupant*. The kind and the basis SHALL NOT change after the fee is added. Tenant fees SHALL NOT be linked to the flat's usage charges. Each fee's amounts SHALL be its own sequence of periods inside the tenancy (a 0 € period may start after the tenancy's last day, "Occupants and fees stay inside their tenancy"): every start date the first of a month or the tenancy's start day, no gaps or overlaps, a new amount ending the previous period on the day before it starts, and the latest period with no end. A month's fee SHALL be that of the period containing the month's first day, or the tenancy's start day in the month it starts, times the month's occupants for a per-occupant fee. An amount SHALL be from 0 to 99 999,99 € with at most two decimals (`amount_invalid`). Tenant fees are rental income (form 7H row 2.1) for the year summary (#34).

**No Playwright test:** rules for stored periods and pure calculations; Vitest covers them with the functions and the repository, and the browser tests of the fee forms and the Tenancy page use them.

#### Scenario: A per-occupant water fee
- **WHEN** `Aino Koski`'s tenancy has a water fee of 2200 cents per occupant from `2025-03-01`, one occupant from `2025-03-01` and two from `2026-09-01`
- **THEN** the water fee is 2200 cents in `2026-08` and 4400 cents in `2026-09`

#### Scenario: A parking fee taken mid-tenancy
- **WHEN** `Aino Koski`'s tenancy started on `2025-03-01`, and it has a fixed parking fee of 1500 cents from `2026-02-01`
- **THEN** the parking fee is 1500 cents in `2026-02` and none in `2026-01`

### Requirement: Adding a tenant fee
An owner SHALL be able to add a tenant fee to a tenancy from the fees card on the tenancy's page ("The page of another tenancy"), also when the tenancy has ended: the kind, the description when the kind is *other*, the basis, the monthly amount and the start date. The basis SHALL default to *per occupant* for water and to *fixed* for the other kinds. The start date SHALL follow the date rules of "Changing a tenant fee". The form SHALL show the month's total the tenant pays from that date: the rent and the fees, the new one included. For a water fee, the form SHALL show how many of the flat's entries of the category `tenant_water_charge` are dated on or after the start date and their total, with a link to the Entries page, without blocking saving. When the fee would raise the expected rent of months that are paid ("The rent status of a month") above what is paid for them, the form SHALL say before saving how many months marked as paid become partly paid, without blocking saving. The fee and its first period SHALL be stored together or not at all. After saving, the owner SHALL land on the tenancy's page. A member SHALL NOT be able to add a tenant fee.

#### Scenario: Adding a parking fee
- **WHEN** today is `2026-11-24`, `Aino Koski`'s rent is 89000 cents, and Annika adds a fixed parking fee of `15` from `1.12.2026`
- **THEN** the form shows "949,00 €" from December before saving, and the Tenancy page's fees card lists `Autopaikka` `15,00 €/kk`, "1.12.2026 alkaen"

#### Scenario: Other fee with a description
- **WHEN** Annika chooses *Muu* on the fee form
- **THEN** the form shows the *Selite* field, and adding `Pyykkitupa`, fixed, `10` from `1.12.2026` lists `Pyykkitupa` `10,00 €/kk`

#### Scenario: Tenant water charge entries are warned about
- **WHEN** the flat has three `tenant_water_charge` entries of 4400 cents dated from `2026-01-05` to `2026-03-05`, and Annika enters a water fee from `1.1.2026`
- **THEN** the form says that there are 3 such entries from `1.1.2026` on, `132,00 €` in all, with a link to the Entries page, and saving keeps the entries

#### Scenario: A fee before the tenancy is refused
- **WHEN** a tenancy starts on `2025-03-01`, and an owner adds a fee from `1.1.2025`
- **THEN** it is refused with the reason `rent_date_before_tenancy`, and nothing is stored

#### Scenario: A member can't add a tenant fee
- **WHEN** Jussi, a member, sends a new tenant fee to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

#### Scenario: A fee that reopens paid months
- **WHEN** `Aino Koski`'s tenancy ran from `2025-10-01` to `2026-12-31` with the rent 85000 cents and two occupants, 85000 cents are paid for each month from October 2025 to November 2026, 89400 cents for December 2026, and Annika enters a water fee of `22` per occupant from `1.10.2025`
- **THEN** the form says that 14 months marked as paid become partly paid, and saving it leaves 4400 cents missing from each of them and December 2026 paid

#### Scenario: A fee that reopens no paid month
- **WHEN** Annika enters the same fee from `1.12.2026`
- **THEN** the form says nothing about paid months

### Requirement: Changing a tenant fee
An owner SHALL be able to give a tenant fee a new amount from a date, from the fee's *Muuta* on the tenancy's page ("The page of another tenancy"), to which the form returns. The form SHALL offer *Uusi summa* or *Päättyy*; *Päättyy* SHALL set the amount to 0 from the chosen date. The date SHALL be the first of a month, or the tenancy's start day (`amount_date_not_month_start`); SHALL NOT be before the tenancy's start (`rent_date_before_tenancy`), after its last day when it has one (`rent_date_after_tenancy`), or before the start of the fee's latest period (`amount_date_too_early`); it MAY be in the future. An amount dated on the latest period's own start SHALL correct that period instead of starting a new one. The form SHALL show the fee's amounts, newest first, and the number of paid months the change makes partly paid, as when adding a fee ("Adding a tenant fee"). A fee that isn't the tenancy's, or a tenancy that isn't the flat's, SHALL be refused with the reason `tenant_fee_not_found`. A write based on a latest period that has changed meanwhile SHALL be refused with the reason `amount_changed`. A member SHALL NOT be able to change a tenant fee.

#### Scenario: The tenant gives up the parking space
- **WHEN** today is `2026-11-24`, the parking fee is 1500 cents from `2026-02-01`, and Annika chooses *Päättyy* from `1.1.2027`
- **THEN** the fees card shows `Autopaikka` `15,00 €/kk` with the upcoming change "1.1.2027 alkaen 0,00 €/kk"

#### Scenario: An ended fee is listed apart
- **WHEN** today is `2027-02-10`, and the parking fee is 1500 cents from `2026-02-01` and 0 cents from `2027-01-01`
- **THEN** the fees card lists `Autopaikka` as ended with "Päättyi 31.12.2026", and leaves it out of the month's total

#### Scenario: A fee date after the tenancy is refused
- **WHEN** a tenancy's last rent day is `2027-01-31`, and an owner sets a fee from `1.2.2027`
- **THEN** it is refused with the reason `rent_date_after_tenancy`, and nothing changes

#### Scenario: Another tenancy's fee is not found
- **WHEN** an owner sends a new amount for a fee of another flat's tenancy to the server
- **THEN** it is refused with the reason `tenant_fee_not_found`, and nothing changes

#### Scenario: A member can't change a tenant fee
- **WHEN** Jussi, a member, sends a new amount for the tenancy's parking fee to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

#### Scenario: A raised fee reopens paid months
- **WHEN** the parking fee is 1500 cents from `2026-02-01`, October, November and December 2026 are paid in full with it, and Annika enters `20` from `1.11.2026`
- **THEN** the form says that 2 months marked as paid become partly paid, and choosing *Päättyy* shows no such number

### Requirement: Undoing a tenant fee change
An owner SHALL be able to undo the latest change of a tenant fee, from its change form, after a confirmation that names the amount that stays in force or says that the fee will be removed. Undoing SHALL delete the latest period and make the previous one current again, with no end. When the deleted period was the fee's only one, the fee itself SHALL be removed with it. Undoing a fee without periods SHALL be refused with the reason `amount_nothing_to_undo`. A member SHALL NOT be able to undo.

#### Scenario: Undoing a fee's ending
- **WHEN** the parking fee is 1500 cents from `2026-02-01` and 0 cents from `2027-01-01`, and Annika undoes the latest change and confirms
- **THEN** the parking fee is 1500 cents from `2026-02-01` with no end

#### Scenario: Undoing a fee's only amount removes it
- **WHEN** the sauna fee's only period is 1000 cents from `2026-12-01`, and Annika undoes it and confirms
- **THEN** the tenancy has no sauna fee, and its other fees are unchanged

#### Scenario: A member can't undo a tenant fee change
- **WHEN** Jussi, a member, sends undoing the parking fee's latest change to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: Occupants and fees of a new tenancy
The new tenant form SHALL ask for the number of occupants (`occupants_invalid`), defaulting to the number of tenants in the form until the owner changes it, saved as the tenancy's first occupants period from its start day. When the flat has a previous tenancy (the one that starts last before the new start date) with fees not ended on its last day, the form SHALL list them, each with its kind or description, basis and latest amount, unchecked, saying that a fee left unchecked is included in the rent. Each checked fee SHALL be saved as a fee of the new tenancy with the same kind, description, basis and amount from the new tenancy's start day. The form SHALL show the month's total the tenant pays: the rent and the checked fees with the occupants given. The occupants and the fees SHALL be stored together with the tenancy or not at all. Adding a tenancy SHALL NOT change another tenancy's occupants or fees.

#### Scenario: The occupants of a new tenancy
- **WHEN** Annika adds a tenancy starting `15.1.2027` with `2` occupants
- **THEN** the tenancy is stored with one occupants period, two from `2027-01-15` with no end

#### Scenario: The previous tenancy's fees are offered unchecked
- **WHEN** `Aino Koski`'s tenancy ends on `2026-12-31` with a water fee of 2200 cents per occupant and a parking fee of 1500 cents, and an owner opens the new tenant form with the start `1.1.2027`
- **THEN** the form lists `Vesimaksu` "22,00 €/asukas" and `Autopaikka` `15,00 €`, both unchecked

#### Scenario: A checked fee is copied to the new tenancy
- **WHEN** on that form Annika enters the rent `890`, `1` occupant and checks only `Vesimaksu`
- **THEN** the form shows "912,00 €" a month, and the new tenancy has a water fee of 2200 cents per occupant from `2027-01-01`, and no parking fee

#### Scenario: No fees are offered for the first tenancy
- **WHEN** the flat has no tenancy, and an owner opens the new tenant form
- **THEN** the form asks for the occupants with `1` and lists no fees

#### Scenario: The occupants follow the number of tenants
- **WHEN** an owner adds a second tenant in the new tenant form without touching the number of occupants
- **THEN** the number of occupants is `2`, and removing the second tenant makes it `1` again

#### Scenario: The owner's number of occupants stays
- **WHEN** an owner sets the number of occupants to `3` in the new tenant form and then adds a second tenant
- **THEN** the number of occupants is still `3`

#### Scenario: Correcting the tenants keeps the occupants
- **WHEN** a tenancy has one tenant and one occupant, and an owner adds a second tenant in the correction form
- **THEN** the tenancy still has one occupant

### Requirement: Occupants and fees stay inside their tenancy
A tenancy's occupants and fee periods SHALL stay within the tenancy, as its rent does. Ending a tenancy ("Ending a tenancy", "Ending a fixed-term tenancy early") or correcting its fixed term's end so that its last day is before the latest occupants period's start or a fee's latest period start SHALL be refused with the reason `tenancy_has_changes_after_end`, after the rent's own check ("Rent changes stay inside their tenancy"). A fee's period of 0 € that starts after the last day only records that the fee ends, and SHALL NOT block it. Correcting the start SHALL move the occupants' first period, and each fee's first period, to the new start when that period started on the old start or the new start is after it; a new start on or after the second period's start of the occupants or of a fee SHALL be refused with the reason `tenancy_start_after_change`. Removing a tenancy that hasn't started SHALL remove its occupants and fees with it.

**No Playwright test:** server-side checks with the same forms and reason display as the tenancy forms' browser tests; Vitest covers them.

#### Scenario: Ending before a fee change is refused
- **WHEN** the parking fee is 1500 cents from `2026-02-01` and 2000 cents from `2027-03-01`, and an owner ends the tenancy with the last rent day `2027-01-31`
- **THEN** it is refused with the reason `tenancy_has_changes_after_end`, and the tenancy and its fees are unchanged

#### Scenario: A fee ended after the last day doesn't block ending
- **WHEN** the parking fee is 1500 cents from `2026-02-01` and 0 cents from `2027-01-01`, and an owner ends the tenancy with the last rent day `2026-12-31`
- **THEN** the tenancy ends on `2026-12-31`, and the parking fee keeps its periods

#### Scenario: Ending before an occupants change is refused
- **WHEN** the tenancy has two occupants from `2027-03-01`, and an owner ends it with the last rent day `2027-01-31`
- **THEN** it is refused with the reason `tenancy_has_changes_after_end`, and nothing changes

#### Scenario: Moving the start moves the first occupants and fees
- **WHEN** a tenancy, its first occupants period and its water fee start on `2025-03-01`, and its parking fee on `2026-02-01`, and an owner corrects the start to `2025-03-15`
- **THEN** the first occupants period and the water fee start on `2025-03-15`, and the parking fee still starts on `2026-02-01`

#### Scenario: A start after an occupants change is refused
- **WHEN** a tenancy starts on `2025-03-01` with an occupants change from `2026-09-01`, and an owner corrects the start to `2026-10-01`
- **THEN** it is refused with the reason `tenancy_start_after_change`, and nothing changes

#### Scenario: Removing a tenancy removes its fees
- **WHEN** `Mikko Lehtinen`'s tenancy starts on `2027-01-01` with a parking fee, and an owner removes it
- **THEN** no fee or occupants period of that tenancy remains

### Requirement: Existing tenancies get one occupant
When this change is deployed, every existing tenancy SHALL get one occupants period of one occupant from its start day, with no end, so that every tenancy has its occupants. Owners correct it by setting the number on the tenancy's start ("Changing the occupants").

**No Playwright test:** a one-time database migration; a Workers test applies it to data stored in the previous schema.

#### Scenario: An existing tenancy gets one occupant
- **WHEN** before the migration `Aino Koski`'s tenancy runs from `2025-03-01`
- **THEN** after it the tenancy has one occupant from `2025-03-01` with no end

### Requirement: A note on the tenant's contact details
The new tenant form and the tenancy correction form SHALL say under the phone and email fields that they are optional and worth filling in only if the owner uses them. The fields SHALL stay optional, and the note SHALL NOT block saving.

#### Scenario: The new tenant form explains the contact fields
- **WHEN** Annika opens the new tenant form of `Kuusikuja 3 B 12`
- **THEN** the form says under the phone and email fields that they are needed only if she uses them, and saving `Aino Koski` without a phone or email succeeds

#### Scenario: The correction form explains the contact fields
- **WHEN** Annika opens the correction form of `Aino Koski`'s tenancy
- **THEN** the form shows the same note under the phone and email fields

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

### Requirement: The page of another tenancy
Each of a flat's tenancies other than the current one, an ended one or one to come after the current one, SHALL have a page of its own, opened from its row under *Muut vuokrasuhteet* on the Tenancy page ("The tenancy page") by everyone with access to the flat. "The tenancy's page" means the Tenancy page for the current tenancy and this page for another one. Opening the address of this page for the current tenancy SHALL lead to the Tenancy page.

The page SHALL show the tenancy with the same cards as the Tenancy page shows the current one: the details, the occupants, the rent with its changes and one-off months, the fees, the deposit ("The deposit on the tenancy page") and the leases ("The lease on the tenancy page"). For an ended tenancy:
- the status SHALL be "Päättynyt" with the last rent day
- the occupants, the rent and the fees SHALL be those in effect on the last rent day, without an upcoming change
- the fees card's total SHALL be that of the last month, as a full month's amount, with the words *Kuukaudessa yhteensä vuokrasuhteen päättyessä*
- a one-off rent of the last month SHALL be shown as the last month's rent

For a tenancy that starts later the cards SHALL show its first values, as on the Tenancy page.

Owners SHALL be able to make the same changes as on the Tenancy page: *Muokkaa* ("Correcting a tenancy"), changing and undoing the occupants and the rent, one-off months, and adding, changing and undoing fees, with the same rules and checks. For a tenancy with a recorded ending they SHALL see *Muokkaa päättymistä* ("Correcting an ending"). The page SHALL NOT offer to end the tenancy, to cancel its ending or to add a tenant, and SHALL NOT show the rent invoice card ("The rent invoice card on the tenancy page"). The one-off rent form of an ended tenancy SHALL start from its last month.

A form opened for a tenancy SHALL return to the tenancy's page after saving and when closed, except the one-off rent form opened from the month's payments page. The back link of the page SHALL return to the Tenancy page. Members SHALL see the page without the buttons, and their one-off months SHALL NOT open a form. A tenancy that isn't the flat's, or a flat the user has no access to, SHALL be shown as not found.

#### Scenario: Opening an ended tenancy from the list
- **WHEN** today is `2027-01-10`, the flat's only tenancy, `Aino Koski`'s, ran from `2025-10-01` to `2026-12-31` with the rent 85000 cents and two occupants, and Annika selects its row under the other tenancies
- **THEN** her page opens and shows `Aino Koski`, "Päättynyt 31.12.2026", the occupants `2`, `850,00 €/kk`, the fees card and the deposit and lease cards, and no "Päätä vuokrasuhde", "Peru päättyminen" or *Vuokralasku*

#### Scenario: Adding a water fee to an ended tenancy
- **WHEN** on that page Annika selects *Lisää maksu* and adds a water fee of `22` per occupant from `1.10.2025`
- **THEN** `Aino Koski`'s page opens again, and the fees card lists `Vesimaksu` `44,00 €/kk` with "22,00 €/asukas/kk × 2" and "1.10.2025 alkaen", and *Kuukaudessa yhteensä vuokrasuhteen päättyessä* `894,00 €`

#### Scenario: Undoing a fee of an ended tenancy
- **WHEN** Annika opens that water fee from its *Muuta*, undoes its only amount and confirms
- **THEN** `Aino Koski`'s page opens again, and its fees card says that no fees are paid on top of the rent

#### Scenario: The values of the last rent day
- **WHEN** a tenancy ran from `2024-03-01` to `2026-12-31` with the rent 85000 cents and from `2026-03-01` 89000 cents, a parking fee of 1500 cents from `2024-03-01` and 0 cents from `2026-06-01`, and a water fee of 2000 cents from `2024-03-01` and 0 cents from `2027-01-01`
- **THEN** its page shows `890,00 €/kk`, the parking fee as ended, the water fee `20,00 €/kk` without an upcoming change, and the total `910,00 €`

#### Scenario: A last month that is not full
- **WHEN** a tenancy with the rent 89000 cents and a parking fee of 1500 cents ended on `2026-12-15`
- **THEN** the fees card's total is `905,00 €`, while December's expected rent stays in proportion to its 15 days ("Expected rent of a month")

#### Scenario: A one-off rent form of an ended tenancy
- **WHEN** today is `2027-01-10`, and Annika selects *Poikkeava kuukausi* on the page of a tenancy that ended on `2026-12-31`
- **THEN** the form opens on December 2026

#### Scenario: A coming tenancy has its page
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy ends on `2026-12-31`, `Mikko Lehtinen`'s starts on `2027-01-01` with the rent 91000 cents, and Annika selects `Mikko Lehtinen`'s row
- **THEN** his page opens and shows "Alkaa 1.1.2027" and `910,00 €/kk`, without *Muokkaa päättymistä*

#### Scenario: The current tenancy's address leads to the Tenancy page
- **WHEN** `Aino Koski`'s tenancy is the flat's current one, and Annika opens the address of its own page
- **THEN** the Tenancy page opens

#### Scenario: A member sees an ended tenancy but can't change it
- **WHEN** Jussi, a member of the flat, selects `Aino Koski`'s ended tenancy under the other tenancies
- **THEN** her page opens with the same cards and no button to edit, change, add or undo anything

#### Scenario: A user without access can't open a tenancy
- **WHEN** a user without access to the flat opens the address of `Aino Koski`'s page
- **THEN** they see that the tenancy was not found

### Requirement: Correcting an ending
An owner SHALL be able to correct the recorded ending of a tenancy, before and after its last rent day, with *Muokkaa päättymistä* on the tenancy's page ("The page of another tenancy"): who gave notice or on what ground, the notice date and the last rent day. The form SHALL open with the recorded values, and SHALL NOT change the last rent day by itself when the others are changed; it SHALL show the notice period as when ending a tenancy.

The corrected ending SHALL pass the checks of "Ending a tenancy" or, for a fixed-term tenancy, "Ending a fixed-term tenancy early", with their reasons, and SHALL be refused also:
- when the tenancy would overlap another tenancy of the flat (`tenancy_overlaps`)
- when a month with payments, a one-off rent, a rent change, or an occupants or fee change would fall after the last rent day (`tenancy_has_payments_outside`, `tenancy_rent_exception_outside`, `tenancy_has_rent_after_end`, `tenancy_has_changes_after_end`)
- when the last rent day would be after the date of a recorded deposit return (`tenancy_has_deposit_return`)
- when the tenancy has no recorded ending (`tenancy_not_ending`)

A refused correction SHALL change nothing. A correction SHALL be stored in place, without a history, and log `tenancy.ending_corrected` with the tenancy's id. When the corrected last rent day is today or later, the tenancy SHALL be running with notice given again ("Tenancy statuses"), and its ending can be cancelled ("Cancelling an ending"). A fixed term that ended on its end date has no recorded ending, and its end is corrected in the correction form ("Correcting a tenancy"). A member SHALL NOT be able to correct an ending (`sharing_owner_only`).

#### Scenario: Correcting the last rent day of an ended tenancy
- **WHEN** today is `2027-01-10`, `Aino Koski`'s open-ended tenancy ended on `2026-12-31` with the tenant's notice on `2026-11-22`, and Annika corrects the last rent day to `15.12.2026`
- **THEN** the form opened with the tenant, `22.11.2026` and `31.12.2026`, and `Aino Koski`'s page shows "Päättynyt 15.12.2026"

#### Scenario: Correcting who gave notice
- **WHEN** Annika corrects that ending to one by agreement on `20.11.2026` and keeps the last rent day
- **THEN** the last rent day stays `31.12.2026`, and the page shows that the ending was agreed on `20.11.2026`

#### Scenario: Correcting an ending before the last rent day
- **WHEN** today is `2026-11-25`, `Aino Koski`'s tenancy ends on `2026-12-31` with the tenant's notice, and Annika corrects the last rent day to `31.1.2027` on the Tenancy page
- **THEN** the Tenancy page shows "Irtisanottu · päättyy 31.1.2027"

#### Scenario: A corrected ending makes the tenancy current again
- **WHEN** today is `2027-01-10`, the flat is vacant since `2026-12-31`, and Annika corrects the last rent day to `31.1.2027`
- **THEN** the Tenancy page shows `Aino Koski` as the current tenancy with "Irtisanottu · päättyy 31.1.2027"

#### Scenario: A corrected ending can't overlap the next tenancy
- **WHEN** `Aino Koski`'s tenancy ended on `2026-12-31`, `Mikko Lehtinen`'s starts on `2027-01-15`, and an owner corrects the last rent day to `2027-01-15`
- **THEN** it is refused with the reason `tenancy_overlaps`, and correcting it to `2027-01-14` succeeds

#### Scenario: A correction follows the landlord's notice period
- **WHEN** the landlord gave notice on `2026-11-22`, the earliest last rent day is `2027-05-31`, and an owner corrects the last rent day to `2027-04-30`
- **THEN** it is refused with the reason `tenancy_end_before_notice_period`, and the ending is unchanged

#### Scenario: A month with payments stays inside a corrected ending
- **WHEN** December 2026 has a payment, and an owner corrects the last rent day to `2026-11-30`
- **THEN** it is refused with the reason `tenancy_has_payments_outside`, and the ending is unchanged

#### Scenario: A fee change stays inside a corrected ending
- **WHEN** the parking fee is 1500 cents from `2026-02-01` and 2000 cents from `2026-12-01`, and an owner corrects the last rent day to `2026-11-30`
- **THEN** it is refused with the reason `tenancy_has_changes_after_end`, and the ending is unchanged

#### Scenario: A corrected ending stays before the deposit return
- **WHEN** `Aino Koski`'s deposit return is dated `2027-01-05`, and an owner corrects the last rent day to `2027-01-06`
- **THEN** it is refused with the reason `tenancy_has_deposit_return`, and correcting it to `2027-01-05` succeeds

#### Scenario: A tenancy without an ending has nothing to correct
- **WHEN** an owner sends a correction of the ending of a running open-ended tenancy to the server
- **THEN** it is refused with the reason `tenancy_not_ending`, and the tenancy is unchanged

#### Scenario: A member can't correct an ending
- **WHEN** Jussi, a member, sends a correction of the ending to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the ending is unchanged

### Requirement: Removing a tenancy added by mistake
An owner SHALL be able to remove a tenancy added by mistake from the tenancy's correction form after a confirmation, whatever its dates: before its start day, while it runs, or after it has ended. Examples are a tenant who withdrew before moving in, a tenancy on the wrong flat, a duplicate, or an earlier tenancy entered wrongly.

Removing SHALL be refused when money is recorded on the tenancy:
- a deposit return, with the reason `tenancy_remove_has_deposit_return`. It is checked first, because deleting the return also deletes the rent payments it recorded ("Correcting and deleting a deposit return").
- rent payments, with the reason `tenancy_has_payments` ("Payments stay inside their tenancy").

Both SHALL be checked in the same write as the removal, so a payment or a return recorded meanwhile also refuses it. A refused removal SHALL change nothing.

The tenancy's rent periods, one-off rents, occupants, and tenant fees with their amounts SHALL be removed with it. Its leases SHALL stay on the flat without a tenancy ("A lease's tenancy").

The confirmation SHALL:
- name the tenant and the tenancy's dates
- say that its rent, occupants and fees are removed with it and that its leases stay with the flat
- for a tenancy whose start day has come, say that a tenancy that really ended is ended ("Ending a tenancy"), not removed

After removing, the owner SHALL land on the Tenancy page. A removal SHALL log `tenancy.removed` with the ids and be recorded in the change history ("Recording a flat's changes"). A member SHALL NOT be able to remove a tenancy.

#### Scenario: Removing a tenancy whose tenant withdrew
- **WHEN** today is `2026-11-22`, `Mikko Lehtinen`'s fixed-term tenancy starts on `1.1.2027` with the rent 91000 cents, and Annika removes it from its correction form and confirms
- **THEN** the Tenancy page no longer lists `Mikko Lehtinen`, and no rent period of his tenancy is stored

#### Scenario: Removing an earlier tenancy entered wrongly
- **WHEN** today is `2026-11-22`, `Pekka Virtanen`'s tenancy ran from `2023-06-01` to `2025-02-28` with the rent 82000 cents, two occupants and a water fee of 2200 cents per occupant, no payment or deposit return is recorded for it, and Annika opens *Muokkaa* on its own page and selects *Poista vuokrasuhde*
- **THEN** the confirmation names `Pekka Virtanen` with `1.6.2023–28.2.2025` and says that a tenancy that really ended is ended, not removed; after she confirms, the Tenancy page no longer lists `Pekka Virtanen`, and no rent period, occupants or fee of his tenancy is stored

#### Scenario: Removing the current tenancy added to the wrong flat
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy on `Kuusikuja 3 B 12` started on `2026-11-01` but belongs to another flat, no payment is recorded for it, and Annika removes it and confirms
- **THEN** the Tenancy page of `Kuusikuja 3 B 12` says that the flat is vacant, and the flats list shows it vacant

#### Scenario: A tenancy with rent payments can't be removed
- **WHEN** `Pekka Virtanen`'s tenancy from `2023-06-01` to `2025-02-28` has a payment of 82000 cents for `2024-01`, and Annika removes it
- **THEN** it is refused with the reason `tenancy_has_payments`, and the tenancy and the payment stay

#### Scenario: A tenancy with a deposit return can't be removed
- **WHEN** `Aino Koski`'s tenancy ended on `2026-12-31` with the deposit 178000 cents, a return on `2027-01-05` kept 40000 cents for unpaid rent, and Annika removes the tenancy
- **THEN** it is refused with the reason `tenancy_remove_has_deposit_return`, and the tenancy, the return and the payment it recorded stay

#### Scenario: A payment recorded meanwhile blocks the removal
- **WHEN** an owner's removal of `Pekka Virtanen`'s tenancy reads no payments, and a payment for `2024-01` is recorded before the removal is written
- **THEN** the removal is refused with the reason `tenancy_has_payments`, and the tenancy and the payment stay

#### Scenario: A member can't remove a tenancy
- **WHEN** Jussi, a member, sends removing a tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged

### Requirement: Pointing to the charges after adding a tenant
After saving a new tenant ("Adding a tenant"), when the flat has never had a charge ("A prompt to add a flat's charges"), the Tenancy page, where saving lands, SHALL show once at its top a card saying that the tenant was added and that the housing company's charges and usage charges are added next, with *Lisää vastikkeet*, which opens the charge amounts page ("The charge amounts page"), and *Lisää käyttömaksut*, which opens the usage charges page ("The usage charges page"). The card SHALL be shown only on arriving from saving the new tenant form: not when the page is opened otherwise, reloaded or returned to, and not when the flat has a maintenance charge period or a financing charge. Nothing about it SHALL be stored.

#### Scenario: The first tenant of a flat without charges
- **WHEN** Annika adds `Kuusikuja 3 B 12`, then adds `Aino Koski` as its tenant from the details page and saves
- **THEN** the Tenancy page shows `Aino Koski` and the card with *Lisää vastikkeet* and *Lisää käyttömaksut*

#### Scenario: The card opens the charge amounts page
- **WHEN** Annika selects *Lisää vastikkeet* on the card
- **THEN** the charge amounts page of `Kuusikuja 3 B 12` opens

#### Scenario: The card opens the usage charges page
- **WHEN** Annika selects *Lisää käyttömaksut* on the card
- **THEN** the usage charges page of `Kuusikuja 3 B 12` opens

#### Scenario: The card is not shown again
- **WHEN** Annika has seen the card and reloads the Tenancy page, or opens it later from the tenancy card on the details page
- **THEN** the Tenancy page shows no card

#### Scenario: A flat with charges gets no card
- **WHEN** the flat's maintenance charge is 21400 cents from `2026-01-01`, and Annika adds a tenant and saves
- **THEN** the Tenancy page shows the new tenancy and no card

### Requirement: A tenancy's cards in two columns on wide screens
In a window 1200 px or wider, the Tenancy page ("The tenancy page") and the page of another tenancy ("The page of another tenancy") SHALL show the tenancy's cards in two columns: the tenant's details, the occupants and the leases on the left, and the rent, the fees, the rent invoice and the deposit on the right. The actions of the details card SHALL be at the top right of the page instead of in the card, and SHALL NOT cover the page's title. What the cards show, and to whom, SHALL be as in a narrower window, where the cards SHALL be under each other with the actions in the details card. The Tenancy page of a vacant flat SHALL stay one column.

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

### Requirement: Marking a tenancy's contract made
A tenancy MAY be stored before its contract is made ("Adding a tenant"); its contract is then *not made* until it is marked made. A contract not made SHALL change nothing else: the tenancy SHALL have its start date, its rent, payments, reminders, rent invoices and the year summary SHALL work as for any tenancy, and the landlord's notice period SHALL follow "Notice periods".

On the tenancy's page ("The page of another tenancy"), whoever may correct the tenancy ("Correcting a tenancy") SHALL see *Merkitse sopimus tehdyksi* on a tenancy whose contract isn't made. It SHALL open a dialog *Merkitse sopimus tehdyksi* with:
- *Sopimus tehty*, the date the contract was made, today by default, which SHALL NOT be in the future (`tenancy_contract_made_in_future`)
- an optional file for the signed lease: the file button of "Document files" and the warning that a lease usually holds the tenant's personal identity code ("A note on personal identity codes in documents")
- the buttons *Merkitse tehdyksi* and *Peru*

Saving SHALL store the date as the contract made date and end the contract's state of not made. With a file chosen, it SHALL then store the lease as on the new tenant form ("Attaching the lease on the new tenant form"): a document of the kind *Vuokrasopimus* naming the tenancy, named *Vuokrasopimus* followed by the tenant's name and dated on the contract made date. A file the browser can't use SHALL be shown under the field with its reason, and nothing SHALL be stored. When the mark is stored but the lease isn't, the mark SHALL stay, and the tenancy's page SHALL show at its top, once, that the contract was marked made but the lease wasn't saved, with the reason, and that the lease can be added from the *Vuokrasopimus* card. A tenancy whose contract is already made SHALL be refused with the reason `tenancy_contract_already_made`, for example when another owner marked it meanwhile. When an ending is recorded, it SHALL still fit the tenancy with the contract made date under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the mark SHALL be refused with the reason `tenancy_correction_conflicts_ending`, as a correction is. Marking SHALL be logged as `tenancy.contract_made` with the flat's and the tenancy's ids, and recorded as a change of the flat ("Recording a flat's changes"). A contract marked made by mistake is undone in the correction form ("Correcting a tenancy").

#### Scenario: Marking the contract made
- **WHEN** today is `2027-01-10`, `Sara Niemi`'s tenancy of `Koivupolku 7 A 4` from `2027-02-01` has its contract not made, and Annika selects *Merkitse sopimus tehdyksi*, keeps `10.1.2027` and selects *Merkitse tehdyksi*
- **THEN** the Tenancy page shows *Sopimus tehty* `10.1.2027` and no *Sopimus tekemättä*

#### Scenario: Marking the contract made with the signed lease
- **WHEN** Annika marks `Sara Niemi`'s contract made on `10.1.2027` with `vuokrasopimus_sara.pdf` chosen
- **THEN** the *Vuokrasopimus* card shows `Vuokrasopimus Sara Niemi`, `10.1.2027` and PDF

#### Scenario: The contract can't be marked made in the future
- **WHEN** today is `2027-01-10`, and Annika marks `Sara Niemi`'s contract made on `11.1.2027`
- **THEN** the dialog shows the reason `tenancy_contract_made_in_future` under *Sopimus tehty*, and the contract stays not made

#### Scenario: A file that can't be used stops the mark
- **WHEN** Annika chooses `sopimus.docx` in the dialog and selects *Merkitse tehdyksi*
- **THEN** the field says that the document must be a JPEG, PNG or WebP image or a PDF, the contract stays not made, and no document is stored

#### Scenario: The mark stays when the lease isn't stored
- **WHEN** Annika's storage quota is full, and she marks `Sara Niemi`'s contract made with `vuokrasopimus_sara.pdf`
- **THEN** the page shows *Sopimus tehty* `10.1.2027`, and at its top that the lease wasn't saved because the storage is full, and the *Vuokrasopimus* card lists no lease

#### Scenario: A contract already made can't be marked again
- **WHEN** Pekka marked `Sara Niemi`'s contract made, and Annika's dialog, opened before that, sends the mark to the server
- **THEN** it is refused with the reason `tenancy_contract_already_made`, and the contract made date stays Pekka's

#### Scenario: The contract made date must fit a recorded ending
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy from `2025-03-01` has its contract not made and the landlord's notice given on `2026-11-22` with the last rent day `2027-02-28`, and Annika marks the contract made on `12.2.2025`
- **THEN** it is refused with the reason `tenancy_correction_conflicts_ending`, because the landlord's notice period would be 6 months, and the contract stays not made

#### Scenario: A contract made has no mark
- **WHEN** `Aino Koski`'s contract was made on `2025-02-12`, and Annika opens the Tenancy page
- **THEN** the page shows no *Merkitse sopimus tehdyksi*

#### Scenario: A member can't mark a contract made
- **WHEN** Jussi, a member of the flat, opens `Sara Niemi`'s page and sends the mark to the server
- **THEN** the page shows him *Sopimus tekemättä* without *Merkitse sopimus tehdyksi*, the mark is refused with the reason `sharing_owner_only`, and the contract stays not made

#### Scenario: Marking is logged
- **WHEN** Annika marks `Sara Niemi`'s contract made
- **THEN** `tenancy.contract_made` is logged at `info` with the flat's and the tenancy's ids, and without the date or the tenant's name

### Requirement: Existing tenancies have their contract made
The tenancies stored before contracts could be not made SHALL count as made on their stored contract made date, with nothing for the user to do.

**No Playwright test:** a one-time database migration; a Workers test applies it to data stored in the previous schema.

#### Scenario: A tenancy from before keeps its date
- **WHEN** `Aino Koski`'s tenancy was stored with the contract made `2025-02-12` before the migration
- **THEN** after it her contract is made on `2025-02-12`

### Requirement: The tenants of a tenancy
A tenancy SHALL have from one to six tenants, in the order they were added. Each SHALL have a first name, and optionally a last name, a phone number and an email address. The tenants SHALL be the same for the whole tenancy: a tenant has no dates of their own. The number of occupants SHALL stay separate, as it also counts people who are not tenants. Two tenants of a tenancy MAY have the same name.

The new tenant form ("Adding a tenant") and the correction form ("Correcting a tenancy") SHALL show the fields *Etunimi*, *Sukunimi*, *Puhelin* and *Sähköposti* for each tenant. Below the last one, *Lisää toinen vuokralainen* SHALL add the fields of a second tenant, and from the third on the button SHALL read *Lisää vielä yksi vuokralainen*. With six tenants the button SHALL NOT be shown. While there is more than one tenant, each SHALL have a button that removes them from the form; the only tenant SHALL NOT have one. When the first tenant is removed, the next one SHALL become the first. While the correction form has more than one tenant, it SHALL say that a tenant is removed only when added by mistake, and that one who has moved out stays on the list, because removing them also takes their name from the earlier months.

The tenants SHALL be stored together with the tenancy's other details or not at all. A tenancy sent with no tenant SHALL be refused with the reason `tenant_name_required`, and one with more than six with `tenants_too_many`.

#### Scenario: Adding a couple as tenants
- **WHEN** Annika opens the new tenant form of `Kuusikuja 3 B 12`, enters `Aino` `Koski` with the phone `040 123 4567`, selects *Lisää toinen vuokralainen*, enters `Mikko` `Lehtinen` with the email `mikko@example.com`, and saves
- **THEN** the Tenancy page shows `Aino Koski` with a call link and `Mikko Lehtinen` with an email link, in that order

#### Scenario: Adding a second tenant to an existing tenancy
- **WHEN** `Aino Koski` is the only tenant of a tenancy, and Annika opens *Muokkaa*, adds `Mikko` `Lehtinen` and saves
- **THEN** the Tenancy page shows both, `Aino Koski` first

#### Scenario: Removing a tenant added by mistake
- **WHEN** a tenancy has the tenants `Aino Koski` and `Mikko Lehtinen`, and Annika removes `Aino Koski` in the correction form and saves
- **THEN** the form said that a tenant who has moved out stays on the list, and the Tenancy page shows only `Mikko Lehtinen`

#### Scenario: The only tenant can't be removed
- **WHEN** Annika opens the correction form of a tenancy with one tenant
- **THEN** the form has no button to remove the tenant, and doesn't mention removing one

#### Scenario: At most six tenants
- **WHEN** an owner has entered six tenants in the new tenant form
- **THEN** the form has no button to add another, and a tenancy with seven tenants sent to the server is refused with the reason `tenants_too_many`

#### Scenario: A tenancy without a tenant is refused
- **WHEN** an owner sends a tenancy with no tenants to the server
- **THEN** it is refused with the reason `tenant_name_required`, and nothing is stored

#### Scenario: A refused correction keeps the tenants
- **WHEN** an owner corrects a tenancy of `Aino Koski` by adding `Mikko Lehtinen` and moving the start so that it overlaps the previous tenancy
- **THEN** it is refused with the reason `tenancy_overlaps`, and the tenancy's only tenant is still `Aino Koski`

### Requirement: How a tenancy's tenants are named
Where a page, an email, a document or a requirement names a tenancy's tenant, it SHALL name all of its tenants in their order, joined as a list in the language of the page's reader, of the email's recipient or of the document: `Aino ja Mikko` in Finnish, `Aino och Mikko` in Swedish and `Aino and Mikko` in English. A tenant's full name SHALL be their first name and their last name, or the first name alone when there is no last name.

These SHALL name the tenants by their first names only:
- the cards of the flats list ("Listing flats") and the tenancy card on the flat details page ("The flat details page")
- the attention items ("What needs attention")
- the rent payments page, the month's payments page, and the dialogs opened from them, and the dialog opened from the flat details page to record a payment
- the income and costs page ("The income and costs page")
- the change history ("How a change reads")
- the reminder emails ("The daily reminder email")

Everywhere else the full names SHALL be shown: on the Tenancy page and the page of another tenancy, in the forms and dialogs of a tenancy, for the deposit return, in the rent invoice, on the documents, in the year summary and its PDF, and in the data export.

First names SHALL NOT be used where they don't tell the tenants apart:
- when two tenants of a tenancy have the same first name, that tenancy SHALL be named by full names everywhere
- when two tenancies shown on a flat's rent payments page, in the confirmation of marking a year as paid or on the income and costs page would read the same by first names, both SHALL be named by full names there; the month's payments page, also when it is shown beside the rent payments page, and the dialog opened from it to record a payment SHALL name the tenancy as the rent payments page of the month's year does

#### Scenario: A couple on the flats list
- **WHEN** `Kuusikuja 3 B 12` is let to `Aino Koski` and `Mikko Lehtinen`, and Annika, whose language is Finnish, opens `/`
- **THEN** its card shows `Aino ja Mikko`

#### Scenario: Full names in the list of other tenancies
- **WHEN** the ended tenancy of `Aino Koski` and `Mikko Lehtinen` is listed under the other tenancies on the Tenancy page
- **THEN** its row shows `Aino Koski ja Mikko Lehtinen`

#### Scenario: Two tenants with the same first name
- **WHEN** a flat is let to `Matti Koski` and `Matti Laine`
- **THEN** its card on the flats list shows `Matti Koski ja Matti Laine`

#### Scenario: Consecutive tenants with the same first name
- **WHEN** `Aino Koski`'s tenancy ended on `2026-02-14`, `Aino Virtanen`'s started on `2026-02-15`, and Annika opens the rent payments page of 2026
- **THEN** February is listed once with `Aino Koski` and once with `Aino Virtanen`

#### Scenario: A reminder names the tenants in the recipient's language
- **WHEN** Annika's language is `sv`, and the rent of the tenancy of `Aino Koski` and `Mikko Lehtinen` is late
- **THEN** her reminder email names `Aino och Mikko`, and neither last name

#### Scenario: A tenant without a last name
- **WHEN** a tenancy's only tenant has the first name `Aino` and no last name
- **THEN** the Tenancy page and the flats list both show `Aino`

### Requirement: Existing tenancies get their tenant
When this change is deployed, every existing tenancy SHALL get one tenant from its stored name, phone number and email address. The name SHALL be divided at its first space: the part before it is the first name and the rest the last name; a name without a space is a first name. The full name SHALL thus read as before. A name that holds two people SHALL NOT be divided into two tenants: the owner corrects it ("Correcting a tenancy"). A tenancy stored by the previous version after the migration SHALL be read in the same way.

**No Playwright test:** a one-time database migration and reading data of the previous version; Workers tests apply them to data stored in the previous schema.

#### Scenario: An existing tenancy's name is divided
- **WHEN** before the migration a tenancy has the name `Aino Maria Koski`, the phone `040 123 4567` and no email
- **THEN** after it the tenancy has one tenant with the first name `Aino`, the last name `Maria Koski`, the phone `040 123 4567` and no email

#### Scenario: An existing name without a space
- **WHEN** before the migration a tenancy has the name `Aino`
- **THEN** after it the tenancy has one tenant with the first name `Aino` and no last name

#### Scenario: Two people in one name stay one tenant
- **WHEN** before the migration a tenancy has the name `Aino ja Mikko Koski`
- **THEN** after it the tenancy has one tenant, and the Tenancy page shows `Aino ja Mikko Koski`

#### Scenario: A tenancy stored by the previous version
- **WHEN** the previous version stores a tenancy of `Sara Niemi` after the migration has run
- **THEN** it reads as one tenant with the first name `Sara` and the last name `Niemi`

