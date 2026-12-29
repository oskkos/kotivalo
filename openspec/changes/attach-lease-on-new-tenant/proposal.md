## Why

A signed lease can only be attached to a tenancy that has already been saved (#134). Adding a new tenant therefore takes two trips: save the tenant, then open the Tenancy page's *Vuokrasopimus* card and add the lease from there. The owner usually has the lease at hand while filling in the tenant's details, so it can be attached in the same go.

Issue #134 was first about filling in the form from the lease with AI. That was left out on 2026-12-29: about ten fields are filled in once per tenancy, a lease usually holds the tenant's personal identity code, and a lease made from the tenancy's details (#341) needs no reading. CONCEPT.md still names #134 as an AI feature, which this change corrects.

## What Changes

- **The new tenant form** gets an optional last section, *Vuokrasopimus*, with the file button used for documents, and the warning that a lease usually holds the tenant's personal identity code.
- **Saving** first stores the tenancy as today, then the lease as a document of the kind *Vuokrasopimus* naming the new tenancy:
  - It is named "Vuokrasopimus" and the tenant's name.
  - It is dated on the day the contract was made.
  - Its file goes through the same checks, resizing and storage quota as any other document.
- **A file that can't be used** (not an image or a PDF, or an image that can't be read) stops the save before anything is stored, with the reason under the field.
- **When the lease can't be stored** after the tenancy was, for example because the storage quota is full, the tenancy stays. The Tenancy page shows once at its top that the tenant was added but the lease wasn't, with the reason. The lease can then be added from the *Vuokrasopimus* card, as today.
- **Correcting a tenancy** gets no file field: a saved tenancy has the card.
- **CONCEPT.md:** #134 is no longer listed among the AI features, and the *New tenant* row says that the lease can be attached on the form.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `documents`: a new requirement, "Attaching the lease on the new tenant form".
- `tenancies`: "Adding a tenant" says that the lease can be attached in the same form.

## Impact

- **Code:**
  - `src/features/tenancies/TenancyForm.tsx`: the section and the save flow.
  - `src/features/tenancies/`: a pure helper for the lease's name, with a unit test.
  - `src/routes/_authed/properties/$propertyId/tenancy/new.tsx` and `index.tsx`: the history state that carries a lease that wasn't saved, and the notice on the Tenancy page.
- **Server:** no change. The form calls the existing `createTenancy` and `addDocument`, so the permission checks, the file checks, the quota, the logging and the change history are those of today. Whoever may add a tenancy may also add a document, since both go through the same recording check.
- **Messages:** a few new keys in fi, sv and en (the section title and its note, the lease's name, the notice), written with the `translate` skill. The file button's texts and the warning are reused from the document form.
- **Screens:** the new tenant form *Uusi vuokralainen* and the Tenancy page's top. No new screen. The section follows the document form's file section; the Design canvas wasn't checked for one.
- **Tables:** none added or altered, and no migration.
- **Privacy and terms:** no new kind of personal data: leases are already stored as documents. The privacy notice, the record of processing and `TERMS_VERSION` don't change.
- **Guide:** `vuokralainen.mdx` and `dokumentit.mdx` with their `sv/` and `en/` pages.
- **Docs:** CONCEPT.md as above, and `docs/agents/current-state.md`.
