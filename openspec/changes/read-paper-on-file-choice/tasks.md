## 1. The prompt and the suggestion

- [x] 1.1 `instructions.ts`: `name`, `date` and `about_date` in the prompt, word for word as in design.md, decision 5, and in `chargeInvoiceAnswer` and the strict JSON Schema; a bad value of theirs becomes `null` without spoiling the rest of the answer. `StoredReading` stays as it is.
- [x] 1.2 `paper-suggestion.ts`: the pure `toPaperSuggestion(answer, today)` giving `{ name, date, category }`.
- [x] 1.3 The capture's answers in `platform/ai.server.ts` get names and dates (decision 9), one with no name, date or category and one with no date. CLAUDE.md's list of `x-test-reading` answers names any new one.
- [x] 1.4 Vitest in `paper-suggestion.test.ts` under `What a housing company paper fills in`: `A paper's own date comes before the meeting's`, `A statement without a signing date is dated by its financial year`, `A date over a year ahead is left out`, `A name that is too long is left out`; in `instructions.test.ts` the schema's new fields as strict and required, and that a stored reading holds neither name nor dates.

## 2. The seal

- [ ] 2.1 `src/server/seal/seal.ts` (the interface) and `platform/seal.server.ts` (HKDF from `BETTER_AUTH_SECRET`, HMAC-SHA-256 over Web Crypto), and `seal` in the request context (decision 2). The layer model (`scripts/docs/layers.ts`) if the new folder needs it.
- [ ] 2.2 `sealed-reading.ts` in the feature: the sealed value's Zod schema, making it, and opening it against the user, flat, file hash and time, with the reason when it is refused; the 24 hours and the longest text as constants (decision 1).
- [ ] 2.3 Tests: the seal opens its own text, and not a changed one, one of another purpose, one of another secret or garbage; each refusal of `sealed-reading.ts`, the 24-hour boundary included.

## 3. Reading before the save and storing with the document

- [ ] 3.1 `reading.server.ts`: split `readFile` into fetching the stored bytes and `readBytes`; `readPaper` with the checks in design.md, decision 3, returning the suggestion and the sealed reading; `attachReading`. The server functions in `functions.ts`, with their input schemas.
- [ ] 3.2 `readings.store` takes whether it fills in an empty category; `addDocument` takes the sealed reading, stores it after the document, and never fails because of it.
- [ ] 3.3 Logs: `charge_invoice.read` without a document id before the save, `charge_invoice.reading_stored`, `charge_invoice.reading_refused` at `warn` with the problem. `attachReading` in `NOT_RECORDED` of `recorded.test.ts` with its reason, if the test asks for it.
- [ ] 3.4 Workers tests in `charge-invoice.server.test.ts` and `documents.server.test.ts`: every scenario of `A reading is stored with the file it was made from`; `A lease's file is not read before saving` and `A form left unsaved stores nothing`; the refusals of `readPaper` (no Plus, switch off, AI off, too large, wrong type, no recording rights, allowance used up) sending and counting nothing where they shouldn't; `A paper read from its card keeps its name`; `A category removed on the form stays away`; a late reading filling in an empty category and keeping a chosen one; the log lines with no value read from the file.

## 4. The form's logic

- [ ] 4.1 `paper-prefill.ts`: the pure rules of the table in design.md, decision 6: applying a suggestion, removing marks, taking back what a dropped file filled in. Vitest for each row and for fields the user has changed.
- [ ] 4.2 `usePaperReading.tsx`: preparing the file once, reading, the remembered outcome, the failures as statuses (decisions 4 and 6).
- [ ] 4.3 `pending-readings.ts`: the readings that outlive the form, attached when they come (decision 7). Vitest: attached once, a failed reading and a failed attach give the card's statuses, the entry goes when settled.
- [ ] 4.4 Messages in fi, then sv and en with the `translate` skill: the mark *Dokumentista*, the lines while reading, when filled in, when nothing was found and for each failure with "Täytä tiedot itse", the card's title *Tekoälyluku*, and the dialog's sentence.

## 5. The form and the card

- [ ] 5.1 `DocumentForm.tsx`: the order kind, tenancy, switch, file, category, name, date; the glow and the light from `reading-glow.tsx`, the marks, the status line, *Lue tekoälyllä* by the file; the prepared file and the sealed reading sent on saving; a handed-over file read on opening.
- [ ] 5.2 `ChargeInvoiceCard.tsx` and `useChargeInvoiceReading.tsx`: the title by whether there is a reading, a pending reading followed, too large told from the document's size. `readCharges` and `autoRead` removed from the form, the routes and the card.
- [ ] 5.3 Component tests of the form (order, marks, glow without the changed fields, the button and when it isn't shown, the switch) and of the card (both titles, a pending reading that comes and one that fails, too large on opening).
- [ ] 5.4 Playwright in `e2e/charge-invoice-reading.spec.ts`, `e2e/documents.spec.ts` and `e2e/receipt-reading.spec.ts`, each `describe` and `test` named exactly after its requirement and scenario: all scenarios of `Filling in a document from its paper` and `Saving before a paper's reading has come` (with `slow`), `Minutes are dated by the meeting`, `A paper without a date keeps today`, `Adding a charge invoice reads it`, `Turning reading on reads the chosen paper`, `Turning reading off drops the paper's reading`, `A reading that fails on the form`, `Nothing to fill in was found`, `A charge invoice too large to read`, `A paper not read yet`, `The reading fills in an empty category`, `The link brings the file along`. The existing tests that relied on the details page starting the reading are moved. Helpers in `e2e/support/`, listed in its README. The form in its filled-in state in the axe scans, both colour schemes.

## 6. Privacy, the user guide and the docs

- [ ] 6.1 `privacy.{fi,sv,en}.ts`: a file is sent when it is chosen, also when nothing is saved; `PRIVACY_DATE`. `docs/privacy/record-of-processing.md` the same, with the sealed reading held by the browser for at most 24 hours. `TERMS_VERSION` stays. The scenario `The privacy notice names the charge invoice reading` covers the sentence.
- [ ] 6.2 With the `generate-user-guides` skill: `dokumentit.mdx` in fi, sv and en (kind, switch, file, then checking the filled-in details; the button for a file chosen first; saving without waiting) and its capture script; other pages that cite the changed requirements. `pnpm guide:check`, and capture the changed page with a fresh `GUIDE_DEMO_TAG`.
- [ ] 6.3 `docs/agents/current-state.md` (documents and charge invoice reading) and CLAUDE.md (the context's `seal`).

## 7. Review and archive

- [ ] 7.1 Run `pnpm check:traceability` before the archive and fix what it reports as pending for this change. After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [ ] 7.2 Run the `pr-review` skill; spec questions go to the user.
- [ ] 7.3 Before marking the PR ready: on staging, the user reads real papers from the form: two charge invoices, checking that every charge line is there, a long meeting invitation with attachments, checking its name and category, and a phone photo, saved once before its reading comes (design.md, Risks).
- [ ] 7.4 `openspec archive read-paper-on-file-choice` as the PR's last commit.
