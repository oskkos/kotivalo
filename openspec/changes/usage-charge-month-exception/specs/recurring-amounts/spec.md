## MODIFIED Requirements
### Requirement: A one-off charge for a month
An owner of a flat SHALL be able to set a one-off amount for one month of its maintenance charge or of one of its financing charges, with an optional note, from the charge amounts page ("The charge amounts page") or the income and costs page ("The income and costs page"). The one-off amount SHALL be the charge's amount in that month ("Charges are recorded as monthly periods"), and the periods SHALL NOT change.
- **The month** SHALL have an amount from the charge's periods, or it SHALL be refused with the reason `month_exception_no_amount`. It MAY be any such month, past or future, also before the latest period's start.
- **The amount** SHALL follow the rules of a charge amount (`amount_invalid`), and SHALL differ from the periods' amount in that month (`month_exception_same_amount`).
- **The note** SHALL be at most 200 characters after trimming surrounding spaces (`month_exception_note_too_long`). An empty note SHALL be stored as none.
- **Setting it again:** setting a one-off amount for a charge's month that already has one SHALL replace its amount and note.
- **The form** SHALL show the periods' amount in the chosen month and the difference, and say not to write health or other sensitive details in the note.

After saving, the owner SHALL return to the page the form was opened from. A financing charge that isn't the flat's SHALL be refused with the reason `financing_charge_not_found`. A member SHALL NOT be able to set a one-off amount.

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

