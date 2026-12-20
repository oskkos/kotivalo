## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page, or from *Aiemmat vuokrasuhteet* on it when the flat is vacant ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the tenant's name, its status, call and email links for the phone and email given, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first, when there are more than one (one period is the rent and start date already shown); when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel, and to correct a recorded ending ("Correcting an ending"); members SHALL NOT. For everyone with access, each of the other tenancies SHALL open its own page ("The page of another tenancy"). The page SHALL offer owners to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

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
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy under the other tenancies, and Annika selects it and then *Muokkaa* on the page that opens
- **THEN** the correction form of `Pekka Virtanen`'s tenancy opens, and closing it returns to his page

#### Scenario: A tenancy that hasn't started can't be ended
- **WHEN** today is `2026-11-22`, and the flat's current tenancy, `Mikko Lehtinen`'s, starts on `2027-01-01`
- **THEN** the Tenancy page offers no "Päätä vuokrasuhde" for it

#### Scenario: A member sees the tenancy but can't change it
- **WHEN** Jussi, a member of the flat, opens its Tenancy page
- **THEN** he sees the tenant's name, contact links, the occupants, the rent card and the fees card, no button to add, edit, end or cancel, to change or undo the rent or the occupants, to add a one-off month, or to add or change a fee, and the one-off months don't open a form

#### Scenario: The rent card with one rent
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s only rent is 89000 cents from `2025-03-01`
- **THEN** the rent card shows `890,00 €/kk` and "1.3.2025 alkaen" once, no list of rent changes, and to Annika *Muuta* but no *Peru viimeisin muutos*

### Requirement: Correcting a tenancy
An owner SHALL be able to correct a tenancy's details: the name, phone, email, contract type, contract made, start, the fixed term's end and the due day, with the same checks as adding against the flat's other tenancies. When an ending is recorded, the corrected tenancy SHALL still fit it under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the correction SHALL be refused with the reason `tenancy_correction_conflicts_ending`. The recorded ending itself SHALL be corrected separately ("Correcting an ending"). The correction SHALL change the tenancy in place, without a history. The rent SHALL NOT be changed in this form; the form SHALL offer owners *Muuta vuokraa*, which opens the tenancy's rent form ("Changing a tenancy's rent") and returns to the tenancy's page ("The page of another tenancy"), so every tenancy's rent can be changed, not only the current one's. A corrected start moves the first rent period with it ("Rent changes stay inside their tenancy"). A member SHALL NOT be able to correct a tenancy.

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

#### Scenario: A member can't correct a tenancy
- **WHEN** Jussi, a member, sends a correction to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged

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
