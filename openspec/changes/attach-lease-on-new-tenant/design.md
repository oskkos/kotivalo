## Context

The new tenant form (`features/tenancies/TenancyForm.tsx`, route `tenancy/new.tsx`) saves with the JSON server function `createTenancy`, which returns `{ ok: true, tenancyId }`. A lease is a document (`property_documents`, kind `lease`, `tenancy_id`) added with `addDocument`, a FormData server function that checks the recording rights, the tenancy, the file (`checkUpload`) and the storage quota, stores the file in R2 and records `document.added` in the change history. The document form (`features/documents/DocumentForm.tsx`) prepares the file in the browser with `prepareUpload()` (images resized, the type checked) and shows the file with the shared `FileField`.

Both server functions go through `recordOnFlat` and `recordingCheck`, so whoever may add a tenant may also add a document. `property_documents.tenancy_id` is nullable and a lease may name any tenancy of the flat, so the data model needs no change.

The Tenancy page reads a one-off history state `{ tenantAdded: true }` after the new tenant form (`useChargesNext` in `tenancy/index.tsx`), cleared with `replace` so that a reload doesn't repeat it.

## Goals / Non-Goals

**Goals:**
- Attach the signed lease while adding a tenant, with the checks and storage of any other document.
- Never lose or duplicate the tenancy when the lease fails.

**Non-Goals:**
- Reading the lease with AI (left out of #134 on 2026-12-29).
- A file field when correcting a tenancy: a saved tenancy has the *Vuokrasopimus* card.
- Saving the tenancy and the lease atomically.
- Making a lease from the tenancy's details (#341).

## Decisions

### 1. Two calls from the browser, not a new server function

On save, the form calls `createTenancy` as today and, once it succeeds, `addDocument` with the kind `lease`, the new `tenancyId`, the name, the date and the prepared file.

- **Why:** every rule of a document stays in one place: the recording check, the tenancy check, the file check, the quota, the logging, the change history and the change notifications. The server doesn't change.
- **Alternative:** one FormData server function taking the tenancy and the file. It would still not be atomic, because the file goes to R2 and the rows to D1. It would also duplicate `addDocument`'s steps or tie the two features' server code together, and move `createTenancy` off its JSON validator.
- **Cost:** two requests and two changes in the change history, `tenancy.created` and `document.added`, as when they are added one after the other today. The change notifications group a person's changes on a flat as they do now.

### 2. The file is prepared before the tenancy is saved

`prepareUpload(file)` runs first. If it throws `ImageProblem` (a type that isn't an image or a PDF, an image that can't be read, one over the size limit), the reason `document_<problem>` is shown under the lease field and nothing is sent. The server's `checkUpload` stays the authority: a file whose content doesn't match its type is refused by `addDocument`, and decision 4 handles it.

### 3. The lease's name and date

- **Name:** `m.tenancy_lease_name({ tenant })` with the trimmed tenant name, cut to `MAX_DOCUMENT_NAME_LENGTH` (100) characters, in a pure helper `leaseName(tenantName)` in `features/tenancies/lease.ts` with a unit test.
  - The language is the user's, as the documents page shows.
  - It is not the file's name, unlike the document form: a lease's file is often a scanner's name such as `scan0001.pdf`, and the tenant's name tells the leases apart on the documents page.
  - The name can be edited on the document's page afterwards.
- **Date:** the contract made date as typed, or the start date when it is empty, the same default the form shows. Both are already checked by `createTenancy` before the lease is sent.

### 4. A lease that isn't stored: the tenancy stays, the Tenancy page says so

If `addDocument` returns `{ ok: false, reason }` or throws, the form still navigates to the Tenancy page. The history state is `{ tenantAdded: true, leaseNotSaved: <reason> }`:
- the returned reason, or
- `failureReason(error)` for a thrown error (`network` or `unexpected`), with `clientLog.error('document.save_failed', …)`, the document form's event.

The Tenancy page reads `leaseNotSaved` once together with `tenantAdded` and clears both with `replace`. It shows a warning `Alert` at its top, above the charges pointer:
- the title `tenancy_lease_not_saved_title`
- the text `tenancy_lease_not_saved`, that the tenant was added and the lease can be added from the *Vuokrasopimus* card
- the reason's text from `reasonText()`

A reason not in `reasons.ts` is read as `unexpected`. Nothing is stored about it.

- **Why an `Alert` and not `NavigationNotice`:** a snackbar goes away by itself, and a full storage quota needs reading and acting on.
- **Why not stay on the form:** the tenancy is already stored, so saving again would add it twice.

### 5. Where the section sits

The last section of the form, after the fees and the ending, before the save button. The required fields come first, and the lease is the one optional part that uploads a file. It reuses the document form's texts for the file button (`documents_attach`, `documents_attach_hint`, `documents_saving`, `documents_remove_file`) and the warning `documents_lease_warning`. Only the title and the note are new.

## Risks / Trade-offs

- **The browser is closed between the two calls** → the tenancy is stored without the lease. The *Vuokrasopimus* card shows that it has none, and it can be added from there.
- **A large file makes saving slow** → the form stays in its submitting state and `FileField` shows *Tallennetaan*, as on the document form. The request limit (`MAX_REQUEST_BYTES`) is the same as for a document.
- **The storage quota is checked only after the tenancy is saved** → a full quota shows as the notice of decision 4, not on the form. A check before saving would need a new read for a rare case.
- **The personal identity code in the lease** → nothing changes: the lease is a document as before, the form warns as the document form does, and no file is read.

## Migration Plan

None. No table, no migration and no server change, so a rollback is a plain redeploy of the previous version.

## Open Questions

None.
