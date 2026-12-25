## 1. Three kinds and the category in the database

- [x] 1.1 `schema.ts`: `DOCUMENT_KINDS` (`lease`, `housing_company`, `other`), `DOCUMENT_CATEGORIES`, `property_documents.category` (nullable), `charge_invoice_readings.pages_asked` (nullable integer) (design.md, decisions 1, 2 and 5). `pnpm db:generate`, then add to the generated migration, before it is committed, the `UPDATE` statements that fill `category` from the old kinds and rewrite those kinds to `housing_company`, with a comment that names decision 1.
- [x] 1.2 `features/documents/kinds.ts`: the words of the kinds and categories, and the grouping of the documents page: lease, the five categories, housing company papers without one, other. `documentLine` shows the category, or the kind without one.
- [x] 1.3 `schemas.ts`: `category` in `documentFields`, and in the add page's search parameters; a kind or category they don't know is ignored there, old kinds included.
- [x] 1.4 `document.repository.server.ts`: returns `category`, and writes `category` only for `housing_company`, `null` otherwise. The readings repository's join and the other `charge_notice` checks move to `housing_company` in this commit, so that it typechecks and stored charge invoices keep their card.
- [x] 1.5 Tests: unit tests of the grouping and the search parameters; Workers tests in `document.repository.server.test.ts` and `documents.server.test.ts` for `A lease has no category`, `Changing a housing company paper to another kind removes its category`, and `An old kind is a housing company paper`: the migration's own `UPDATE` statements run on a row of each old kind, and a lease and *Muu* left as they were. `scripts/migrations/breaking.test.ts` passes.

## 2. Pages per feature, capped by the allowance

- [x] 2.1 `server/ai/ai.ts`: `maxPages` in `ReadRequest` in place of `MAX_PDF_PAGES`; `platform/ai.server.ts` sends `pages: [0 … maxPages - 1]` for a PDF (decision 5).
- [x] 2.2 `server/ai/allowance.ts`: `countFirstPage` also returns `left`, the pages the user may still read, the counted one included.
- [x] 2.3 `features/receipt-reading/reading.server.ts`: asks for `Math.min(RECEIPT_PAGES, left)`, `RECEIPT_PAGES = 4`; `features/charge-invoice-reading/reading.server.ts` for `Math.min(4, left)` for now, so this commit changes no page count but the allowance's.
- [x] 2.4 Workers tests: `A PDF is read from its first four pages`, `A housing company paper is read from its first 12 pages` (with `maxPages: 12` and an injected `fetch`), `A PDF counts as the pages read`, `The last reading stays within the allowance`, `The allowance caps a housing company paper's pages` (on the allowance and the request). The old test `The last reading may go over the allowance` goes, renamed.

## 3. The reading: category, treatment check, capture answers

- [x] 3.1 `instructions.ts`: `category` in `chargeInvoiceAnswer` with `catch(null)`, and the prompt's lines as tested in `~/kuittitesti/kategoria.ts` (decision 3). The JSON Schema test covers the field as strict and required.
- [x] 3.2 `stored-reading.ts`: `category` with `.default(null)`, `version` staying `1`; `toStoredReading` keeps a known category and stores `null` otherwise, and stores no treatment when the sentence doesn't name the financing charge (decision 4); `NOTHING_FOUND` has `category: null`.
- [x] 3.3 Capture in `platform/ai.server.ts` (decision 8): `category` in every charge answer, the new answers `financial_statement`, `loan_shares_only` and `long_paper`, `pages` as `min(maxPages, the answer's pages)`, and `maxPages` in `capturedReadings`. CLAUDE.md's list of `x-test-reading` answers names the new three.
- [x] 3.4 Vitest in `stored-reading.test.ts` and `instructions.test.ts`: `The reading's category is stored`, `A category the reading doesn't know is none`, `A sentence about the loan share payments gives no treatment`, the pattern against Swedish and inflected sentences, `A treatment's start date is checked` with its new sentence, `An unreadable answer stores nothing found` with no category, and a reading stored before the category parsing with `category: null`.

## 4. Reading every housing company paper, and reading again

- [x] 4.1 `reading.server.ts`, `view.server.ts`, `accept.server.ts`, `corrections.server.ts`: the reading asks for `Math.min(HOUSING_COMPANY_PAGES, left)` with `HOUSING_COMPANY_PAGES = 12`, stores `pages_asked`, and fills an empty document category in the same `atomically` batch, guarded by `category IS NULL` (decision 2); `charge_invoice.read` logs `category`.
- [x] 4.2 `rereadChargeInvoice` and its server function (decision 6): the same checks as a reading, the cut and unchanged conditions, the replace guarded by `updated_at`, `charge_invoice_changed` otherwise; logged as `charge_invoice.read` with `again: true`.
- [x] 4.3 The view gets the document's category and the page note's facts (`pages`, `pagesAsked`), and the pure `pageNote(pages, pagesAsked)` (decision 5's table) and `canReadAgain(reading)` in the feature folder.
- [x] 4.4 Vitest of `pageNote` and `canReadAgain`; Workers tests in `charge-invoice.server.test.ts`: `Reading a financial statement`, `A long paper is read from its first 12 pages`, `A document of the kind Muu has no card` (refused), `The reading fills in an empty category`, `The reading doesn't replace the user's category`, `A reading without a category leaves it empty`, the category set by the user while a reading runs kept, `The allowance cuts a reading short`, `Reading again the next day`, `A corrected reading is not read again`, `A full reading is not read again`, a re-read refused after an accept that created a charge, and the log lines with no value read from the file.

## 5. The documents' forms and pages

- [x] 5.1 `DocumentForm.tsx`: the three kinds, the category field for a housing company paper (*Tyyppi*, *Ei valittu* first) with the line that an empty one is filled in from the reading while the switch is on, the switch *Lue tekoälyllä* with the line about 12 pages; the edit form the same. `ReceiptCard.tsx`'s link opens the form with `housing_company` and `charges`.
- [x] 5.2 `DocumentsPage.tsx` groups and filters by `kinds.ts`'s groups; `DocumentDetails.tsx` shows the category.
- [x] 5.3 Messages in fi (the kind *Taloyhtiön paperi*, the categories' singular and group words, *Taloyhtiön paperit*, the field and its line, the switch and the page line, the dialog's new sentence), then sv and en with the `translate` skill and the `term-critic` review for a term bank change.
- [x] 5.4 Component tests of the form's kinds and category, the grouping and the details.
- [x] 5.5 Playwright in `e2e/documents.spec.ts` (and the helpers in `e2e/support/`, listed in its README): `Adding a financial statement`, `Documents are grouped by kind, newest first`, `Charge invoices under their heading`, `A paper without a category`, `Filtering by kind`, `An owner opens a document`, `Changing a housing company paper to another kind removes its category`, `The user chooses the category`, and the existing tests that choose a kind moved to the new kinds. The form and the page in the existing axe scans.

## 6. The card

- [x] 6.1 `ChargeInvoiceCard.tsx`: the title *Luettu tekoälyllä*, the button *Lue tekoälyllä*, the progress and failure lines, `chargesPart` by reading kind and category, the line when nothing was found, the page note, and *Lue tekoälyllä uudelleen* through `useChargeInvoiceReading` (decision 7); the Plus line's new wording.
- [x] 6.2 Messages in fi, then sv and en with the `translate` skill.
- [x] 6.3 Component tests of each charges part by kind and category, the nothing-found line, every row of the page note table, and the re-read button shown and hidden.
- [x] 6.4 Playwright in `e2e/charge-invoice-reading.spec.ts`: the existing tests moved to *Taloyhtiön paperi* and the new names, `Reading a financial statement`, `A document of the kind Muu has no card`, `A document without charges`, `A charge paper without charges`, `A statement shows only the treatment`, `Twelve pages were read`, `The reading fills in an empty category`, and the allowance cut with `Reading again` (two `long_paper` readings: 12 pages, then 8). The card in the existing axe scans in both colour schemes. Scenarios the browser can't set up (a stored reading of four pages from before, `A short file says nothing about pages`, the server's refusals) stay in Vitest and Workers tests.

## 7. Privacy, the user guide and the docs

- [x] 7.1 `privacy.{fi,sv,en}.ts`: the AI reading and Mistral's paragraph name the housing company papers (notices, meeting invitations, minutes, financial statements and charge invoices) and that the reading stores the paper's category; `PRIVACY_DATE`. `docs/privacy/record-of-processing.md` the same. `TERMS_VERSION` stays at 5 (the terms name "taloyhtiön asiakirjat").
- [x] 7.2 With the `generate-user-guides` skill: `dokumentit.mdx` in fi, sv and en (the three kinds, the category and its filling in, reading every housing company paper, 12 pages or what the allowance has left, the page notes and reading again, the tip of saving later pages as a file of their own with the new number) and its capture script, and any other page that names the old kinds or four pages (`grep` the guide). Refresh the citations (`pnpm guide:hash documents`, `charge-invoice-reading`, `ai-services`), run `pnpm guide:check`, and capture the changed pages with a fresh `GUIDE_DEMO_TAG`.
- [x] 7.3 `docs/agents/current-state.md`: documents (the kinds, the category) and the charge invoice reading (every housing company paper, the pages, reading again, the category).

## 8. Review and archive

- [x] 8.1 After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [x] 8.2 Run the `pr-review` skill; spec questions go to the user.
- [x] 8.3 Before marking the PR ready: on staging, the user reads real papers: a meeting invitation with attachments, a financial statement, real minutes if one is found, a charge invoice to see the charges still read right, and a capitalising company's paper when one is available (design.md, Risks).
- [x] 8.4 `openspec archive read-housing-company-papers` as the PR's last commit.

After the merge (not a checkbox, because the archive comes first): with the user's go-ahead, count production's documents with an old kind and rerun the `UPDATE` statements if there are any (design.md, Migration Plan, step 3).
