## MODIFIED Requirements

### Requirement: Attaching the lease on the new tenant form
The new tenant form ("Adding a tenant") SHALL end with an optional section *Vuokrasopimus*. It SHALL hold:
- a note that the signed lease is stored with the flat's documents as this tenancy's lease
- the warning that a lease usually holds the tenant's personal identity code ("A note on personal identity codes in documents")
- the file button of "Document files"

The section SHALL be shown only while the form's *Onko sopimus tehty?* is *On tehty*: with *Ei vielä* there is no signed lease yet, and a file chosen before switching to *Ei vielä* SHALL NOT be stored. The lease of a contract not made is attached when the contract is marked made ("Marking a tenancy's contract made"). The form for correcting a tenancy ("Correcting a tenancy") SHALL NOT have the section.

With a file chosen, saving SHALL first store the tenancy as without one. It SHALL then store the lease as a document of the kind *Vuokrasopimus* naming the new tenancy ("A lease's tenancy"), named *Vuokrasopimus* followed by the tenant's name, cut to 100 characters, and dated on the day the contract was made. The file SHALL be prepared and checked as in "Document files". A file the browser can't use SHALL be shown under the field with its reason, and nothing SHALL be stored. Whoever may add the tenant SHALL be able to attach the lease.

When the tenancy is stored but the lease isn't, for example because the storage quota is full, the server refuses the file or the connection fails, the tenancy SHALL stay. The Tenancy page, where saving lands, SHALL then show at its top that the tenant was added but the lease wasn't, with the reason, and that the lease can be added from the *Vuokrasopimus* card ("The lease on the tenancy page"). The notice SHALL be shown only on arriving from saving the form: not when the page is reloaded, returned to or opened otherwise. Nothing about it SHALL be stored.

#### Scenario: Attaching the lease to a new tenant
- **WHEN** Annika adds `Aino Koski` to `Kuusikuja 3 B 12`, contract made `12.2.2025`, starting `1.3.2025`, chooses `vuokrasopimus_aino.pdf` in *Vuokrasopimus* and saves
- **THEN** the Tenancy page's *Vuokrasopimus* card shows `Vuokrasopimus Aino Koski`, `12.2.2025` and PDF, and the documents page lists it under *Vuokrasopimukset*

#### Scenario: A new tenant without a lease
- **WHEN** Annika adds `Aino Koski` without choosing a file in *Vuokrasopimus*
- **THEN** the Tenancy page shows `Aino Koski`, its *Vuokrasopimus* card says that the signed lease can be kept with the flat's documents, and the flat has no document

#### Scenario: The lease section warns about the personal identity code
- **WHEN** Annika opens the new tenant form
- **THEN** its *Vuokrasopimus* section warns that a lease usually holds the tenant's personal identity code

#### Scenario: A file that can't be used stops the save
- **WHEN** Annika chooses `sopimus.docx` in *Vuokrasopimus* and saves
- **THEN** the field says that the document must be a JPEG, PNG or WebP image or a PDF, and neither a tenancy nor a document is stored

#### Scenario: The tenancy stays when the lease isn't stored
- **WHEN** Annika's storage quota is full, and she adds `Aino Koski` with `vuokrasopimus_aino.pdf` in *Vuokrasopimus*
- **THEN** the Tenancy page shows `Aino Koski`, and at its top that the lease wasn't saved because the storage is full, and the *Vuokrasopimus* card lists no lease

#### Scenario: The notice of a lease not saved is shown once
- **WHEN** the Tenancy page has shown that the lease wasn't saved, and Annika reloads it
- **THEN** the page shows `Aino Koski` without the notice

#### Scenario: The lease's name is cut to 100 characters
- **WHEN** the tenant's name is 95 characters long
- **THEN** the lease's name is its first 100 characters: *Vuokrasopimus*, a space and the first 86 characters of the name

#### Scenario: No lease section for a contract not made
- **WHEN** Annika chooses *Ei vielä* in the new tenant form
- **THEN** the form has no *Vuokrasopimus* section

#### Scenario: A lease chosen before Ei vielä is not stored
- **WHEN** Annika chooses `vuokrasopimus_sara.pdf` in *Vuokrasopimus*, then chooses *Ei vielä* and saves `Sara Niemi`
- **THEN** the tenancy is stored with its contract not made, and the flat has no document

#### Scenario: Correcting a tenancy has no lease section
- **WHEN** Annika opens *Muokkaa* on `Aino Koski`'s tenancy
- **THEN** the form has no *Vuokrasopimus* section
