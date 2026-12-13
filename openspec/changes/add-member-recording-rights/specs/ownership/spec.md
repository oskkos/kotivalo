## MODIFIED Requirements

### Requirement: Roles follow the current shares
After an ownership change, everyone with a share above 0 % in the current period SHALL be an owner of the flat, and everyone else with access SHALL be a member. Every owner SHALL be able to invite, cancel invitations, remove members and change ownership.

When a user's role changes from owner to member, whether by an ownership change, its undoing or a correction, their recording rights ("Granting recording rights to a member") SHALL end, also a right granted before they became an owner. A member who becomes an owner SHALL record as an owner, and SHALL NOT get recording rights back when their share drops to 0 % again; an owner may grant them anew.

#### Scenario: A member who gets a share becomes an owner
- **WHEN** Jussi is a member and Annika records Annika 50 % and Jussi 50 %
- **THEN** Jussi is an owner and can invite to the flat

#### Scenario: An owner whose share drops to zero becomes a member
- **WHEN** Annika records Annika 0 % and Jussi 100 % without removing her access
- **THEN** Annika is a member, sees the flat and its history, and can't change its ownership

#### Scenario: A former owner doesn't keep recording rights
- **WHEN** Jussi is a member of `Kuusikuja 3 B 12` with recording rights, Annika records Annika 50 % and Jussi 50 % from `2027-01-01`, and later Annika 100 % and Jussi 0 % from `2027-06-01`
- **THEN** Jussi is a member without recording rights, and a new entry he sends for `Kuusikuja 3 B 12` is refused with the reason `sharing_owner_only`

#### Scenario: Undoing a share ends the right
- **WHEN** Jussi is a member of `Kuusikuja 3 B 12` with recording rights, Annika records Annika 50 % and Jussi 50 % from `2027-01-01`, and undoes that change
- **THEN** Jussi is a member without recording rights
