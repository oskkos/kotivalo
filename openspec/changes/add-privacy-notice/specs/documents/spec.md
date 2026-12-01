## ADDED Requirements

### Requirement: A note on personal identity codes in documents
The add and edit document forms SHALL say that documents are visible to everyone with access to the flat, and that a document about a tenant is worth storing only if it is needed. When the kind is _Vuokrasopimus_, the form SHALL add, as a warning, that a lease usually holds the tenant's personal identity code. The note SHALL NOT block saving.

#### Scenario: The general note on the add form
- **WHEN** Annika opens the add document form of `Kuusikuja 3 B 12` with the kind _Muu_
- **THEN** the form says that documents are visible to everyone with access to the flat, without the warning about personal identity codes

#### Scenario: A lease warns about the personal identity code
- **WHEN** Annika chooses the kind _Vuokrasopimus_ on the add or edit document form
- **THEN** the form warns that a lease usually holds the tenant's personal identity code, and saving the lease still succeeds
