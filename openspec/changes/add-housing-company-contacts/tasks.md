## 1. Tables, repository and rules

- [x] 1.1 `schema.ts`: `building_contacts` and `building_notes` (design.md, decision 2), `pnpm db:generate`, the migration committed.
- [x] 1.2 `features/building-info/`: `contact-fields.ts`, `phone.ts`, `link.ts`, the contacts' order and `schemas.ts` with the reasons in `reasons.ts` (`phone_invalid`, `link_invalid`, `contact_kind_required`, `contact_name_required`, `contact_detail_required`, `building_contact_limit`, `building_contact_not_found`; reuse `email_invalid` and `text_too_long`) and their messages in fi, sv and en.
- [x] 1.3 Vitest for them, under `Adding a building contact`: `A phone number with text is not saved`, `A link without https`, `A link that is not a web address is not saved`, `A detail of another kind is not stored`; the limits of length; the emergency number `112`; the order of the contacts.
- [x] 1.4 `building-info.repository.server.ts`: the flat's contacts and notes, a count, add, change, remove (both ids in the `WHERE`), and the notes' upsert. Workers tests, and both tables in `CHILD_TABLES` and `fill` of `property.repository.server.test.ts`.

## 2. Server functions and the change history

- [x] 2.1 `building-info.server.ts` and `functions.ts`: read a contact and the notes for their forms, add, change and remove a contact, save the notes; the access check of decision 3; each change through `recordChange`, a refused eleventh contact at `warn` (`building_info.contact_limit_reached`), with ids only.
- [x] 2.2 The four kinds in `kinds.ts` and their texts in fi, sv and en (decision 7).
- [x] 2.3 Workers tests: `The eleventh contact is refused`, `A contact through another flat's address`, `Changing the kind drops the on-call number`, `The building info of a read-only flat`, the refusals of `Another user can't reach the building info`, `A former owner can't see the building info`, `A changed contact is recorded`; the log lines without names, numbers or texts.

## 3. The forms

- [x] 3.1 The terms `property_manager` and `maintenance_company` and the forms' messages in fi, then sv and en with the `translate` skill, reviewed by `term-critic`.
- [x] 3.2 `ContactForm.tsx` with the fields of the kind and *Poista yhteystieto* with its dialog, `NotesForm.tsx` with the note on who sees the texts and on door codes.
- [x] 3.3 The three routes with their not-found views, in `PLACE` as `form`; the new `functions.ts` mocked in `router.test.ts` if it needs it.
- [x] 3.4 Component tests: `The form shows the fields of the kind`, `A contact without a way to reach it is not saved`, `Another contact needs a name`, `A note that is too long is not saved`, `Not confirming keeps the contact`.

## 4. The card on the flat details page

- [x] 4.1 `FlatDetails.building` in `details.server.ts` with its Workers test; `BuildingInfo.tsx` below *Dokumentit* (decision 6), its messages in fi, sv and en.
- [x] 4.2 Component tests: `The order of the contacts`, `A contact without a name`, `A flat without building info`, the `tel:` and `mailto:` addresses, the links' `target` and `rel`, a stored link that fails the check left out, a text shown as plain text.
- [x] 4.3 Playwright in `e2e/building-info.spec.ts`, a `describe` for each requirement of the new spec, with helpers in `e2e/support/building-info.ts` listed in its README: `Adding the maintenance company`, `Changing the on-call number`, `Removing a contact`, `Writing notes`, `Clearing a note`, `The form warns about door codes`, `Calling the on-call number`, `The links of a property manager`, `A member changes the building info`, the page of `Another user can't reach the building info`; `The building info is below the documents` under `The flat details page`, and `A change of the building info opens nothing` under `How a change reads`. The card and the forms in the axe scan, both colour schemes.

## 5. The data export

- [ ] 5.1 The contacts and notes in `ExportData` and their two files with names, headings and the text file's lines in fi, sv and en; formerly owned flats give none.
- [ ] 5.2 Tests: `The building's contacts and notes are included`, the two files with only their header when there are none, a phone number starting with `+` written with the leading `'` of "The data export's spreadsheet format".

## 6. Privacy, the user guide and the docs

- [ ] 6.1 `privacy.{fi,sv,en}.ts` and `PRIVACY_DATE`: the contacts and notes, who sees them and how long they are kept, with the test `The privacy notice names the building's contacts`; `docs/privacy/record-of-processing.md` §1.3 and Part 2 the same. `TERMS_VERSION` stays.
- [ ] 6.2 With the `generate-user-guides` skill: a part on *Talon tiedot* in `asunnot.mdx` in fi, sv and en, citing the new requirements, with a shot of the filled-in card from its capture script; the new hashes of the changed requirements on every page that cites them (`muutoshistoria`, `kotivalo-plus`, `tietosuoja` and others `pnpm guide:check` names), with their text corrected where it changed. `pnpm guide:check`, and capture `asunnot` with a fresh `GUIDE_DEMO_TAG`.
- [ ] 6.3 `docs/agents/current-state.md` (the feature, its files and functions), CONCEPT.md §4.1 (the exception of decision 2), §4.6 (free tier) and §5.2 (the tables).

## 7. Review and archive

- [ ] 7.1 Run `pnpm check:traceability` before the archive and fix what it reports as pending for this change. After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [ ] 7.2 Run the `pr-review` skill; spec questions go to the user.
- [ ] 7.3 On staging, the user opens a flat's page on a phone and calls a number, opens an email and a link; the PR says what was not tried.
- [ ] 7.4 `openspec archive add-housing-company-contacts` as the PR's last commit.
