## 1. CONCEPT.md: reading a lease with AI is no longer planned

- [ ] 1.1 `CONCEPT.md` §4, "Receipt reading is part of Plus": "Other AI features (#133, #134)" becomes "(#133)", since #134 no longer reads the lease (proposal, Why)
- [ ] 1.2 Commit `docs(concept): drop reading the lease from the planned AI features`

## 2. The lease on the new tenant form

- [ ] 2.1 `src/features/tenancies/lease.ts`: `leaseName(tenantName)`, `m.tenancy_lease_name({ tenant })` with the trimmed name, cut to `MAX_DOCUMENT_NAME_LENGTH` (design.md, decision 3). Unit test in `lease.test.ts`: "The lease's name is cut to 100 characters"
- [ ] 2.2 `TenancyForm.tsx`, adding only, not when correcting:
  - the last section *Vuokrasopimus*, after the fees and the ending: the note, the `documents_lease_warning` alert and `FileField` with the document form's texts (decision 5)
  - on save, `prepareUpload()` first: an `ImageProblem` shows `document_<problem>` under the field and sends nothing (decision 2)
  - then `createTenancy`, then, with a file, `addDocument` with the kind `lease`, the new `tenancyId`, `leaseName()`, the contract made date or the start date, and the prepared file (decision 1)
  - `onSaved` gets the reason of a lease that wasn't stored: the returned reason, or `failureReason(error)` with `clientLog.error('document.save_failed', …)` (decision 4)
- [ ] 2.3 `tenancy/new.tsx`: the history state `{ tenantAdded: true, leaseNotSaved }`. `tenancy/index.tsx`: reads `leaseNotSaved` once with `tenantAdded`, clears both with `replace`, and shows the warning `Alert` at the page's top with the reason's text; a reason not in `reasons.ts` is read as `unexpected`
- [ ] 2.4 Messages:
  - in `fi.json`: `tenancy_form_lease` "Vuokrasopimus", `tenancy_form_lease_note`, `tenancy_lease_name` "Vuokrasopimus {tenant}", `tenancy_lease_not_saved_title` "Vuokrasopimusta ei tallennettu" and `tenancy_lease_not_saved`
  - `sv.json` and `en.json` with the `translate` skill, then a `term-critic` review of the message diff
- [ ] 2.5 Component tests, under `test.describe('Attaching the lease on the new tenant form')`:
  - in `TenancyForm.test.tsx`: what `addDocument` is sent; a refused lease and a thrown error passed to `onSaved` ("The tenancy stays when the lease isn't stored", with `storage_quota_full`); an `ImageProblem` that sends nothing; "Correcting a tenancy has no lease section"
  - in `TenancyPage.test.tsx` or the route's test: the notice with the reason, and "The notice of a lease not saved is shown once"
- [ ] 2.6 Playwright in `e2e/documents.spec.ts`, under "Attaching the lease on the new tenant form": "Attaching the lease to a new tenant", "A new tenant without a lease", "The lease section warns about the personal identity code" and "A file that can't be used stops the save". The full quota can't be reached in a browser test, so its scenario is covered in Vitest (2.5)
- [ ] 2.7 Docs:
  - `CONCEPT.md` §3, the *New tenant* row: the lease can be attached on the form
  - `docs/agents/current-state.md`: the section, the two calls and the `leaseNotSaved` state
- [ ] 2.8 Run `e2e/documents.spec.ts` and `e2e/tenancies.spec.ts` locally, then `pnpm check:changed`, then commit `feat(documents): attach the lease while adding a new tenant`

## 3. The user guide

- [ ] 3.1 With the `generate-user-guides` skill:
  - `vuokralainen.mdx` and its `sv/` and `en/` pages: the *Vuokrasopimus* section of the new tenant form, the notice of a lease not saved, and the new hash of "Adding a tenant"
  - `dokumentit.mdx` and its `sv/` and `en/` pages: that a lease can also be attached on the new tenant form, citing "Attaching the lease on the new tenant form"
- [ ] 3.2 Run `pnpm guide:check`. Capture `vuokralainen` only if its capture script changes
- [ ] 3.3 Commit `docs(guide): attaching the lease on the new tenant form`

## 4. Review and archive

- [ ] 4.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [ ] 4.2 Before archiving, read `pnpm check:traceability`'s report for this change: it lists the change's missing scenario tests only as pending
- [ ] 4.3 Run the `pr-review` skill and handle its findings
- [ ] 4.4 `openspec archive attach-lease-on-new-tenant` as the PR's last commit, `docs(openspec): archive attach-lease-on-new-tenant`
