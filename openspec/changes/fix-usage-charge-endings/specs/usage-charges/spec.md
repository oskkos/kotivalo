## MODIFIED Requirements

### Requirement: Usage charges of a month
A flat's usage charges in a month SHALL be, for each usage charge with an amount in that month, its monthly amount: the period's amount for a fixed charge, and the period's amount times the month's occupants for a per-occupant charge. The month's occupants SHALL be those of the flat's tenancy running on the month's first day ("Occupants of a tenancy"), and one when no tenancy runs on that day. The amounts SHALL NOT be divided by days. A month's total SHALL be the sum of its usage charges. A usage charge SHALL be marked as changed in a month when its monthly amount is above 0 in both that month and the month before and they differ, whether the amount or the occupants changed; the mark SHALL carry the previous monthly amount. A usage charge SHALL be marked as ended in a month when its monthly amount is 0 and the month before's is above 0.

A year's usage charges SHALL be computed for the year's months up to the current month in the current year, and for all twelve months in an earlier year, leaving out months without usage charges and months whose usage charges are all 0, unless one of them is marked as ended in that month. The year's total SHALL be the sum of those months' totals, given per usage charge, leaving out charges whose sum in the year is 0. The years SHALL be the current year and every earlier year from the year in which the flat's first usage charge period starts. A flat has no usage charges when none has an amount in any month up to the current one.

**No Playwright test:** a pure calculation from the periods and the tenancies' occupants; Vitest covers it, and the usage charges by month page shows it in the browser test of "The usage charges by month page".

#### Scenario: A per-occupant charge follows the occupants
- **WHEN** the water usage charge is 2200 cents per occupant from `2026-01-01`, and `Aino Koski`'s tenancy, running since `2025-03-01`, has one occupant from `2025-03-01` and two from `2026-09-01`
- **THEN** the water usage charge is 2200 cents in August 2026 and 4400 cents in September 2026, and September is marked as changed from 2200 cents

#### Scenario: A vacant flat counts one occupant
- **WHEN** the water usage charge is 2200 cents per occupant, and the flat's only tenancy, with two occupants, ended on `2026-12-31`
- **THEN** the water usage charge of `2027-01` is 2200 cents

#### Scenario: The tenancy on the month's first day decides
- **WHEN** `Pekka Virtanen`'s tenancy with three occupants ends on `2026-11-14`, `Aino Koski`'s with one starts on `2026-11-15`, and the water usage charge is 2200 cents per occupant
- **THEN** the water usage charge of `2026-11` is 6600 cents and of `2026-12` 2200 cents

#### Scenario: A fixed charge is not divided by days
- **WHEN** the parking usage charge is 1500 cents from `2026-02-01`, and the flat's tenancy starts on `2026-02-15`
- **THEN** the parking usage charge of `2026-02` is 1500 cents

#### Scenario: A year's usage charges
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01` with one occupant until `2026-08-31` and two from `2026-09-01`, and the parking usage charge 1500 cents from `2026-02-01`
- **THEN** 2026 has January to November, January with 2200 cents and November with 5900 cents, and the year's total is 45800 cents: water 30800 cents and parking 15000 cents

#### Scenario: An ended usage charge is marked in its first month at 0
- **WHEN** the usage charge `Telia netti` is 1314 cents from `2025-01-01` and 0 from `2025-12-01`
- **THEN** `Telia netti` is marked as ended in `2025-12`, and not in `2026-01`

#### Scenario: Months whose usage charges are all 0 are left out
- **WHEN** today is `2026-11-24`, and the flat's only usage charge `Telia netti` is 1314 cents from `2025-01-01` and 0 from `2025-12-01`
- **THEN** 2025 has January to December, December with 0 cents and the ended mark, and 2026 has no months

### Requirement: The usage charges by month page
Everyone with access to a flat SHALL be able to open its usage charges by month page, titled *Käyttömaksut kuukausittain*, from the *Käyttömaksut* card on the flat details page. It SHALL show one year at a time, the current year first, with a choice of the years in "Usage charges of a month". For the chosen year it SHALL show the year's total and each usage charge's sum, and, for the current year, which months are counted. It SHALL list the year's months newest first, each with each usage charge above 0, for a per-occupant charge with the occupants and the amount per occupant, the month's total, the previous amount of a charge marked as changed, and *X päättyi* for a charge marked as ended. A usage charge at 0 SHALL NOT be listed on a month. A year with no months SHALL say that there are no usage charges in that year. It SHALL say that the amounts come from the usage charges and the tenancies' occupants, not from actual payments, with a link to the usage charges page. When the flat has no usage charges, the page SHALL say so, and show owners a button to the usage charges page. Back SHALL return to the flat details page. A user without access SHALL see that the flat was not found.

#### Scenario: The current year's usage charges by month
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01` with one occupant until `2026-08-31` and two from `2026-09-01`, the parking usage charge 1500 cents from `2026-02-01`, and Annika opens the page
- **THEN** it shows 2026 with `458,00 €`, `Vesimaksu` `308,00 €` and `Autopaikka` `150,00 €`, November `59,00 €` with "Vesi 2 × 22,00 €", and September `59,00 €` with the water charge's previous amount `22,00 €`

#### Scenario: A member sees the usage charges by month
- **WHEN** Jussi, a member of the flat, opens the page
- **THEN** he sees the same years, totals and months as Annika

#### Scenario: A flat without usage charges by month
- **WHEN** an owner opens the page of a flat with no usage charges
- **THEN** the page says that there are no usage charges and shows *Lisää käyttömaksuja*, which opens the usage charges page

#### Scenario: An ended usage charge is not listed at 0
- **WHEN** today is `2026-12-04`, the usage charges `Telia netti` 1314 cents from `2025-01-01` and 0 from `2025-12-01`, and `Telia netti` 1399 cents from `2025-12-01` (kind *other*), and Annika opens the page
- **THEN** December 2026 lists `Telia netti` `13,99 €` once, with no `0,00 €`, and December 2025 shows "Telia netti päättyi"

#### Scenario: A year without usage charges by month
- **WHEN** today is `2026-12-04`, the flat's only usage charge `Telia netti` is 1314 cents from `2025-01-01` and 0 from `2025-12-01`, and Annika opens the page
- **THEN** the page shows 2026 and says that there are no usage charges in 2026

### Requirement: Changing a usage charge
An owner SHALL be able to give a usage charge a new amount from a date, from its *Muuta* on the usage charges page. The form SHALL offer *Uusi summa* or *Päättyy*; *Päättyy* SHALL set the amount to 0 from the chosen date. With *Uusi summa* the form SHALL say that a price change continues the charge with the new amount and keeps the earlier amounts in its history. With *Päättyy* the date field SHALL be labelled *Ensimmäinen kuukausi, jolta ei peritä*, and the form SHALL say that the usage charge is not charged from that month on. The date SHALL be the first of a month, SHALL NOT be before the flat's first ownership month (`amount_date_before_ownership`) and SHALL NOT be before the start of the charge's latest period (`amount_date_too_early`); it MAY be in the future. An amount dated on the latest period's own start SHALL correct that period's amount instead of starting a new period. The form SHALL show the charge's amounts, newest first, and the kind's form 7H row. A usage charge that isn't the flat's SHALL be refused with the reason `usage_charge_not_found`. A write based on a latest period that has changed meanwhile SHALL be refused with the reason `amount_changed`. A member SHALL NOT be able to change a usage charge.

#### Scenario: Raising the water charge from next year
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01`, and Annika sets `24` from `1.1.2027`
- **THEN** the usage charges page shows `Vesimaksu` with the upcoming change "1.1.2027 alkaen 24,00 €/asukas/kk"

#### Scenario: Ending a parking space
- **WHEN** the parking usage charge is 1500 cents from `2026-02-01`, and Annika chooses *Päättyy* from `1.3.2027`
- **THEN** the parking usage charge is 0 cents from `2027-03-01`, and the page shows the end as its upcoming change

#### Scenario: An amount on the latest start corrects it
- **WHEN** the water usage charge's latest period is 2400 cents from `2027-01-01`, and Annika sets `25` from `1.1.2027`
- **THEN** the water usage charge has one period from `2027-01-01`, with 2500 cents

#### Scenario: A usage charge date before the latest change is refused
- **WHEN** the water usage charge's latest period starts on `2026-01-01`, and an owner sets a new amount from `1.6.2025`
- **THEN** it is refused with the reason `amount_date_too_early`, and nothing changes

#### Scenario: Another flat's usage charge is not found
- **WHEN** an owner sends a new amount for a usage charge of another flat to the server
- **THEN** it is refused with the reason `usage_charge_not_found`, and nothing changes

#### Scenario: A member can't change a usage charge
- **WHEN** Jussi, a member, sends a new amount for the flat's water usage charge to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

#### Scenario: The ending asks for the first month without the charge
- **WHEN** Annika opens the change form of the parking usage charge and chooses *Päättyy*
- **THEN** the date field is labelled *Ensimmäinen kuukausi, jolta ei peritä*, and the form says that the usage charge is not charged from that month on

#### Scenario: A new amount says the history is kept
- **WHEN** Annika opens the change form of the water usage charge with *Uusi summa* chosen
- **THEN** the form says that the charge continues with the new amount and its earlier amounts stay in its history

### Requirement: Adding a usage charge
An owner of a flat SHALL be able to add a usage charge: the kind, the description when the kind is *other*, the basis, the monthly amount and the start date. The basis SHALL default to *per occupant* for water and to *fixed* for the other kinds. The date SHALL be the first of a month and SHALL NOT be before the month in which the flat's first ownership period starts (`amount_date_before_ownership`); it MAY be in the future. For a per-occupant charge the form SHALL show the monthly amount with this month's occupants (those on its first day). The form SHALL show the kind's form 7H row ("Usage charge rows on form 7H"). The charge and its first period SHALL be stored together or not at all. When the flat has an ended usage charge ("The usage charges page") of the same kind, and for *other* with the same description ignoring case, the form SHALL say when that charge ended and that a price change is made as a new amount on it, with a link to its change form; adding SHALL NOT be blocked. After saving, the owner SHALL land on the usage charges page. A member SHALL NOT be able to add a usage charge.

#### Scenario: Adding the water charge per occupant
- **WHEN** Annika, owner since `2025-03-01`, adds a usage charge of the kind water, per occupant, `22` from `1.1.2026`, while `Aino Koski`'s tenancy has two occupants
- **THEN** the form shows `44,00 €/kk` with two occupants before saving, and the usage charges page lists `Vesimaksu` `44,00 €/kk`

#### Scenario: Other with a description
- **WHEN** Annika chooses *Muu*
- **THEN** the form shows the *Selite* field, and adding `Pyykkitupa`, fixed, `10` from `1.1.2026` lists `Pyykkitupa` `10,00 €/kk`

#### Scenario: A usage charge's date before the flat's ownership is refused
- **WHEN** the flat's first ownership period starts on `2025-03-01`, and an owner adds a usage charge from `1.1.2025`
- **THEN** it is refused with the reason `amount_date_before_ownership`, and nothing is stored

#### Scenario: A member can't add a usage charge
- **WHEN** Jussi, a member, sends a new usage charge to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

#### Scenario: Adding a charge like an ended one
- **WHEN** the flat's usage charge `Telia netti` (kind *other*) ended on `2025-11-30`, and Annika chooses *Muu* and types `telia netti` as the description
- **THEN** the form says that `Telia netti` ended on `30.11.2025` and that a price change is made by changing its amount, links to its change form, and still saves the new charge
