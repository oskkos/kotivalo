## 1. Reading and storing the treatment

- [x] 1.1 `instructions.ts`: `financing_treatment` in `chargeInvoiceAnswer` (`treatment`, `decided`, `from`, `quote`) and the prompt's four lines as tested in `~/kuittitesti/yhdistetty.ts` (design.md, decision 1). The JSON Schema test in `instructions.test.ts` covers the new field as strict and required.
- [x] 1.2 `stored-reading.ts`: `treatment` in `storedReadingSchema` with `.default(null)`, `version` staying `1` (decision 2); `toStoredReading` maps `income` / `fund` to `income_recognised` / `capitalised`, `decided` to `decided` / `proposed` / `unknown`, checks `from` as a date and the sentence (trimmed, 1–500 characters, otherwise no treatment); `NOTHING_FOUND` has `treatment: null`.
- [x] 1.3 Capture answers in `platform/ai.server.ts` (decision 6): `charge_notice` with a decided income treatment and a fictional sentence, `not_stated` in the others, new `charge_notice_proposed` and `charge_notice_capitalised`. CLAUDE.md's list of `x-test-reading` answers names the new two.
- [x] 1.4 Vitest in `stored-reading.test.ts`: `A notice's treatment is stored with its sentence`, `A treatment without its sentence is not stated`, `A treatment's start date is checked`, a sentence over 500 characters, a reading stored before the treatment parsing with `treatment: null`, and that parsing a reading with an unknown key keeps working (the rollback, decision 2). `An unreadable answer stores nothing found` also asserts no treatment.
- [x] 1.5 Workers test in `charge-invoice.server.test.ts`: saving corrections keeps the stored treatment.

## 2. Comparing the treatment

- [x] 2.1 `features/charge-invoice-reading/treatment.ts`: `treatmentSuggestion(treatment, { treatments, ownedFrom })` per decision 3: the status `set` / `change` / `same` / `proposed` / `undecided` against the latest period, and the month for `set` and `change` (the first of `from`'s month, or the ownership's first month when later; `null` without `from`).
- [x] 2.2 `view.server.ts`: `loadFlat` passes the treatments from `recurring.forProperty` (no new query); the `read` view gets `treatment`.
- [x] 2.3 Vitest in `treatment.test.ts`: each scenario of "The financing charge treatment from a document" as a comparison (`A decided treatment differs from the flat's`, `A decided treatment on a flat without one`, `The flat's treatment matches the document`, `The latest period is the one compared`, `A capitalised treatment is suggested`, `A proposed treatment is not suggested`, `A treatment not known to be decided is not suggested`, `No part without a treatment`), and the month of `A start date from the document fills in the month` and `A start before the ownership fills in the ownership's month`.
- [x] 2.4 Workers test: `A reading from before the treatment has none` (a stored row without the key: the view's `treatment` is undefined, and a reading request returns it without sending anything).

## 3. The treatment form filled in from a document

- [x] 3.1 `amounts/treatment.tsx`: `validateSearch` with `treatment`, `from` (the first of a month) and `document`, each `.catch(undefined)` (decision 5); with `document`, saving and closing go to the document's details page, after `router.invalidate()` when saved.
- [x] 3.2 `TreatmentForm.tsx`: `initial` for the default treatment and month (the date as the field takes it), and `fromDocument` for the note that the values come from the document and are to be checked. The note's message in fi, then sv and en with the `translate` skill.
- [x] 3.3 Tests: a unit test of the search schema (`A value the form doesn't accept is ignored`, and a valid set kept); component tests of the form opening filled in, with the note, and of the form without them as before.

## 4. The card's part

- [x] 4.1 `ChargeInvoiceCard.tsx`: the part *Rahoitusvastikkeen käsittely* below the charges for every reading kind (decision 4): the sentence in quotation marks, the document's treatment, the flat's latest period or *ei asetettu*, and per status the line or the link *Aseta käsittely* / *Muuta käsittely* to the treatment form with `treatment`, `from` and `document` in `search`.
- [x] 4.2 Messages in fi (the heading, "Dokumentin mukaan", "Asunnolla", the lines for `same`, `proposed` and `undecided`, *Muuta käsittely*; *Aseta käsittely* reuses the existing message if its wording fits), then sv and en with the `translate` skill; a term bank change gets the `term-critic` review.
- [x] 4.3 Component tests of the part per status, of its absence without a treatment, and of the link's `search`.
- [x] 4.4 `e2e/support/`: a helper that sets a flat's treatment, if the existing ones don't, listed in the README (`setTreatment` does; `addChargeNotice` and `treatmentPart` are added and listed).
- [x] 4.5 Playwright in `e2e/charge-invoice-reading.spec.ts`: `A notice with a treatment shows both parts`, `A decided treatment differs from the flat's`, `A decided treatment on a flat without one`, `The flat's treatment matches the document`, `A capitalised treatment is suggested`, `A proposed treatment is not suggested`, `No part without a treatment`, `The form opens filled in`, `Saving returns to the document`, `A start date from the document fills in the month`, `Closing returns to the document`, and the part in the existing axe scans in both colour schemes. `The latest period is the one compared`, `A treatment not known to be decided is not suggested`, `A start before the ownership fills in the ownership's month` and `A value the form doesn't accept is ignored` stay in Vitest (groups 2 and 3), and `Accepting the charges leaves the treatment` is a Workers test (the capture has no invoice answer with a treatment).

## 5. Privacy

- [x] 5.1 `privacy.{fi,sv,en}.ts`: the paragraph on charge invoice readings names the treatment and the sentence it was read from (decision 7); `PRIVACY_DATE`. `docs/privacy/record-of-processing.md` 1.12, *Data*: the same. `TERMS_VERSION` stays at 5.
- [x] 5.2 `content.test.ts` passes; the Playwright test `The privacy notice names the charge invoice reading` still passes with the new wording.

## 6. The user guide and the docs

- [x] 6.1 With the `generate-user-guides` skill: `dokumentit.mdx` (the treatment part on the card and setting it from the document) and `vastikkeet.mdx` where it says how the treatment is set, in fi, sv and en, with their capture scripts using the `charge_notice` answer. Refresh the citations of the modified requirements (`pnpm guide:hash charge-invoice-reading`), and run `pnpm guide:check`. Capture the pages whose scripts changed with a fresh `GUIDE_DEMO_TAG`.
- [x] 6.2 `docs/agents/current-state.md`: the charge invoice reading paragraph names the treatment, `treatment.ts` and the filled-in treatment form.

## 7. Review and archive

- [x] 7.1 After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [x] 7.2 Before marking the PR ready: on staging, read a real notice that states the treatment, and one invoice, to see that the charges still read right with the combined schema (design.md, Risks). A capitalising company's notice when one is available. Done 2026-12-25 with a notice, a meeting invitation and an invoice; no capitalising notice was available.
- [x] 7.3 Run the `pr-review` skill; spec questions go to the user.
- [x] 7.4 `openspec archive add-treatment-reading` as the PR's last commit.
