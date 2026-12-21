## MODIFIED Requirements

### Requirement: A lease's tenancy
A document of the kind *Vuokrasopimus* SHALL be able to name one tenancy of the same flat. The form SHALL offer the flat's tenancies, the current one first and preselected, then the others newest first, and *Ei vuokrasuhdetta*. A document of another kind SHALL have no tenancy; changing a lease to another kind SHALL remove its tenancy. A tenancy of another flat, or one that doesn't exist, SHALL be refused with the reason `tenancy_not_found`. When the lease's tenancy is removed ("Removing a tenancy added by mistake"), the document SHALL stay with the flat without a tenancy.

#### Scenario: A lease names its tenancy
- **WHEN** `Aino Koski` rents `Kuusikuja 3 B 12` from `2025-03-01`, and Annika adds `vuokrasopimus_aino.pdf` as *Vuokrasopimus*
- **THEN** the form preselects Aino Koski's tenancy, and the document's details page shows "Vuokrasuhde: Aino Koski"

#### Scenario: Another flat's tenancy is refused
- **WHEN** an owner sends a lease for `Kuusikuja 3 B 12` naming a tenancy of `Koivupolku 7 A 4`
- **THEN** it is refused with the reason `tenancy_not_found`, and nothing is stored

#### Scenario: A lease stays when its tenancy is removed
- **WHEN** `Mikko Lehtinen`'s tenancy starts on `2027-01-01`, it has a lease document, and Annika removes the tenancy on `2026-11-25`
- **THEN** the lease is still on the documents page, without a tenancy
