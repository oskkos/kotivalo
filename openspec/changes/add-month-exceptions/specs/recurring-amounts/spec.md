## ADDED Requirements

### Requirement: A one-off charge for a month
An owner of a flat SHALL be able to set a one-off amount for one month of its maintenance charge or of one of its financing charges, with an optional note, from the charge amounts page ("The charge amounts page"). The one-off amount SHALL be the charge's amount in that month ("Charges are recorded as monthly periods"), and the periods SHALL NOT change.
- **The month** SHALL have an amount from the charge's periods, or it SHALL be refused with the reason `month_exception_no_amount`. It MAY be any such month, past or future, also before the latest period's start.
- **The amount** SHALL follow the rules of a charge amount (`amount_invalid`), and SHALL differ from the periods' amount in that month (`month_exception_same_amount`).
- **The note** SHALL be at most 200 characters after trimming surrounding spaces (`month_exception_note_too_long`). An empty note SHALL be stored as none.
- **Setting it again:** setting a one-off amount for a charge's month that already has one SHALL replace its amount and note.
- **The form** SHALL show the periods' amount in the chosen month and the difference, and say not to write health or other sensitive details in the note.

A financing charge that isn't the flat's SHALL be refused with the reason `financing_charge_not_found`. A member SHALL NOT be able to set a one-off amount.

#### Scenario: A charge-free month
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, and Annika sets `0` for March 2026 with the note `Vastikevapaa kuukausi`
- **THEN** the maintenance charge of `2026-03` is 0 cents, of `2026-02` and `2026-04` 21400 cents, and the maintenance charge still has one period from `2026-01-01` with no end

#### Scenario: A month before the latest change
- **WHEN** the maintenance charge is 20500 cents from `2025-03-01` and 21400 cents from `2026-01-01`, and Annika sets `250` for June 2025
- **THEN** the maintenance charge of `2025-06` is 25000 cents, and the periods are unchanged

#### Scenario: A one-off month of one financing charge
- **WHEN** `Putkiremontti` is 8600 cents and `Julkisivu` 4200 cents from `2026-01-01`, and Annika sets `Julkisivu` to `0` for May 2026
- **THEN** in `2026-05` `Julkisivu` is 0 cents and `Putkiremontti` 8600 cents

#### Scenario: Setting a month again replaces its one-off amount
- **WHEN** March 2026's maintenance charge has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`, and Annika sets `107` for March 2026 without a note
- **THEN** March 2026 has one one-off amount, 10700 cents with no note

#### Scenario: A month without an amount is refused
- **WHEN** the maintenance charge's first period starts on `2025-03-01`, and an owner sends a one-off amount for February 2025 to the server
- **THEN** it is refused with the reason `month_exception_no_amount`, and nothing is stored

#### Scenario: The periods' own amount is refused
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, and an owner sets `214` for March 2026
- **THEN** it is refused with the reason `month_exception_same_amount`, and nothing is stored

#### Scenario: A note that is too long is refused
- **WHEN** an owner sets a one-off amount with a note of 201 characters
- **THEN** it is refused with the reason `month_exception_note_too_long`, and nothing is stored

#### Scenario: Another flat's financing charge is not found for a one-off month
- **WHEN** an owner sends a one-off amount for a financing charge of another flat to the server
- **THEN** it is refused with the reason `financing_charge_not_found`, and nothing is stored

#### Scenario: A member can't set a one-off charge
- **WHEN** Jussi, a member, sends a one-off maintenance charge to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Removing a one-off charge
An owner SHALL be able to remove a one-off charge from its form, after a confirmation naming the amount that applies to the month again. The month's amount SHALL then be the periods' amount again. A one-off charge that isn't the flat's SHALL be refused with the reason `month_exception_not_found`. A member SHALL NOT be able to remove one.

#### Scenario: Removing a charge-free month
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, March 2026 has the one-off amount 0 cents, and Annika removes it and confirms
- **THEN** the maintenance charge of `2026-03` is 21400 cents, and the *Vastikkeet* page lists no one-off months

#### Scenario: Another flat's one-off charge is not found
- **WHEN** an owner sends removing a one-off charge of another flat to the server
- **THEN** it is refused with the reason `month_exception_not_found`, and nothing changes

#### Scenario: A member can't remove a one-off charge
- **WHEN** Jussi, a member, sends removing a one-off charge to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

## MODIFIED Requirements

### Requirement: Charges are recorded as monthly periods
A flat's maintenance charge SHALL be a sequence of periods, and the flat SHALL have any number of financing charges ("Adding a financing charge"), each its own sequence of periods. The rent is not a flat's amount: it belongs to the tenancy ("The rent of a tenancy"). Each period has a monthly amount in cents, a start date and an end date (open for the current one). Every start date SHALL be the first day of a month. Periods of the same sequence SHALL follow each other without gaps or overlaps. A new amount SHALL end the previous period on the last day of the month before it starts, and a recorded period SHALL NOT be changed except by the corrections in "Setting a charge" and "Undoing the latest charge change". A month's amount SHALL be its one-off amount when one is set ("A one-off charge for a month"), and otherwise that of the period containing the month's first day (the periods' amount); a month before the first period SHALL have no amount. An amount SHALL be from 0 to 99 999,99 € with at most two decimals.

**No Playwright test:** these are rules for stored periods and pure calculations; Vitest covers them with the functions and the repository, and the browser tests of the other requirements use them.

#### Scenario: A month's amount comes from the period containing its first day
- **WHEN** the maintenance charge was 20500 cents from `2025-03-01` and 21400 cents from `2026-01-01`
- **THEN** the amount for December 2025 is 20500, for January 2026 21400, and for February 2025 there is none

#### Scenario: A one-off amount replaces the periods' amount for its month
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, and March 2026 has the one-off amount 0 cents
- **THEN** the amount for March 2026 is 0, and for February and April 2026 21400

#### Scenario: A new amount ends the previous period the month before
- **WHEN** a maintenance charge of 21400 cents from `2026-01-01` is followed by 22600 cents from `2027-01-01`
- **THEN** the first period ends on `2026-12-31`, and the new one starts on `2027-01-01` with no end

#### Scenario: Each financing charge has its own periods
- **WHEN** `Putkiremontti` is 8600 cents from `2025-03-01`, and `Julkisivu` 4200 cents from `2026-01-01` and 4500 cents from `2027-01-01`
- **THEN** `Putkiremontti` has one period with no end, and `Julkisivu`'s first period ends on `2026-12-31`

#### Scenario: A date that isn't the first of a month is refused
- **WHEN** an owner sets the maintenance charge from `2027-03-15`
- **THEN** it is refused with the reason `amount_date_not_month_start`, and nothing is stored

#### Scenario: An invalid amount is refused
- **WHEN** an owner enters `-5`, `100000` or `12,345` as a monthly amount
- **THEN** it is refused with the reason `amount_invalid`, and nothing is stored

### Requirement: Charges of a month
A flat's charges in a month SHALL be its maintenance charge and each of its financing charges in that month ("Charges are recorded as monthly periods"), each with no amount when it is not set, and each financing charge with the treatment in effect on the month's first day, or none. The rent SHALL NOT be a charge. A month's total SHALL be the sum of its charges that are set, each with its one-off amount when it has one. A charge with a one-off amount in a month SHALL be marked as one-off in that month, with the periods' amount and the note. A charge SHALL be marked as changed in a month when its periods' amount is above 0 in both that month and the month before, and the amounts differ; the mark SHALL carry the previous periods' amount. A financing charge SHALL be marked as started in the month its first period starts, unless no charge is set in the month before, and as ended in a month when its periods' amount is 0 and the month before's is above 0. These marks SHALL follow the periods only, so a one-off month doesn't mark itself or the next month as changed or ended.

A year's charges SHALL be computed for the year's months up to the current month in the current year, and for all twelve months in an earlier year, leaving out months with no charge set. The year's total SHALL be the sum of those months' totals, given as the maintenance charge's sum and each financing charge's sum per treatment (income-recognised, capitalised, not set), leaving out financing charges whose sum in the year is 0. For the current year before December, an estimate for the whole year SHALL be the sum of all twelve months' charges from the periods and one-off amounts as they are now, including changes and one-off months set later in the year.

The years SHALL be the current year and every earlier year from the year in which the flat's first maintenance or financing charge period starts. A flat has no charges when no charge is set in any month up to the current one.

**No Playwright test:** a pure calculation from the periods; Vitest covers it, and the charges page shows it in the browser test of "The charges page".

#### Scenario: A year's charges up to the current month
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, and the financing charge 8600 cents from `2025-03-01`
- **THEN** 2026 has the months January to November, each with the total 30000 cents, and the year's total is 235400 cents of maintenance charge and 94600 cents of financing charge

#### Scenario: An earlier year starts from the first charge
- **WHEN** today is `2026-11-23`, the maintenance charge is 20500 cents from `2025-03-01`, and the financing charge 8600 cents from `2025-03-01`
- **THEN** 2025 has the months March to December, each with the total 29100 cents, and the year's total is 291000 cents with no estimate

#### Scenario: A change shows the previous amount
- **WHEN** the maintenance charge is 20500 cents from `2025-03-01` and 21400 cents from `2026-01-01`
- **THEN** January 2026's maintenance charge is marked changed from 20500 cents, and February 2026's is not marked

#### Scenario: The first month of a charge is not a change
- **WHEN** the financing charge's first period starts on `2025-03-01`, and no charge is set before it
- **THEN** March 2025's financing charge is marked neither changed nor started

#### Scenario: Several financing charges in a year
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, `Putkiremontti` 8600 cents from `2025-03-01`, `Julkisivu` 4200 cents from `2026-01-01`, and `Hissiremontti` 2400 cents from `2025-03-01` and 0 cents from `2026-01-01`, all capitalised
- **THEN** each month of 2026 has the total 34200 cents, the year's total is 235400 cents of maintenance charge, 94600 cents of `Putkiremontti` and 46200 cents of `Julkisivu`, `Hissiremontti` has no line, and January is marked with `Julkisivu` started and `Hissiremontti` ended

#### Scenario: The financing charge by treatment when it changes mid-year
- **WHEN** today is `2026-11-23`, the financing charge is 8600 cents from `2026-01-01`, and the treatment is capitalised from `2025-03-01` and income-recognised from `2026-07-01`
- **THEN** 2026's financing charge is 51600 cents capitalised and 43000 cents income-recognised

#### Scenario: A financing charge without a treatment
- **WHEN** the financing charge is 8600 cents from `2026-01-01`, and no treatment is set
- **THEN** 2026's financing charge is counted as not set for its treatment

#### Scenario: The whole-year estimate includes a change set for later in the year
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01` and 22600 cents from `2026-12-01`, and the financing charge 8600 cents from `2025-03-01`
- **THEN** 2026's total is 330000 cents and its estimate for the whole year is 361200 cents

#### Scenario: A one-off month is not a change
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01`, and March 2026 has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`
- **THEN** March 2026's maintenance charge is 0 cents, marked one-off with 21400 cents and the note, and neither March nor April is marked changed

#### Scenario: A financing charge's one-off 0 is not an ending
- **WHEN** `Julkisivu` is 4200 cents from `2026-01-01`, and May 2026 has its one-off amount 0 cents
- **THEN** May 2026's `Julkisivu` is 0 cents marked one-off, and is not marked ended

#### Scenario: The whole-year estimate includes a one-off month later in the year
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, and December 2026 has the one-off amount 0 cents
- **THEN** 2026's total is 235400 cents and its estimate for the whole year is 235400 cents

#### Scenario: No estimate in December
- **WHEN** today is `2026-12-05`
- **THEN** 2026 has all twelve months and no estimate

#### Scenario: The years since the first charge
- **WHEN** today is `2026-11-23`, the flat's tenancy has a rent from `2024-06-01`, and the maintenance charge is set from `2025-03-01`
- **THEN** the years are 2026 and 2025

#### Scenario: Charges set only from a later month
- **WHEN** today is `2026-11-23`, and the maintenance charge's only period starts on `2027-01-01`
- **THEN** the flat has no charges

### Requirement: The charges page
Everyone with access to a flat SHALL be able to open its charges page from the flat details page ("The flat details page"). It SHALL show one year at a time, the current year first, with a choice of the years in "Charges of a month". For the chosen year it SHALL show the year's charges: the total, the maintenance charge's sum, and each financing charge's sum with its name and treatment, one line per treatment when the year has several; for the current year before December, which months are counted and the estimate for the whole year. It SHALL list the year's months newest first, each with its maintenance charge and each financing charge above 0 or with a one-off amount, its total, the previous amount of a charge that changed, the financing charges that started or ended, and for a one-off amount the words *Poikkeava kuukausi*, the usual amount (the periods') and the note. It SHALL say that the amounts come from the amounts set on the charge amounts page, not from actual payments, with a link to that page. The amounts SHALL be the whole flat's. When the flat has no charges, the page SHALL say that no charges are set, and show owners a button to the charge amounts page. Back SHALL return to the flat details page. A user without access SHALL see that the flat was not found.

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

### Requirement: The charge amounts page
Everyone with access to a flat SHALL be able to open its charge amounts page, titled *Vastikkeet*, from the charges on the flat's details page ("The flat details page") and from its menu. The page SHALL show, for the maintenance charge, the amount in effect today with its start date, or that it is not set, and the next upcoming change if there is one. It SHALL show the flat's financing charges in one card: each charge that is not ended ("Ending a financing charge") with its name, its amount in effect today with its start date, or its first amount and start date when it starts later, and its next upcoming change; the sum per month of those in effect today when there are several; that there are none when the flat has none; and the treatment once, applying to all of them, or that it is not set. Ended charges SHALL be listed below the card. A card titled *Poikkeavat kuukaudet* SHALL list the flat's one-off charges ("A one-off charge for a month"), newest month first, each with the charge's name, the month, the one-off amount, the usual amount (the periods') and the note, or say that there are none. The page SHALL say that the rent is changed on the Tenancy page. Only owners SHALL see the buttons to set or change the amounts and the treatment, to add a financing charge and to add a one-off month (*Lisää poikkeava kuukausi*), and only for owners SHALL a one-off month open its form. The page SHALL NOT show or set a rent.

#### Scenario: Opening the charge amounts page from the details page
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, opens its details page and chooses "Muuta" next to its charges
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

### Requirement: Accumulated capitalised financing charges
The charge amounts page SHALL show the financing charges added to the flat's acquisition cost so far: the sum, over all the flat's financing charges, of the amount of every month ("Charges are recorded as monthly periods", one-off amounts included) from the charge's first period up to and including the current month whose treatment on the month's first day is capitalised. Months with no treatment set or an income-recognised treatment SHALL NOT count. When the sum is zero, it SHALL NOT be shown.

#### Scenario: Only capitalised months count
- **WHEN** today is `2026-11-21`, the financing charge is 8000 cents from `2025-03-01` and 8600 cents from `2026-01-01`, and the treatment is capitalised from `2025-03-01` and income-recognised from `2026-07-01`
- **THEN** the page shows that 1 316,00 € of financing charges have been added to the acquisition cost (10 × 8000 + 6 × 8600 cents)

#### Scenario: All financing charges count
- **WHEN** today is `2026-11-23`, `Putkiremontti` is 8600 cents from `2025-03-01`, `Julkisivu` 4200 cents from `2026-01-01`, `Hissiremontti` 2400 cents from `2025-03-01` and 0 cents from `2026-01-01`, and the treatment is capitalised from `2025-03-01`
- **THEN** the page shows that 2 508,00 € have been added to the acquisition cost (21 × 8600 + 11 × 4200 + 10 × 2400 cents)

#### Scenario: A one-off month counts with its one-off amount
- **WHEN** today is `2026-11-21`, the financing charge is 8000 cents from `2025-03-01` capitalised from `2025-03-01`, and January 2026 has its one-off amount 0 cents
- **THEN** the page shows that 1 600,00 € of financing charges have been added to the acquisition cost (20 × 8000 cents)

#### Scenario: Months without a treatment don't count
- **WHEN** the financing charge is 8000 cents from `2025-03-01` and no treatment is set
- **THEN** no accumulated amount is shown

### Requirement: Undoing the latest charge change
An owner SHALL be able to undo the latest change of a maintenance charge or financing charge that has at least one period. Undoing SHALL delete the latest period and make the previous one current again, with no end. When the deleted period was the maintenance charge's only one, the amount SHALL no longer be set, so that it can be set again from the right date, and its one-off amounts ("A one-off charge for a month") SHALL be removed with it. When it was a financing charge's only one, the financing charge itself SHALL be removed with it, with its one-off amounts, so that a charge added by mistake can be removed. The confirmation SHALL name the amount that stays in force, or say that the amount, or the financing charge, will be removed, and how many one-off months go with it. Undoing a later period SHALL keep the one-off amounts, because their months keep an amount. A member SHALL NOT be able to undo.

#### Scenario: Undoing a charge increase
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01` and 22600 cents from `2027-01-01`, and Annika undoes the latest change
- **THEN** the maintenance charge is 21400 cents from `2026-01-01` with no end, and no upcoming change is shown

#### Scenario: Undoing the only maintenance charge
- **WHEN** the maintenance charge's only period is 21400 cents from `2025-06-01`, and Annika undoes it and sets `214` from `1.3.2025`
- **THEN** the maintenance charge has one period, 21400 cents from `2025-03-01` with no end

#### Scenario: Undoing a financing charge's only amount removes it
- **WHEN** `Julkisivu`'s only period is 4200 cents from `2026-01-01`, and Annika undoes it
- **THEN** the flat has no financing charge `Julkisivu`, and its other financing charges are unchanged

#### Scenario: Undoing the only maintenance charge removes its one-off months
- **WHEN** the maintenance charge's only period is 21400 cents from `2025-06-01`, December 2025 has the one-off amount 0 cents, and Annika undoes the maintenance charge
- **THEN** the confirmation says that one one-off month is removed too, and afterwards no maintenance charge and no one-off maintenance charge is stored

#### Scenario: Undoing a later period keeps the one-off months
- **WHEN** the maintenance charge is 21400 cents from `2026-01-01` and 22600 cents from `2027-01-01`, February 2027 has the one-off amount 0 cents, and Annika undoes the latest change
- **THEN** the maintenance charge of `2027-02` is 0 cents, and of `2027-03` 21400 cents

#### Scenario: Nothing to undo is refused
- **WHEN** an owner sends undoing the maintenance charge of a flat that has no maintenance charge to the server
- **THEN** it is refused with the reason `amount_nothing_to_undo`, and nothing changes
