## ADDED Requirements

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
