## ADDED Requirements

### Requirement: A note on the tenant's contact details
The new tenant form and the tenancy correction form SHALL say under the phone and email fields that they are optional and worth filling in only if the owner uses them. The fields SHALL stay optional, and the note SHALL NOT block saving.

#### Scenario: The new tenant form explains the contact fields
- **WHEN** Annika opens the new tenant form of `Kuusikuja 3 B 12`
- **THEN** the form says under the phone and email fields that they are needed only if she uses them, and saving `Aino Koski` without a phone or email succeeds

#### Scenario: The correction form explains the contact fields
- **WHEN** Annika opens the correction form of `Aino Koski`'s tenancy
- **THEN** the form shows the same note under the phone and email fields
