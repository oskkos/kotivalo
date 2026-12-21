## MODIFIED Requirements

### Requirement: The deposit on the tenancy page
The Tenancy page SHALL show, below the fees card of the current tenancy, a *Vakuus* card with the tenancy's deposit and that it is returned once the tenancy has ended and the final inspection is done, or that there is no deposit. Owners SHALL see *Muuta* on it, or *Lisää* when no deposit is set, opening the tenancy's correction form. On another tenancy's own page ("The page of another tenancy") the card SHALL show the deposit and, once the tenancy has ended, its deposit status in place of when it is returned, and to owners the link to its return page: *Kirjaa palautus* while no return is recorded, and *Vakuuden palautus* after. In the list of the flat's other tenancies, each row SHALL show its deposit status: no deposit, the deposit not returned, or the return date with the amount returned and the amount kept. Members SHALL see the card and the statuses, without the buttons.

#### Scenario: The deposit card of the current tenancy
- **WHEN** `Aino Koski`'s current tenancy has the deposit 178000 cents, and Annika opens the Tenancy page
- **THEN** the *Vakuus* card shows `1 780,00 €` and *Muuta*

#### Scenario: An ended tenancy's deposit status
- **WHEN** `Aino Koski`'s tenancy ended on `2026-12-31`, its return on `2027-01-15` kept 50000 of 178000 cents, and the flat's Tenancy page lists it under the other tenancies
- **THEN** its row says the deposit was returned on `15.1.2027`, `1 280,00 €`, with `500,00 €` kept

#### Scenario: A member sees the deposit but can't change it
- **WHEN** Jussi, a member of the flat, opens the Tenancy page
- **THEN** he sees the *Vakuus* card with `1 780,00 €`, without *Muuta*

#### Scenario: The deposit card of an ended tenancy
- **WHEN** today is `2027-01-10`, `Aino Koski`'s tenancy with the deposit 178000 cents ended on `2026-12-31` with no return, and Annika opens its own page
- **THEN** the *Vakuus* card shows `1 780,00 €`, that it is not returned, *Muuta* and *Kirjaa palautus*, and Jussi, a member, sees the card without the buttons

### Requirement: Recording a deposit return
An owner SHALL be able to record a tenancy's deposit return on its own page, opened from the deposit return reminder, from the deposit card of the ended tenancy's own page ("The deposit on the tenancy page") or from the tenancy's correction form. The page SHALL show the tenant, the deposit and the tenancy's last rent day, and ask:
- *Palautetaan*: *Kokonaan* (in full) or *Vähennyksin* (with deductions), *Kokonaan* by default
- the return date, today by default, not before the tenancy's last rent day (`deposit_return_before_end`) and not in the future (`deposit_return_date_in_future`)
- with deductions:
  - the amount kept for unpaid rent (*Maksamaton vuokra €*), with the rent missing from the tenancy's months shown under it;
  - the amount kept for damage and cleaning (*Vahingot ja siivous €*);
  - an optional note of at most 200 characters (`deposit_note_too_long`).

  Each amount SHALL be 0 or more, with at most two decimals (`deposit_amount_invalid`). At least one SHALL be more than 0 (`deposit_kept_required`), and together they SHALL NOT be more than the deposit (`deposit_kept_exceeds_deposit`).

The amount returned SHALL be computed as the deposit minus the amounts kept, shown as the form changes, and never typed. A return SHALL need a tenancy with a deposit (`deposit_not_set`) whose last rent day is set. A tenancy SHALL have at most one return (`deposit_return_exists`). The return SHALL record the user who recorded it, and log `deposit.return_recorded` with the tenancy and return ids. After saving, the owner SHALL land on the tenancy's page ("The page of another tenancy"). A member SHALL NOT be able to record a return (`sharing_owner_only`), and a tenancy of a flat the user has no access to SHALL be refused as not found (`tenancy_not_found`).

#### Scenario: Returning a deposit in full
- **WHEN** today is `2027-01-15`, `Aino Koski`'s tenancy with the deposit 178000 cents ended on `2026-12-31`, and Annika records the return *Kokonaan* on `15.1.2027`
- **THEN** a return of `2027-01-15` keeping 0 and 0 cents is stored, and her row on the Tenancy page says `1 780,00 €` was returned on `15.1.2027`

#### Scenario: Returning with deductions
- **WHEN** December 2026 of the same tenancy has 30000 cents of rent missing, and Annika records *Vähennyksin* on `15.1.2027` keeping `300` for unpaid rent and `200` for damage and cleaning, with the note `Lattian korjaus`
- **THEN** the page shows `1 280,00 €` to return before saving, and the stored return keeps 30000 and 20000 cents

#### Scenario: Deductions can't exceed the deposit
- **WHEN** the deposit is 178000 cents, and an owner keeps `1000` for unpaid rent and `900` for damage
- **THEN** it is refused with the reason `deposit_kept_exceeds_deposit`, and nothing is stored

#### Scenario: Deductions need an amount
- **WHEN** an owner chooses *Vähennyksin* and leaves both amounts at 0
- **THEN** it is refused with the reason `deposit_kept_required`, and nothing is stored

#### Scenario: A return before the last rent day is refused
- **WHEN** the tenancy's last rent day is `2026-12-31`, and an owner sends a return dated `2026-12-30` to the server
- **THEN** it is refused with the reason `deposit_return_before_end`, and nothing is stored

#### Scenario: A return date in the future is refused
- **WHEN** today is `2027-01-15`, and an owner records a return dated `16.1.2027`
- **THEN** the date field shows the reason `deposit_return_date_in_future`, and nothing is stored

#### Scenario: A tenancy without a deposit has no return
- **WHEN** an owner sends a return for a tenancy without a deposit to the server
- **THEN** it is refused with the reason `deposit_not_set`, and nothing is stored

#### Scenario: A second return is refused
- **WHEN** `Aino Koski`'s tenancy already has a return, and an owner sends another one to the server
- **THEN** it is refused with the reason `deposit_return_exists`, and the first return is unchanged

#### Scenario: A member can't record a return
- **WHEN** Jussi, a member of the flat, sends a return to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Correcting and deleting a deposit return
The correction form of an ended tenancy with a deposit SHALL show its return, or that it is not recorded, and open the return page, as the deposit card of its own page does ("The deposit on the tenancy page"). An owner SHALL be able to correct a recorded return on that page, with the same checks, and to delete it after a confirmation. The rent payments the return recorded SHALL be replaced in the same write when it is corrected, and removed with it when it is deleted. When the rent missing is checked for a correction, the return's own payments SHALL NOT count as paid. A payment recorded by a return SHALL NOT be deleted on its own ("Deleting a rent payment"). Correcting SHALL log `deposit.return_updated`, and deleting SHALL log `deposit.return_deleted`, with the ids. A deposit lowered below the amounts kept, or removed while a return keeps an amount, SHALL be refused with the reason `deposit_below_kept`. A member SHALL NOT be able to correct or delete a return (`sharing_owner_only`).

#### Scenario: Correcting the amount kept for damage
- **WHEN** the return keeps 30000 cents for unpaid rent and 20000 for damage, and Annika corrects the damage to `150`
- **THEN** the return keeps 30000 and 15000 cents, December 2026 still has one payment of 30000 cents from the deposit, and `1 330,00 €` is returned

#### Scenario: Correcting the rent kept replaces its payments
- **WHEN** the return keeps 30000 cents for December 2026's missing rent, and Annika corrects the rent kept to `100`
- **THEN** December 2026 has one payment of 10000 cents from the deposit, and 20000 cents are missing again

#### Scenario: Deleting a return removes its payments
- **WHEN** the return keeps 30000 cents for December 2026, and Annika deletes the return and confirms
- **THEN** no return is stored, December 2026 has 30000 cents missing again, and the deposit return reminder shows again

#### Scenario: Opening the return from the correction form
- **WHEN** `Aino Koski`'s tenancy ended on `2026-12-31` with a return recorded, and Annika opens its correction form with *Muokkaa* on its own page
- **THEN** the correction form shows the return, and opening it shows the return page with the recorded amounts

#### Scenario: The deposit can't go below the amounts kept
- **WHEN** the return keeps 50000 cents in all, and an owner corrects the deposit to `400` or removes it
- **THEN** it is refused with the reason `deposit_below_kept`, and the tenancy is unchanged

#### Scenario: A member can't delete a return
- **WHEN** Jussi, a member of the flat, sends deleting the return to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the return stays
