## MODIFIED Requirements

### Requirement: The first ownership period
Adding a flat SHALL record its first ownership period: the user who adds it owns 10000 basis points from the "Owned since" date given in the form. The field SHALL start empty and SHALL be required, so that the date is never left at today by accident, and it SHALL NOT be in the future.

#### Scenario: Adding a flat records its owner from the given date
- **WHEN** Annika adds `Kuusikuja 3 B 12` with "Owned since" `12.6.2022`
- **THEN** the flat's ownership is Annika 100 % from `2022-06-12`, and its history shows that period

#### Scenario: An ownership date in the future is refused
- **WHEN** a user adds a flat with "Owned since" tomorrow
- **THEN** the date field shows an error, and no flat is added

#### Scenario: "Owned since" starts empty
- **WHEN** a user opens the new flat form
- **THEN** the "Owned since" field is empty

#### Scenario: A flat bought today
- **WHEN** today is `2026-12-22`, and Annika adds a flat with "Owned since" `22.12.2026`
- **THEN** the flat's ownership is Annika 100 % from `2026-12-22`
