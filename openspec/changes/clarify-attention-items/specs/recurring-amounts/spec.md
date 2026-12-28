## MODIFIED Requirements

### Requirement: The financing charge treatment
An owner of a flat SHALL be able to set whether the housing company recognises its financing charges as income or capitalises them, from a date, with the same date rules as "Setting a charge", but for one: a date before the first period's start SHALL be accepted, so that the months before it can be given a treatment without undoing the later ones. With the first period's treatment, the first period SHALL start from that date; with the other treatment, the date SHALL start a period of its own that ends the day before the first period's start. Neither SHALL change a later period. A date from the first period's start to before the latest period's start SHALL be refused with the reason `treatment_date_between_changes`, whose text SHALL say which dates can be chosen: before the first date in the history, or from the latest one onwards. The treatment SHALL be the flat's, one for all its financing charges. It SHALL be recorded as periods like the amounts, a treatment dated on the latest period's start SHALL correct it, and the form SHALL show the history, newest first. A member SHALL NOT be able to set it.

#### Scenario: Setting the treatment for the first time
- **WHEN** Annika sets the treatment to capitalised from `1.3.2025`
- **THEN** the page shows "Rahastoitu", "1.3.2025 alkaen"

#### Scenario: A new treatment keeps the history
- **WHEN** the treatment is capitalised from `2025-03-01`, and Annika sets income-recognised from `1.1.2027`
- **THEN** the history shows "1.1.2027 alkaen Tuloutettu" above "1.3.2025 alkaen Rahastoitu"

#### Scenario: The same treatment from before the first period
- **WHEN** the treatment is capitalised from `2026-07-01` and income-recognised from `2027-01-01`, and Annika sets capitalised from `1.1.2026`
- **THEN** the history shows "1.1.2027 alkaen Tuloutettu" above "1.1.2026 alkaen Rahastoitu", and the capitalised period ends on `2026-12-31`

#### Scenario: The other treatment from before the first period
- **WHEN** the treatment is capitalised from `2026-07-01`, and Annika sets income-recognised from `1.1.2026`
- **THEN** the history shows "1.7.2026 alkaen Rahastoitu" above "1.1.2026 alkaen Tuloutettu", the income-recognised period ends on `2026-06-30`, and the capitalised period still has no end

#### Scenario: A date between two treatment periods is refused
- **WHEN** the treatment is capitalised from `2026-01-01` and income-recognised from `2027-01-01`, and an owner sets capitalised from `1.6.2026`
- **THEN** it is refused with the reason `treatment_date_between_changes`, and nothing changes

#### Scenario: A member can't set the treatment
- **WHEN** Jussi, a member, sends a treatment to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes
